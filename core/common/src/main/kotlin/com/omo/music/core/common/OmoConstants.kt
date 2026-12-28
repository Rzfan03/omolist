package com.omo.music.core.common

object OmoConstants {
    const val APP_NAME = "OMO"
    const val DATABASE_NAME = "omo.db"
    const val DATABASE_VERSION = 4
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
    const val MAX_PLAYLIST_DESCRIPTION_LENGTH = 240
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

fun formatBytes(bytes: Long): String {
    if (bytes < 1024L) return "$bytes B"
    val units = listOf("KB", "MB", "GB")
    var value = bytes.toDouble()
    var unitIndex = -1
    while (value >= 1024.0 && unitIndex < units.lastIndex) {
        value /= 1024.0
        unitIndex += 1
    }
    return if (value >= 100.0) {
        "%.0f %s".format(value, units[unitIndex])
    } else {
        "%.1f %s".format(value, units[unitIndex])
    }
}

/** Compact listening time label for Wrapped and history summaries. */
fun formatListeningDuration(durationMs: Long): String {
    val totalMinutes = (durationMs.coerceAtLeast(0L) / 60_000L)
    val hours = totalMinutes / 60L
    val minutes = totalMinutes % 60L
    return when {
        hours <= 0L -> "${minutes}m"
        minutes == 0L -> "${hours}h"
        else -> "${hours}h ${minutes}m"
    }
}
