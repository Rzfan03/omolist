package com.omo.music.feature.search

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchHistoryEntry
import com.omo.music.domain.model.Song
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1600dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class SearchScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val song = Song(id = "s1", title = "First Light", artist = "Nova", duration = 180_000L)

    private fun setState(
        state: SearchUiState,
        onQueryChange: (String) -> Unit = {},
        onSubmit: () -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme {
                SearchScreen(
                    state = state,
                    onQueryChange = onQueryChange,
                    onSubmit = onSubmit,
                    onSuggestionClick = {},
                    onFilterChange = {},
                    onClearQuery = {},
                    onLoadMore = {},
                    onRetry = {},
                    onHistoryClick = {},
                    onRemoveHistory = {},
                    onClearHistory = {},
                    onPlaySongs = { _, _ -> },
                    onAlbumClick = {},
                    onArtistClick = {},
                    onRemotePlaylistClick = {},
                    onSongMore = {},
                )
            }
        }
    }

    @Test
    fun idleWithoutHistoryShowsGuidance() {
        setState(SearchUiState())
        rule.onNodeWithText("Find something to play").assertIsDisplayed()
        rule.onNodeWithText(
            "Search YouTube Music for songs, albums, artists and playlists. Your recent searches will appear here."
        ).assertIsDisplayed()
    }

    @Test
    fun idleWithHistoryShowsRecentSearches() {
        val state = SearchUiState(
            history = listOf(SearchHistoryEntry(id = 1L, query = "jazz", searchedAt = 1L)),
        )
        setState(state)
        rule.onNodeWithText("Recent searches").assertIsDisplayed()
        rule.onNodeWithText("jazz").assertIsDisplayed()
        rule.onNodeWithText("Clear all").assertIsDisplayed()
    }

    @Test
    fun resultsShowHeaderAndSongs() {
        val state = SearchUiState(
            query = "jazz",
            hasSearched = true,
            results = listOf(CatalogItem.SongItem(song)),
        )
        setState(state)
        rule.onNodeWithText("Results for \"jazz\"").assertIsDisplayed()
        rule.onNodeWithText("First Light").assertIsDisplayed()
    }

    @Test
    fun errorShowsRetryableFailure() {
        val state = SearchUiState(
            query = "jazz",
            hasSearched = true,
            error = "No connection",
        )
        setState(state)
        rule.onNodeWithText("Search failed").assertIsDisplayed()
        rule.onNodeWithText("No connection").assertIsDisplayed()
    }

    @Test
    fun noResultsExplainsTheQuery() {
        val state = SearchUiState(
            query = "xyz",
            hasSearched = true,
            filter = SearchFilter.SONGS,
        )
        setState(state)
        rule.onNodeWithText("No results found").assertIsDisplayed()
        rule.onNodeWithText("Nothing matched \"xyz\" in songs. Try a different spelling or another filter.").assertIsDisplayed()
    }
}
