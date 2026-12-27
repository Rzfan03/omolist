package com.omo.music.feature.player

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.LyricLine
import com.omo.music.domain.model.Lyrics
import com.omo.music.domain.model.LyricsFontWeight
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.model.Song
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1200dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class LyricsScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val song = Song(id = "s1", title = "First Light", artist = "Nova", duration = 180_000L)

    private fun setContent(
        state: LoadState<Lyrics?>,
        positionMs: Long = 0L,
        isPlaying: Boolean = false,
        style: LyricsStyle = LyricsStyle(),
        reducedMotion: Boolean = false,
        onSeek: (Long) -> Unit = {},
        onRetry: () -> Unit = {},
        onStyleChange: (LyricsStyle) -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme {
                LyricsScreen(
                    state = state,
                    song = song,
                    positionMs = positionMs,
                    isPlaying = isPlaying,
                    durationMs = 180_000L,
                    style = style,
                    reducedMotion = reducedMotion,
                    onBack = {},
                    onSeek = onSeek,
                    onRetry = onRetry,
                    onStyleChange = onStyleChange,
                )
            }
        }
    }

    @Test
    fun loadingStateShowsProgressMessage() {
        setContent(LoadState.Loading)
        rule.onNodeWithText("Loading lyrics...").assertIsDisplayed()
    }

    @Test
    fun errorStateRetries() {
        var retries = 0
        setContent(LoadState.Error("offline"), onRetry = { retries += 1 })
        rule.onNodeWithText("Could not load lyrics").assertIsDisplayed()
        rule.onNodeWithText("Try again").performClick()
        assertEquals(1, retries)
    }

    @Test
    fun missingLyricsExplainsUnavailable() {
        setContent(LoadState.Ready(null))
        rule.onNodeWithText("No lyrics for this track").assertIsDisplayed()
    }

    @Test
    fun syncedLyricsTapSeeksAndShowsAttribution() {
        var seekTo: Long? = null
        val lyrics = Lyrics(
            trackId = "s1",
            isSynced = true,
            lines = listOf(
                LyricLine(startMs = 10_000L, endMs = 20_000L, text = "First line"),
                LyricLine(startMs = 20_000L, text = "Second line"),
            ),
        )
        setContent(LoadState.Ready(lyrics), positionMs = 21_000L, onSeek = { seekTo = it })

        rule.onNodeWithText("First line").assertIsDisplayed()
        rule.onNodeWithText("Lyrics provided by YouTube Music").assertIsDisplayed()
        rule.onNodeWithText("First line").performClick()
        assertEquals(10_000L, seekTo)
    }

    @Test
    fun unsyncedLyricsRemainReadableAndDoNotSeek() {
        var seeks = 0
        val lyrics = Lyrics(
            trackId = "s1",
            isSynced = false,
            lines = listOf(LyricLine(startMs = 0L, text = "Plain line")),
        )
        setContent(LoadState.Ready(lyrics), onSeek = { seeks += 1 })

        rule.onNodeWithText("Unsynced lyrics").assertIsDisplayed()
        rule.onNodeWithText("Plain line").performClick()
        assertEquals(0, seeks)
    }

    @Test
    fun customizationSheetPersistsFontWeight() {
        var changed: LyricsStyle? = null
        val lyrics = Lyrics(
            trackId = "s1",
            isSynced = true,
            lines = listOf(LyricLine(startMs = 0L, text = "Line")),
        )
        setContent(LoadState.Ready(lyrics), onStyleChange = { changed = it })

        rule.onNodeWithContentDescription("Customize lyrics").performClick()
        rule.onNodeWithText("Lyrics appearance").assertIsDisplayed()
        rule.onNodeWithText("Bold").performClick()
        assertEquals(LyricsFontWeight.BOLD, changed?.fontWeight)
    }

    @Test
    fun reducedMotionDisablesAnimationIntensity() {
        setContent(
            LoadState.Ready(
                Lyrics(
                    trackId = "s1",
                    isSynced = true,
                    lines = listOf(LyricLine(startMs = 0L, text = "Line")),
                ),
            ),
            reducedMotion = true,
        )
        rule.onNodeWithContentDescription("Customize lyrics").performClick()
        rule.onNodeWithText(
            "Reduced motion is on, so lyric animation and animated scrolling are off.",
        ).assertIsDisplayed()
    }

    @Test
    fun activeLyricIndexFindsLatestStartedLine() {
        val lines = listOf(
            LyricLine(startMs = 1_000L, text = "a"),
            LyricLine(startMs = 2_000L, text = "b"),
            LyricLine(startMs = 4_000L, text = "c"),
        )
        assertEquals(-1, activeLyricIndex(lines, 500L))
        assertEquals(0, activeLyricIndex(lines, 1_000L))
        assertEquals(1, activeLyricIndex(lines, 3_999L))
        assertEquals(2, activeLyricIndex(lines, 9_000L))
    }
}
