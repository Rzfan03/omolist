package com.omo.music.core.common

object OmoConstants {
    const val APP_NAME = "OMO"
    const val DATABASE_NAME = "omo.db"
    const val DATABASE_VERSION = 3
    const val DATASTORE_NAME = "omo_settings"
    const val PLAYBACK_CHANNEL_ID = "omo_playback"
    const val PLAYBACK_CHANNEL_NAME = "OMO playback"
    const val PLAYBACK_NOTIFICATION_ID = 1001
    const val HOME_CACHE_TTL_MS = 15 * 60 * 1000L
    const val MAX_SEARCH_HISTORY = 20
    const val MAX_IMAGE_BYTES = 25L * 1024 * 1024
    const val MAX_DISPLAY_NAME_LENGTH = 40
    const val MAX_BIO_LENGTH = 160
    const val MAX_PLAYLIST_NAME_LENGTH = 60
}

fun formatDurationMs(durationMs: Long): String {
    if (durationMs <= 0L) return "--:--"
    val totalSeconds = durationMs / 1000L
    val hours = totalSeconds / 3600L
    val minutes = (totalSeconds % 3600L) / 60L
    val seconds = totalSeconds % 60L
    return if (hours > 0L) {
        "%d:%02d:%02d".format(hours, minutes, seconds)
    } else {
        "%d:%02d".format(minutes, seconds)
    }
}

fun trackCountLabel(count: Int): String = if (count == 1) "1 track" else "$count tracks"
