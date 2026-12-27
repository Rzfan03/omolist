package com.omo.music.core.playback

import android.content.ComponentName
import android.content.Context
import androidx.annotation.OptIn
import androidx.core.content.ContextCompat
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.omo.music.domain.model.QueueSnapshot
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.QueueRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** Turns low level Media3 playback errors into a short, actionable message for the UI. */
fun describePlaybackError(error: PlaybackException): String = when (error.errorCode) {
    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT,
    -> "No connection. Check your network and try again."
    PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS -> "This track could not be loaded from the music provider."
    else -> error.cause?.message?.takeIf { it.isNotBlank() }?.let { "Could not play this track: $it" }
        ?: "Could not play this track. Try again."
}

/**
 * UI-side connection to [PlaybackService] through a Media3 [MediaController].
 *
 * Commands issued before the controller finishes connecting are queued and replayed in order, so
 * tapping play immediately after app launch never gets lost.
 */
@OptIn(UnstableApi::class)
class PlaybackConnection(
    context: Context,
    private val queueRepository: QueueRepository? = null,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
) : PlaybackManager {
    private val appContext = context.applicationContext
    private val mainExecutor = ContextCompat.getMainExecutor(appContext)
    private val _state = MutableStateFlow(PlaybackUiState())
    override val state: StateFlow<PlaybackUiState> = _state.asStateFlow()

    private var controller: MediaController? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private val pendingActions = ArrayDeque<(MediaController) -> Unit>()
    private var tickerJob: Job? = null
    private var dismissedError: PlaybackException? = null
    private var pendingRestore: QueueSnapshot? = null
    private var queueRestored = false
    private var userChangedQueue = false
    private var canPersist = false
    private var persistJob: Job? = null
    private var lastPositionPersistAt = 0L

    private val listener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) {
            syncFrom(player)
        }
    }

    init {
        startTicker()
        connect()
        loadPersistedQueue()
    }

    private fun loadPersistedQueue() {
        val store = queueRepository ?: run {
            canPersist = false
            return
        }
        scope.launch {
            val snapshot = runCatching { store.loadQueue() }.getOrNull()
            if (snapshot != null && snapshot.songs.isNotEmpty() && !userChangedQueue) {
                val current = controller
                if (current != null && !queueRestored) {
                    applyRestore(current, snapshot)
                    canPersist = true
                    syncFrom(current)
                } else {
                    pendingRestore = snapshot
                }
            } else {
                canPersist = true
            }
        }
    }

    private fun applyRestore(player: MediaController, snapshot: QueueSnapshot) {
        val items = snapshot.songs.map(SongMediaItems::toMediaItem)
        if (items.isEmpty()) return
        val startIndex = snapshot.currentIndex.coerceIn(0, items.lastIndex)
        player.setMediaItems(items, startIndex, snapshot.positionMs.coerceAtLeast(0L))
        player.shuffleModeEnabled = snapshot.shuffleEnabled
        player.repeatMode = snapshot.repeatMode.toPlayerRepeatMode()
        queueRestored = true
        pendingRestore = null
    }

    fun connect() {
        if (controller != null || controllerFuture != null) return
        val token = SessionToken(appContext, ComponentName(appContext, PlaybackService::class.java))
        val future = MediaController.Builder(appContext, token).buildAsync()
        controllerFuture = future
        future.addListener(
            {
                try {
                    val connected = future.get()
                    controller = connected
                    val restore = pendingRestore
                    if (restore != null && !userChangedQueue && !queueRestored) {
                        applyRestore(connected, restore)
                        canPersist = true
                    }
                    connected.addListener(listener)
                    val queued = pendingActions.toList()
                    pendingActions.clear()
                    queued.forEach { action -> action(connected) }
                    syncFrom(connected)
                } catch (error: Exception) {
                    controllerFuture = null
                    _state.update { it.copy(error = "Playback is unavailable right now.") }
                }
            },
            mainExecutor,
        )
    }

    fun release() {
        tickerJob?.cancel()
        persistJob?.cancel()
        controller?.removeListener(listener)
        controller?.release()
        controller = null
        controllerFuture = null
        pendingActions.clear()
    }

    private fun startTicker() {
        if (tickerJob != null) return
        tickerJob = scope.launch {
            while (isActive) {
                delay(TICK_MS)
                val current = controller ?: continue
                val playing = current.playWhenReady &&
                    current.playbackState != Player.STATE_IDLE &&
                    current.playbackState != Player.STATE_ENDED
                if (!playing) continue
                val duration = current.duration.takeIf { it > 0L }
                    ?: _state.value.currentSong?.duration
                    ?: 0L
                _state.update {
                    it.copy(
                        positionMs = current.currentPosition.coerceAtLeast(0L),
                        durationMs = duration,
                    )
                }
                if (canPersist) {
                    val now = System.currentTimeMillis()
                    if (now - lastPositionPersistAt >= POSITION_PERSIST_INTERVAL_MS) {
                        lastPositionPersistAt = now
                        schedulePersist()
                    }
                }
            }
        }
    }

    private fun syncFrom(player: Player) {
        val items = (0 until player.mediaItemCount).mapNotNull { index ->
            SongMediaItems.toSong(player.getMediaItemAt(index))
        }
        val rawIndex = player.currentMediaItemIndex
        val index = if (rawIndex in items.indices) rawIndex else if (items.isEmpty()) 0 else 0
        val currentSong = items.getOrNull(index)
        val playWhenReady = player.playWhenReady
        val playbackState = player.playbackState
        val isPlaying = playWhenReady &&
            playbackState != Player.STATE_IDLE &&
            playbackState != Player.STATE_ENDED
        val duration = player.duration.takeIf { it > 0L } ?: currentSong?.duration ?: 0L
        val playbackError = player.playerError.takeIf { it !== dismissedError }
        _state.update { previous ->
            PlaybackUiState(
                currentSong = currentSong,
                queue = items,
                currentIndex = index,
                isPlaying = isPlaying,
                isBuffering = playbackState == Player.STATE_BUFFERING,
                positionMs = player.currentPosition.coerceAtLeast(0L),
                durationMs = duration,
                shuffleEnabled = player.shuffleModeEnabled,
                repeatMode = player.repeatMode.toRepeatMode(),
                error = playbackError?.let(::describePlaybackError),
            )
        }
        schedulePersist()
    }

    private fun markQueueChanged() {
        userChangedQueue = true
        canPersist = true
    }

    private fun schedulePersist() {
        val store = queueRepository ?: return
        if (!canPersist) return
        persistJob?.cancel()
        persistJob = scope.launch {
            delay(PERSIST_DEBOUNCE_MS)
            val snapshotState = _state.value
            val snapshot = QueueSnapshot(
                songs = snapshotState.queue,
                currentIndex = snapshotState.currentIndex,
                positionMs = snapshotState.positionMs,
                shuffleEnabled = snapshotState.shuffleEnabled,
                repeatMode = snapshotState.repeatMode.name,
                updatedAt = System.currentTimeMillis(),
            )
            runCatching {
                if (snapshot.songs.isEmpty()) store.clearQueue() else store.saveQueue(snapshot)
            }
        }
    }

    private fun withController(action: (MediaController) -> Unit) {
        val current = controller
        if (current != null) action(current) else pendingActions.add(action)
    }

    override fun playQueue(songs: List<Song>, startIndex: Int) {
        if (songs.isEmpty()) return
        markQueueChanged()
        val start = startIndex.coerceIn(0, songs.lastIndex)
        val items = songs.map(SongMediaItems::toMediaItem)
        dismissedError = null
        _state.update {
            it.copy(
                currentSong = songs[start],
                queue = songs,
                currentIndex = start,
                positionMs = 0L,
                durationMs = songs[start].duration,
                error = null,
            )
        }
        withController { current ->
            current.setMediaItems(items, start, 0L)
            current.prepare()
            current.play()
        }
    }

    override fun play(song: Song) = playQueue(listOf(song), 0)

    override fun playNext(song: Song) {
        markQueueChanged()
        val item = SongMediaItems.toMediaItem(song)
        withController { current ->
            val index = current.currentMediaItemIndex.takeIf { it >= 0 }?.plus(1) ?: 0
            current.addMediaItem(index, item)
        }
    }

    override fun addToQueue(song: Song) {
        markQueueChanged()
        val item = SongMediaItems.toMediaItem(song)
        withController { current -> current.addMediaItem(item) }
    }

    override fun playAt(index: Int) {
        markQueueChanged()
        withController { current ->
            if (index in 0 until current.mediaItemCount) {
                dismissedError = null
                current.seekToDefaultPosition(index)
                current.prepare()
                current.play()
            }
        }
    }

    override fun togglePlayPause() {
        withController { current ->
            if (current.playWhenReady) {
                current.pause()
            } else {
                dismissedError = null
                if (current.playbackState == Player.STATE_ENDED) {
                    val restart = current.currentMediaItemIndex.coerceAtLeast(0)
                    current.seekTo(restart, 0L)
                }
                if (current.playbackState == Player.STATE_IDLE) current.prepare()
                current.play()
            }
        }
    }

    override fun next() {
        withController { current ->
            if (current.hasNextMediaItem()) {
                dismissedError = null
                current.seekToNextMediaItem()
                current.play()
            }
        }
    }

    override fun previous() {
        withController { current ->
            dismissedError = null
            if (current.currentPosition > RESTART_THRESHOLD_MS) {
                current.seekTo(0L)
            } else if (current.mediaItemCount > 0) {
                current.seekToPreviousMediaItem()
                current.play()
            }
        }
    }

    override fun seekTo(positionMs: Long) {
        val target = positionMs.coerceAtLeast(0L)
        _state.update { it.copy(positionMs = target) }
        withController { current -> current.seekTo(target) }
    }

    override fun toggleShuffle() {
        markQueueChanged()
        withController { current -> current.shuffleModeEnabled = !current.shuffleModeEnabled }
    }

    override fun shuffleQueue() {
        markQueueChanged()
        withController { current ->
            current.shuffleModeEnabled = true
            val count = current.mediaItemCount
            if (count <= 1) return@withController
            val index = current.currentMediaItemIndex.coerceIn(0, count - 1)
            val items = (0 until count).map { current.getMediaItemAt(it) }
            val shuffled = items.take(index).shuffled() +
                items[index] +
                items.drop(index + 1).shuffled()
            val positionMs = current.currentPosition.coerceAtLeast(0L)
            val wasPlaying = current.playWhenReady
            current.setMediaItems(shuffled, index, positionMs)
            current.shuffleModeEnabled = true
            if (wasPlaying) {
                current.prepare()
                current.play()
            }
        }
    }

    override fun cycleRepeatMode() {
        markQueueChanged()
        withController { current ->
            current.repeatMode = when (current.repeatMode) {
                Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                else -> Player.REPEAT_MODE_OFF
            }
        }
    }

    override fun removeFromQueue(index: Int) {
        markQueueChanged()
        withController { current ->
            if (index in 0 until current.mediaItemCount) current.removeMediaItem(index)
        }
    }

    override fun moveInQueue(fromIndex: Int, toIndex: Int) {
        markQueueChanged()
        withController { current ->
            if (fromIndex in 0 until current.mediaItemCount && toIndex in 0 until current.mediaItemCount) {
                current.moveMediaItem(fromIndex, toIndex)
            }
        }
    }

    override fun clearQueue() {
        markQueueChanged()
        persistJob?.cancel()
        _state.update { PlaybackUiState() }
        queueRepository?.let { store ->
            scope.launch { runCatching { store.clearQueue() } }
        }
        withController { current ->
            current.stop()
            current.clearMediaItems()
        }
    }

    override fun clearError() {
        dismissedError = controller?.playerError
        _state.update { it.copy(error = null) }
    }

    private fun Int.toRepeatMode(): RepeatMode = when (this) {
        Player.REPEAT_MODE_ALL -> RepeatMode.ALL
        Player.REPEAT_MODE_ONE -> RepeatMode.ONE
        else -> RepeatMode.OFF
    }

    private fun String.toPlayerRepeatMode(): Int = when (this) {
        RepeatMode.ALL.name -> Player.REPEAT_MODE_ALL
        RepeatMode.ONE.name -> Player.REPEAT_MODE_ONE
        else -> Player.REPEAT_MODE_OFF
    }

    private companion object {
        const val TICK_MS = 500L
        const val RESTART_THRESHOLD_MS = 3_000L
        const val PERSIST_DEBOUNCE_MS = 750L
        const val POSITION_PERSIST_INTERVAL_MS = 5_000L
    }
}
