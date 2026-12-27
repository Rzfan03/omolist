package com.omo.music.domain.usecase

import com.omo.music.domain.model.Lyrics
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LrcParserTest {
    @Test
    fun parsesSyncedLrcSortsLinesAndComputesEndTimes() {
        val raw = """
            [ti:First Light]
            [ar:Nova]
            [00:12.500]Second line
            [00:05.00]First line
        """.trimIndent()

        val lyrics = LrcParser.parse("s1", raw)
        assertNotNull(lyrics)
        lyrics!!
        assertTrue(lyrics.isSynced)
        assertEquals("s1", lyrics.trackId)
        assertEquals(Lyrics.DEFAULT_SOURCE, lyrics.source)
        assertEquals(2, lyrics.lines.size)
        assertEquals(5_000L, lyrics.lines[0].startMs)
        assertEquals(12_500L, lyrics.lines[0].endMs)
        assertEquals("First line", lyrics.lines[0].text)
        assertEquals(12_500L, lyrics.lines[1].startMs)
        assertNull(lyrics.lines[1].endMs)
        assertEquals("Second line", lyrics.lines[1].text)
    }

    @Test
    fun repeatedLineTimestampsDuplicateTheLine() {
        val lyrics = LrcParser.parse("s1", "[00:10.00][00:30.00]Chorus line")
        assertNotNull(lyrics)
        assertEquals(listOf(10_000L, 30_000L), lyrics!!.lines.map { it.startMs })
        assertEquals(listOf("Chorus line", "Chorus line"), lyrics.lines.map { it.text })
        assertEquals(30_000L, lyrics.lines[0].endMs)
        assertNull(lyrics.lines[1].endMs)
    }

    @Test
    fun parsesEnhancedWordTimestamps() {
        val raw = """
            [00:10.00]<00:10.00>Hello <00:10.50>world
            [00:12.00]Next line
        """.trimIndent()

        val lyrics = LrcParser.parse("s1", raw)!!
        val line = lyrics.lines.first()
        assertEquals("Hello world", line.text)
        assertEquals(2, line.words.size)
        assertEquals(10_000L, line.words[0].startMs)
        assertEquals(10_500L, line.words[0].endMs)
        assertEquals("Hello ", line.words[0].text)
        assertEquals(10_500L, line.words[1].startMs)
        assertEquals(12_000L, line.words[1].endMs)
        assertEquals("world", line.words[1].text)
        assertTrue(lyrics.lines[1].words.isEmpty())
    }

    @Test
    fun invalidWordTimestampsFallBackToLineHighlighting() {
        val lyrics = LrcParser.parse("s1", "[00:10.00]<00:10.00>Hello <00:99.00>world")!!
        val line = lyrics.lines.single()
        assertEquals("Hello world", line.text)
        assertTrue(line.words.isEmpty())
        assertTrue(lyrics.isSynced)
    }

    @Test
    fun wordTimestampsBeforeLineStartAreRejected() {
        val lyrics = LrcParser.parse("s1", "[00:10.00]<00:09.50>Early <00:10.50>late")!!
        val line = lyrics.lines.single()
        assertEquals("Early late", line.text)
        assertTrue(line.words.isEmpty())
    }

    @Test
    fun repeatedLineTimestampsDropWordTimingsToAvoidFabrication() {
        val lyrics = LrcParser.parse("s1", "[00:10.00][00:30.00]<00:10.00>Hello <00:10.50>world")!!
        assertEquals(2, lyrics.lines.size)
        assertTrue(lyrics.lines.all { it.words.isEmpty() })
        assertEquals("Hello world", lyrics.lines.first().text)
    }

    @Test
    fun fallsBackToUnsyncedTextAndCleansBrokenTimestampTags() {
        val raw = """
            [Verse 1]
            First plain line
            [00:xx]Second plain line
            [00:bad]
        """.trimIndent()

        val lyrics = LrcParser.parse("s1", raw)!!
        assertFalse(lyrics.isSynced)
        assertEquals(
            listOf("[Verse 1]", "First plain line", "Second plain line"),
            lyrics.lines.map { it.text },
        )
        assertTrue(lyrics.lines.all { it.startMs == 0L && it.endMs == null && it.words.isEmpty() })
    }

    @Test
    fun validTimedLinesIgnoreMalformedLines() {
        val raw = """
            [00:01.00]Good line
            [00:bad]Broken line
            Not timed
        """.trimIndent()

        val lyrics = LrcParser.parse("s1", raw)!!
        assertTrue(lyrics.isSynced)
        assertEquals(1, lyrics.lines.size)
        assertEquals("Good line", lyrics.lines.single().text)
    }

    @Test
    fun blankAndMetadataOnlyInputsReturnNull() {
        assertNull(LrcParser.parse("s1", null))
        assertNull(LrcParser.parse("s1", "   "))
        assertNull(LrcParser.parse("s1", "[ar:Nova]\n[ti:Song]\n[00:12.00]"))
    }
}
