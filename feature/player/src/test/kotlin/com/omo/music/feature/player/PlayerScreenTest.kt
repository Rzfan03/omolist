package com.omo.music.feature.player

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.playback.PlaybackUiState
import com.omo.music.domain.model.Song
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1400dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PlayerScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val song = Song(id = "s1", title = "First Light", artist = "Nova", duration = 180_000L)

    private fun setState(
        state: PlaybackUiState,
        isFavorite: Boolean = false,
        onToggleFavorite: () -> Unit = {},
        onShuffleQueue: () -> Unit = {},
        onRemoveFromQueue: (Int) -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme {
                PlayerScreen(
                    state = state,
                    isFavorite = isFavorite,
                    onBack = {},
                    onTogglePlay = {},
                    onNext = {},
                    onPrevious = {},
                    onSeek = {},
                    onToggleShuffle = {},
                    onCycleRepeat = {},
                    onToggleFavorite = onToggleFavorite,
                    onPlayAt = {},
                    onMoveInQueue = { _, _ -> },
                    onRemoveFromQueue = onRemoveFromQueue,
                    onClearQueue = {},
                    onDismissError = {},
                    onShuffleQueue = onShuffleQueue,
                )
            }
        }
    }

    @Test
    fun emptyStateExplainsWhatToPlay() {
        setState(PlaybackUiState())
        rule.onNodeWithText("Nothing playing").assertIsDisplayed()
        rule.onNodeWithText(
            "Pick a song from Home, Search, or your Library and it will start playing here."
        ).assertIsDisplayed()
    }

    @Test
    fun loadedTrackShowsTitleControlsAndQueueAccessories() {
        setState(
            state = PlaybackUiState(
                currentSong = song,
                queue = listOf(song, song),
                durationMs = 180_000L,
            ),
            isFavorite = false,
        )

        rule.onNodeWithText("First Light").assertIsDisplayed()
        rule.onNodeWithText("Now playing").assertIsDisplayed()
        rule.onNodeWithContentDescription("Previous track").assertExists()
        rule.onNodeWithContentDescription("Add to favorites").assertExists()
        rule.onNodeWithContentDescription("Open queue").assertExists()
        rule.onNodeWithContentDescription("Play").assertExists()
    }

    @Test
    fun favoriteToggleCallbackFires() {
        var toggled = 0
        val state = PlaybackUiState(currentSong = song, durationMs = 180_000L)
        rule.setContent {
            OmoTheme {
                PlayerScreen(
                    state = state,
                    isFavorite = false,
                    onBack = {},
                    onTogglePlay = {},
                    onNext = {},
                    onPrevious = {},
                    onSeek = {},
                    onToggleShuffle = {},
                    onCycleRepeat = {},
                    onToggleFavorite = { toggled += 1 },
                    onPlayAt = {},
                    onMoveInQueue = { _, _ -> },
                    onRemoveFromQueue = {},
                    onClearQueue = {},
                    onDismissError = {},
                )
            }
        }
        rule.onNodeWithContentDescription("Add to favorites").performClick()
        assertEquals(1, toggled)
    }

    @Test
    fun queueSheetExposesDragHandlesShuffleAndRemove() {
        val second = song.copy(id = "s2", title = "Second Wind")
        var shuffled = 0
        var removedIndex: Int? = null
        setState(
            state = PlaybackUiState(
                currentSong = song,
                queue = listOf(song, second),
                durationMs = 180_000L,
            ),
            onShuffleQueue = { shuffled += 1 },
            onRemoveFromQueue = { removedIndex = it },
        )

        rule.onNodeWithContentDescription("Open queue").performClick()
        rule.onNodeWithText("2 tracks").assertIsDisplayed()
        rule.onNodeWithContentDescription("Drag First Light to reorder the queue").assertExists()
        rule.onNodeWithContentDescription("Drag Second Wind to reorder the queue").assertExists()
        rule.onNodeWithContentDescription("Remove Second Wind from queue").performClick()
        assertEquals(1, removedIndex)
        rule.onNodeWithText("Shuffle queue").performClick()
        assertEquals(1, shuffled)
    }

    @Test
    fun audioControlsSheetShowsSpeedSleepAndEqualizer() {
        setState(
            state = PlaybackUiState(
                currentSong = song,
                queue = listOf(song),
                durationMs = 180_000L,
                playbackSpeed = 1.25f,
                audioSessionId = 7,
            ),
        )
        rule.onNodeWithContentDescription("Audio controls").performClick()
        rule.onNodeWithText("Audio").assertIsDisplayed()
        rule.onNodeWithText("Playback speed").assertIsDisplayed()
        rule.onNodeWithText("Sleep timer").assertIsDisplayed()
        rule.onNodeWithText("Equalizer").assertIsDisplayed()
        rule.onNodeWithText("Audio visualizer").assertIsDisplayed()
    }
}
