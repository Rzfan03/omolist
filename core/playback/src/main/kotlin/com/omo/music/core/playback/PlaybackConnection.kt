package com.omo.music.core.playback

import android.content.ComponentName
import android.content.Context
import androidx.annotation.OptIn
import androidx.core.content.ContextCompat
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.QueueSnapshot
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.QueueRepository
import com.omo.music.domain.repository.SettingsRepository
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
    private val settingsRepository: SettingsRepository? = null,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
) : PlaybackManager {
    private val appContext = context.applicationContext
    private val mainExecutor = ContextCompat.getMainExecutor(appContext)
    private val _state = MutableStateFlow(PlaybackUiState())
    override val state: StateFlow<PlaybackUiState> = _state.asStateFlow()
    private val _audioEffects = MutableStateFlow(
        AudioEffectsState(message = "Start a track to use audio effects."),
    )
    override val audioEffects: StateFlow<AudioEffectsState> = _audioEffects.asStateFlow()
    private val _visualizer = MutableStateFlow(
        VisualizerState(message = "Start a track to use the visualizer."),
    )
    override val visualizer: StateFlow<VisualizerState> = _visualizer.asStateFlow()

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
    private var queuePersistenceEnabled = true
    private var queueLoadStarted = false
    private var crossfadeMs = 0
    private var effectsController: AudioEffectsController? = null
    private var effectsSessionId = 0
    private var configuredSpeed = 1f
    private var visualizerController: AudioVisualizerController? = null
    private var visualizerRequested = false
    private var historySongId: String? = null
    private var historySong: Song? = null
    private var historyPositionMs = 0L
    private var historyDurationMs = 0L
    private var historyCompleted = false

    private val listener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) {
            syncFrom(player)
        }
    }

    init {
        startTicker()
        connect()
        if (settingsRepository == null) {
            queueLoadStarted = true
            loadPersistedQueue()
        } else {
            observeSettings(settingsRepository)
        }
    }

    private fun observeSettings(store: SettingsRepository) {
        scope.launch {
            store.settings.collect { settings ->
                val previousPersistence = queuePersistenceEnabled
                queuePersistenceEnabled = settings.queuePersistenceEnabled
                crossfadeMs = settings.crossfadeMs
                configuredSpeed = settings.playbackSpeed
                PlaybackEnvironment.gaplessEnabled = settings.gaplessEnabled
                PlaybackEnvironment.onGaplessChanged?.invoke(settings.gaplessEnabled)
                applySpeed(controller, settings.playbackSpeed)
                if (!settings.queuePersistenceEnabled) {
                    persistJob?.cancel()
                    canPersist = false
                    if (previousPersistence) {
                        runCatching { queueRepository?.clearQueue() }
                    }
                } else if (!queueLoadStarted) {
                    queueLoadStarted = true
                    loadPersistedQueue()
                } else if (!previousPersistence) {
                    canPersist = queueRepository != null
                    if (_state.value.queue.isNotEmpty()) schedulePersist()
                }
            }
        }
    }

    private fun applySpeed(player: MediaController?, speed: Float) {
        val target = speed.coerceIn(AppSettings.MIN_PLAYBACK_SPEED, AppSettings.MAX_PLAYBACK_SPEED)
        if (player == null) return
        runCatching {
            if (kotlin.math.abs(player.playbackParameters.speed - target) > 0.001f) {
                player.playbackParameters = PlaybackParameters(target)
            }
        }
    }

    private fun loadPersistedQueue() {
        val store = queueRepository ?: run {
            canPersist = false
            return
        }
        if (!queuePersistenceEnabled) return
        scope.launch {
            val snapshot = runCatching { store.loadQueue() }.getOrNull()
            if (snapshot != null && snapshot.songs.isNotEmpty() && !userChangedQueue) {
                val current = controller
                if (current != null && !queueRestored) {
                    applyRestore(current, snapshot)
                    applySpeed(current, configuredSpeed)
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
                    applySpeed(connected, configuredSpeed)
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
        effectsController?.release()
        effectsController = null
        visualizerController?.release()
        visualizerController = null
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
                val now = System.currentTimeMillis()
                val timerEnd = _state.value.sleepTimerEndsAtMs
                if (timerEnd != null && now >= timerEnd) {
                    runCatching { current.pause() }
                    _state.update { it.copy(sleepTimerEndsAtMs = null) }
                }
                trackHistory(current)
                val playing = current.playWhenReady &&
                    current.playbackState != Player.STATE_IDLE &&
                    current.playbackState != Player.STATE_ENDED
                if (!playing) continue
                val position = current.currentPosition.coerceAtLeast(0L)
                val duration = current.duration.takeIf { it > 0L }
                    ?: _state.value.currentSong?.duration
                    ?: 0L
                val targetVolume = fadeVolume(position, duration)
                runCatching {
                    if (kotlin.math.abs(current.volume - targetVolume) > 0.01f) {
                        current.volume = targetVolume
                    }
                }
                _state.update {
                    it.copy(
                        positionMs = position,
                        durationMs = duration,
                    )
                }
                if (canPersist) {
                    if (now - lastPositionPersistAt >= POSITION_PERSIST_INTERVAL_MS) {
                        lastPositionPersistAt = now
                        schedulePersist()
                    }
                }
            }
        }
    }

    /**
     * Feeds real listening metrics back to the app layer. A play is recorded as completed when
     * playback reached the last second of the track or Media3 reported STATE_ENDED.
     */
    private fun trackHistory(player: Player) {
        val song = player.currentMediaItem?.let(SongMediaItems::toSong)
        val position = player.currentPosition.coerceAtLeast(0L)
        val duration = player.duration.takeIf { it > 0L } ?: song?.duration ?: 0L
        val ended = player.playbackState == Player.STATE_ENDED
        if (song?.id != historySongId) {
            finishHistory()
            historySongId = song?.id
            historySong = song
            historyPositionMs = position
            historyDurationMs = duration
            historyCompleted = ended
            return
        }
        if (song == null) return
        historyPositionMs = position
        if (duration > 0L) historyDurationMs = duration
        if (ended) historyCompleted = true
    }

    private fun finishHistory() {
        val song = historySong ?: return
        val duration = historyDurationMs
        val position = historyPositionMs
        val completed = historyCompleted || (duration > 0L && position >= duration - COMPLETION_SLACK_MS)
        val callback = PlaybackEnvironment.onTrackEnded
        historySong = null
        historySongId = null
        if (callback != null) {
            scope.launch { runCatching { callback(song, position, duration, completed) } }
        }
    }

    private fun fadeVolume(positionMs: Long, durationMs: Long): Float {
        if (crossfadeMs <= 0 || durationMs <= 0L) return 1f
        val window = crossfadeMs.toFloat().coerceAtMost(durationMs.toFloat() / 2f).coerceAtLeast(1f)
        val remaining = (durationMs - positionMs).coerceAtLeast(0L).toFloat()
        return when {
            remaining < window -> (remaining / window).coerceIn(0.05f, 1f)
            positionMs < window -> (positionMs / window).coerceIn(0.05f, 1f)
            else -> 1f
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
        val sessionId = runCatching { player.audioSessionId }.getOrDefault(0)
        ensureEffectsController(sessionId)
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
                playbackSpeed = player.playbackParameters.speed,
                sleepTimerEndsAtMs = previous.sleepTimerEndsAtMs,
                audioSessionId = sessionId,
            )
        }
        schedulePersist()
    }

    private fun ensureEffectsController(sessionId: Int) {
        if (sessionId <= 0 || sessionId == effectsSessionId) return
        effectsController?.release()
        visualizerController?.release()
        visualizerController = null
        effectsSessionId = sessionId
        val controller = AudioEffectsController(sessionId)
        effectsController = controller
        _audioEffects.value = controller.state
        if (visualizerRequested) attachVisualizer(sessionId, enable = true)
    }

    private fun attachVisualizer(sessionId: Int, enable: Boolean) {
        visualizerController?.release()
        if (sessionId <= 0) {
            visualizerController = null
            _visualizer.value = VisualizerState(
                enabled = false,
                supported = false,
                message = "Start a track to use the visualizer.",
            )
            return
        }
        var active = true
        val controller = AudioVisualizerController(sessionId) { state ->
            if (active) _visualizer.value = state
        }
        visualizerController = controller
        controller.setEnabled(enable)
        if (visualizerController !== controller) active = false
    }

    private fun publishEffects() {
        effectsController?.let { _audioEffects.value = it.state }
    }

    private fun markQueueChanged() {
        userChangedQueue = true
        canPersist = true
    }

    private fun schedulePersist() {
        val store = queueRepository ?: return
        if (!canPersist || !queuePersistenceEnabled) return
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

    override fun setPlaybackSpeed(speed: Float) {
        val clamped = speed.coerceIn(AppSettings.MIN_PLAYBACK_SPEED, AppSettings.MAX_PLAYBACK_SPEED)
        configuredSpeed = clamped
        _state.update { it.copy(playbackSpeed = clamped) }
        withController { current -> applySpeed(current, clamped) }
    }

    override fun setSleepTimer(minutes: Int?) {
        val endsAt = minutes?.takeIf { it > 0 }?.let {
            System.currentTimeMillis() + it * 60_000L
        }
        _state.update { it.copy(sleepTimerEndsAtMs = endsAt) }
    }

    override fun setGaplessEnabled(enabled: Boolean) {
        PlaybackEnvironment.gaplessEnabled = enabled
        PlaybackEnvironment.onGaplessChanged?.invoke(enabled)
    }

    override fun setEqualizerEnabled(enabled: Boolean) {
        effectsController?.setEnabled(enabled)
        publishEffects()
    }

    override fun setEqualizerPreset(index: Int) {
        effectsController?.setPreset(index)
        publishEffects()
    }

    override fun setEqualizerBandLevel(bandIndex: Int, level: Int) {
        effectsController?.setBandLevel(bandIndex, level)
        publishEffects()
    }

    override fun setBassBoost(strength: Int) {
        effectsController?.setBassStrength(strength)
        publishEffects()
    }

    override fun setVisualizerEnabled(enabled: Boolean) {
        visualizerRequested = enabled
        if (!enabled) {
            visualizerController?.release()
            visualizerController = null
            _visualizer.value = VisualizerState(enabled = false, message = null)
            return
        }
        val sessionId = runCatching { controller?.audioSessionId }.getOrNull() ?: 0
        if (sessionId <= 0) {
            _visualizer.value = VisualizerState(
                enabled = false,
                supported = false,
                message = "Start a track to use the visualizer.",
            )
            return
        }
        attachVisualizer(sessionId, enable = true)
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
        const val COMPLETION_SLACK_MS = 1_500L
        const val PERSIST_DEBOUNCE_MS = 750L
        const val POSITION_PERSIST_INTERVAL_MS = 5_000L
    }
}
