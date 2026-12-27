package com.omo.music.domain.usecase

import com.omo.music.domain.model.LyricLine
import com.omo.music.domain.model.LyricWord
import com.omo.music.domain.model.Lyrics

/**
 * Parses LRC and plain lyrics into [Lyrics]. Pure Kotlin so parsing stays unit-testable.
 *
 * Supported LRC features:
 * - Standard line timestamps `[mm:ss]`, `[mm:ss.xx]`, `[mm:ss.xxx]`.
 * - Multiple timestamps on one line (the line repeats at each timestamp).
 * - Enhanced LRC word timestamps `<mm:ss.xx>` for word-by-word karaoke.
 * - Metadata tags (`[ar:...]`, `[ti:...]`, etc.) are skipped.
 *
 * Malformed timestamps are ignored. When no valid line timestamps exist the input falls back to
 * unsynchronized plain lines. Word timestamps are only kept when every word timestamp is valid;
 * otherwise the line still syncs line-by-line. Nothing is invented when timestamps are missing.
 */
object LrcParser {
    private val LINE_TIME_TAG = Regex("""\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]""")
    private val WORD_TIME_TAG = Regex("""<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>""")
    private val META_TAG = Regex("""^\[[a-zA-Z#]+:.*\]$""")
    private val BROKEN_TIME_PREFIX = Regex("""^\[\s*\d[^\]]*](.*)$""")

    private data class RawWord(val startMs: Long, val text: String)

    private data class ParsedContent(val text: String, val words: List<RawWord>)

    private data class RawLine(
        val startMs: Long,
        val text: String,
        val words: List<RawWord>,
    )

    fun parse(
        trackId: String,
        raw: String?,
        source: String = Lyrics.DEFAULT_SOURCE,
        language: String? = null,
    ): Lyrics? {
        if (raw.isNullOrBlank()) return null
        val normalized = raw.replace("\r\n", "\n").replace('\r', '\n')
        val timed = mutableListOf<RawLine>()
        val plain = mutableListOf<String>()

        for (rawLine in normalized.lineSequence()) {
            val line = rawLine.trim()
            if (line.isEmpty()) continue
            val times = parseLeadingTimestamps(line)
            if (times.isEmpty()) {
                if (META_TAG.matches(line)) continue
                val plainLine = BROKEN_TIME_PREFIX.matchEntire(line)
                    ?.groupValues
                    ?.getOrNull(1)
                    ?.trim()
                    ?: line
                if (plainLine.isNotEmpty()) plain += plainLine
                continue
            }
            val contentStart = leadingTimestampEnd(line)
            val content = line.substring(contentStart).trim()
            if (content.isEmpty()) continue
            val parsed = parseWords(content)
            val words = if (times.size == 1) parsed.words else emptyList()
            for (time in times) {
                timed += RawLine(startMs = time, text = parsed.text, words = words)
            }
        }

        if (timed.isNotEmpty()) {
            val sorted = timed.sortedBy { it.startMs }
            val lines = sorted.mapIndexed { index, rawLine ->
                val endMs = sorted.getOrNull(index + 1)?.startMs
                LyricLine(
                    startMs = rawLine.startMs,
                    endMs = endMs,
                    text = rawLine.text,
                    words = buildWords(rawLine.words, rawLine.startMs, endMs),
                )
            }
            return Lyrics(
                trackId = trackId,
                lines = lines,
                isSynced = true,
                language = language,
                source = source,
            )
        }

        if (plain.isEmpty()) return null
        return Lyrics(
            trackId = trackId,
            lines = plain.map { text -> LyricLine(startMs = 0L, text = text) },
            isSynced = false,
            language = language,
            source = source,
        )
    }

    private fun parseLeadingTimestamps(line: String): List<Long> {
        if (!line.startsWith("[")) return emptyList()
        val times = mutableListOf<Long>()
        var index = 0
        while (index < line.length) {
            val match = LINE_TIME_TAG.matchAt(line, index) ?: break
            val ms = match.toMillisOrNull() ?: return emptyList()
            times += ms
            index = match.range.last + 1
        }
        return times
    }

    private fun leadingTimestampEnd(line: String): Int {
        var index = 0
        while (index < line.length) {
            val match = LINE_TIME_TAG.matchAt(line, index) ?: break
            if (match.toMillisOrNull() == null) break
            index = match.range.last + 1
        }
        return index
    }

    private fun parseWords(content: String): ParsedContent {
        val matches = WORD_TIME_TAG.findAll(content).toList()
        if (matches.isEmpty()) return ParsedContent(content.trim(), emptyList())

        val leading = content.substring(0, matches.first().range.first)
        if (leading.isNotBlank()) {
            // Text before the first word timestamp cannot be timed, so keep line-level sync only.
            return ParsedContent(stripWordTags(content).trim(), emptyList())
        }

        val words = mutableListOf<RawWord>()
        for ((index, match) in matches.withIndex()) {
            val startMs = match.toMillisOrNull()
                ?: return ParsedContent(stripWordTags(content).trim(), emptyList())
            val segmentEnd = matches.getOrNull(index + 1)?.range?.first ?: content.length
            val segment = content.substring(match.range.last + 1, segmentEnd)
            var text = segment
            if (words.isEmpty()) text = text.trimStart()
            if (index == matches.lastIndex) text = text.trimEnd()
            if (text.isNotEmpty()) {
                words += RawWord(startMs = startMs, text = text)
            }
        }
        if (words.isEmpty()) return ParsedContent(stripWordTags(content).trim(), emptyList())
        val text = words.joinToString(separator = "") { it.text }.trim()
        if (text.isEmpty()) return ParsedContent("", emptyList())
        return ParsedContent(text, words)
    }

    private fun buildWords(words: List<RawWord>, lineStartMs: Long, lineEndMs: Long?): List<LyricWord> {
        if (words.isEmpty()) return emptyList()
        if (words.any { it.startMs < lineStartMs }) return emptyList()
        if (words.zipWithNext().any { (first, second) -> second.startMs < first.startMs }) return emptyList()
        if (lineEndMs != null && words.any { it.startMs > lineEndMs }) return emptyList()
        return words.mapIndexed { index, word ->
            val endMs = words.getOrNull(index + 1)?.startMs ?: lineEndMs
            LyricWord(
                startMs = word.startMs,
                endMs = endMs,
                text = word.text,
            )
        }
    }

    private fun stripWordTags(content: String): String = WORD_TIME_TAG.replace(content, "")

    private fun MatchResult.toMillisOrNull(): Long? {
        val minutes = groupValues.getOrNull(1)?.toLongOrNull() ?: return null
        val seconds = groupValues.getOrNull(2)?.toLongOrNull() ?: return null
        if (seconds !in 0..59) return null
        val fraction = groupValues.getOrNull(3).orEmpty()
        val millis = when (fraction.length) {
            0 -> 0L
            1 -> fraction.toLong() * 100L
            2 -> fraction.toLong() * 10L
            else -> fraction.take(3).toLong()
        }
        return minutes * 60_000L + seconds * 1_000L + millis
    }
}
