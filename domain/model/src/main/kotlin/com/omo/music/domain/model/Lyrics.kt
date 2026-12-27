package com.omo.music.domain.model

import kotlinx.serialization.Serializable

/**
 * A single karaoke word. Word timestamps only exist when the source lyrics provide them
 * (enhanced LRC `<mm:ss.xx>` tags). They are never estimated from line timestamps.
 */
@Serializable
data class LyricWord(
    val startMs: Long,
    val endMs: Long? = null,
    val text: String,
)

/** One lyric line. For unsynchronized lyrics [startMs] is 0 and [Lyrics.isSynced] is false. */
@Serializable
data class LyricLine(
    val startMs: Long,
    val endMs: Long? = null,
    val text: String,
    val words: List<LyricWord> = emptyList(),
)

/** Parsed lyrics for a track, with provider attribution and a synchronized flag. */
@Serializable
data class Lyrics(
    val trackId: String,
    val lines: List<LyricLine>,
    val isSynced: Boolean,
    val language: String? = null,
    val source: String = DEFAULT_SOURCE,
) {
    companion object {
        const val DEFAULT_SOURCE = "YouTube Music"
    }
}
