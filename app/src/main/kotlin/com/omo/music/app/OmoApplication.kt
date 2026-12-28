package com.omo.music.app

import android.app.Application
import android.os.Build
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import com.omo.music.core.playback.PlaybackEnvironment
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

class OmoApplication : Application(), ImageLoaderFactory {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        val appContainer = AppContainer(this)
        container = appContainer

        val keepHistory = AtomicBoolean(true)
        appContainer.appScope.launch {
            appContainer.settingsRepository.settings.collectLatest { settings ->
                keepHistory.set(settings.keepListeningHistory)
            }
        }

        // Fill the playback service locator before any controller binds to PlaybackService.
        PlaybackEnvironment.streamResolver = appContainer.musicRepository
        PlaybackEnvironment.onTrackStarted = { song ->
            if (keepHistory.get()) appContainer.libraryRepository.recordPlayed(song)
        }
        PlaybackEnvironment.onTrackEnded = { song, positionMs, durationMs, completed ->
            if (keepHistory.get()) {
                appContainer.libraryRepository.recordPlaybackEnded(
                    songId = song.id,
                    durationPlayedMs = positionMs,
                    trackDurationMs = durationMs,
                    completed = completed,
                )
            }
        }

        // Remove managed images left behind by an interrupted save or crashed process.
        appContainer.appScope.launch {
            appContainer.profileRepository.cleanupOrphanedImages()
        }
    }

    /**
     * Coil loader with animated GIF support, so profile banners stored as GIFs animate on the
     * profile page and in the edit preview. Static JPEG, PNG and WebP load through the same loader.
     */
    override fun newImageLoader(): ImageLoader = ImageLoader.Builder(this)
        .components {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                add(ImageDecoderDecoder.Factory())
            } else {
                add(GifDecoder.Factory())
            }
        }
        .crossfade(true)
        .build()
}
