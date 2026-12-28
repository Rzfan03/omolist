package com.omo.music.core.playback

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.omo.music.core.common.OmoConstants
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Background playback service.
 *
 * The ExoPlayer instance lives here behind a [MediaSession], so playback keeps running and the
 * media notification stays available when the UI is swiped away. Media items use `omo://track/...`
 * identifiers; [ResolvingDataSource] swaps them for a fresh stream URL right before reading, which
 * keeps temporary provider URLs out of the queue, the database and the UI state.
 */
@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {
    private var player: ExoPlayer? = null
    private var mediaSession: MediaSession? = null
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val urlCache = ConcurrentHashMap<String, CachedUrl>()

    private data class CachedUrl(val url: String, val validUntilMs: Long)

    override fun onCreate() {
        super.onCreate()
        val notificationProvider = DefaultMediaNotificationProvider(
            this,
            { OmoConstants.PLAYBACK_NOTIFICATION_ID },
            OmoConstants.PLAYBACK_CHANNEL_ID,
            R.string.omo_playback_channel_name,
        )
        notificationProvider.setSmallIcon(R.drawable.ic_omo_notification)
        setMediaNotificationProvider(notificationProvider)

        val httpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .build()
        val baseDataSourceFactory = DefaultDataSource.Factory(
            this,
            OkHttpDataSource.Factory(httpClient),
        )
        val resolvingFactory = ResolvingDataSource.Factory(baseDataSourceFactory) { dataSpec ->
            resolveDataSourceSpec(dataSpec)
        }

        val exoPlayer = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(resolvingFactory))
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .build(),
                true,
            )
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()
        exoPlayer.setPauseAtEndOfMediaItems(!PlaybackEnvironment.gaplessEnabled)
        PlaybackEnvironment.onGaplessChanged = { enabled ->
            runCatching { exoPlayer.setPauseAtEndOfMediaItems(!enabled) }
        }
        exoPlayer.addListener(object : Player.Listener {
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                val song = mediaItem?.let(SongMediaItems::toSong) ?: return
                val callback = PlaybackEnvironment.onTrackStarted ?: return
                serviceScope.launch {
                    runCatching { callback(song) }
                }
            }
        })
        player = exoPlayer

        val launchIntent = packageManager.getLaunchIntentForPackage(packageName) ?: Intent()
        val sessionActivity = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        mediaSession = MediaSession.Builder(this, exoPlayer)
            .setSessionActivity(sessionActivity)
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

    override fun onTaskRemoved(rootIntent: Intent?) {
        val currentPlayer = player
        val inactive = currentPlayer == null ||
            !currentPlayer.playWhenReady ||
            currentPlayer.playbackState == Player.STATE_IDLE ||
            currentPlayer.playbackState == Player.STATE_ENDED
        if (inactive) stopSelf()
    }

    override fun onDestroy() {
        serviceScope.cancel()
        mediaSession?.release()
        mediaSession = null
        player?.release()
        player = null
        urlCache.clear()
        super.onDestroy()
    }

    /** Exposed for tests to verify that a session was created. */
    internal fun activeSessionForTest(): MediaSession? = mediaSession

    private fun resolveDataSourceSpec(dataSpec: DataSpec): DataSpec {
        val songId = SongMediaItems.songIdFrom(dataSpec.uri) ?: return dataSpec
        val now = System.currentTimeMillis()
        val cached = urlCache[songId]
        if (cached != null && cached.validUntilMs > now) {
            return dataSpec.withUri(Uri.parse(cached.url))
        }
        val resolver = PlaybackEnvironment.streamResolver
            ?: throw IOException("Playback is not ready yet")
        val resolved = runBlocking(Dispatchers.IO) {
            withTimeoutOrNull(RESOLVE_TIMEOUT_MS) { resolver.resolveStream(songId) }
        } ?: throw IOException("Timed out while preparing this track")
        val stream = resolved.getOrElse { error ->
            throw IOException(error.message ?: "Could not prepare this track", error)
        }
        if (stream.url.isBlank()) {
            throw IOException("No playable audio stream was found for this track")
        }
        val ttlSeconds = (stream.expiresInSeconds.coerceAtLeast(60) - 30).coerceAtLeast(30)
        urlCache[songId] = CachedUrl(stream.url, now + ttlSeconds * 1000L)
        return dataSpec.withUri(Uri.parse(stream.url))
    }

    private companion object {
        const val RESOLVE_TIMEOUT_MS = 30_000L
    }
}
