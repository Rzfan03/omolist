package com.omo.music.feature.library

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.omo.music.core.designsystem.theme.OmoTheme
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
class LibraryScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private fun setState(
        state: LibraryUiState,
        onTabSelect: (LibraryTab) -> Unit = {},
        onQueryChange: (String) -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme {
                LibraryScreen(
                    state = state,
                    nowMs = 0L,
                    onTabSelect = onTabSelect,
                    onQueryChange = onQueryChange,
                    onClearQuery = {},
                    onSortChange = {},
                    onPlaySongs = { _, _ -> },
                    onPlaylistClick = {},
                    onAlbumClick = {},
                    onArtistClick = {},
                    onSongMore = {},
                    onCreatePlaylistClick = {},
                )
            }
        }
    }

    @Test
    fun loadingShowsSpinner() {
        setState(LibraryUiState(isLoading = true))
        rule.onNodeWithText("Loading your library...").assertIsDisplayed()
    }

    @Test
    fun tabsAndSearchPlaceholderAreVisible() {
        setState(LibraryUiState(isLoading = false))
        rule.onNodeWithText("Search your library").assertIsDisplayed()
        rule.onNodeWithText("Liked").assertIsDisplayed()
        rule.onNodeWithText("Playlists").assertIsDisplayed()
        rule.onNodeWithText("Albums").assertIsDisplayed()
        rule.onNodeWithText("Artists").assertIsDisplayed()
        rule.onNodeWithText("History").assertIsDisplayed()
    }

    @Test
    fun likedTabEmptyStateIsExplained() {
        setState(LibraryUiState(isLoading = false))
        rule.onNodeWithText("No liked songs yet").assertIsDisplayed()
        rule.onNodeWithText(
            "Tap the heart on any track to keep it here for quick listening."
        ).assertIsDisplayed()
    }

    @Test
    fun filteringShowsNoMatchesHint() {
        setState(LibraryUiState(isLoading = false, query = "zzz"))
        rule.onNodeWithText("No matches in liked songs").assertIsDisplayed()
    }

    @Test
    fun tabSelectionReportsCallback() {
        var selected: LibraryTab? = null
        setState(
            state = LibraryUiState(isLoading = false),
            onTabSelect = { selected = it },
        )
        rule.onNodeWithText("Playlists").performClick()
        assertEquals(LibraryTab.PLAYLISTS, selected)
    }
}
