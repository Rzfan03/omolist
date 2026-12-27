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

    fun clear() {
        streamResolver = null
        onTrackStarted = null
    }
}
