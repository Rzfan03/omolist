package com.omo.music.core.playback

import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.StreamResolver

/**
 * Small service locator shared between the application process and the playback service.
 * The application fills it in during onCreate before any controller connects.
 */
object PlaybackEnvironment {
    @Volatile
    var streamResolver: StreamResolver? = null

    @Volatile
    var onTrackStarted: (suspend (Song) -> Unit)? = null

    /** Called when a track stops being current with the position actually reached and completion. */
    @Volatile
    var onTrackEnded: (suspend (Song, Long, Long, Boolean) -> Unit)? = null

    /** Gapless preference is pushed to the service so ExoPlayer never pauses between tracks. */
    @Volatile
    var gaplessEnabled: Boolean = true

    @Volatile
    var onGaplessChanged: ((Boolean) -> Unit)? = null

    fun clear() {
        streamResolver = null
        onTrackStarted = null
        onTrackEnded = null
        onGaplessChanged = null
    }
}
