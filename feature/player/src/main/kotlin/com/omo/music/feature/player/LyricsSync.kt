package com.omo.music.feature.player

import com.omo.music.domain.model.LyricLine
import com.omo.music.domain.model.LyricWord

/** Returns the index of the line active at [positionMs], or -1 before the first line starts. */
internal fun activeLyricIndex(lines: List<LyricLine>, positionMs: Long): Int {
    if (lines.isEmpty()) return -1
    var low = 0
    var high = lines.lastIndex
    var result = -1
    while (low <= high) {
        val mid = (low + high) ushr 1
        if (lines[mid].startMs <= positionMs) {
            result = mid
            low = mid + 1
        } else {
            high = mid - 1
        }
    }
    return result
}

/**
 * Progress of a single karaoke word at [positionMs]. Returns 0 before the word starts, 1 once it
 * has ended (or immediately when the source provided no end boundary) and a smooth fraction in
 * between using only source timestamps.
 */
internal fun wordHighlightProgress(word: LyricWord, positionMs: Long): Float {
    if (positionMs < word.startMs) return 0f
    val end = word.endMs ?: return 1f
    if (end <= word.startMs) return 1f
    return ((positionMs - word.startMs).toFloat() / (end - word.startMs).toFloat())
        .coerceIn(0f, 1f)
}
