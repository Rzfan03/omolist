package com.omo.music.feature.home

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.HomeFeed
import com.omo.music.domain.model.HomeSection
import com.omo.music.domain.model.Song
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1600dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class HomeScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val song = Song(
        id = "s1",
        title = "First Light",
        artist = "Nova",
        album = "Dawn",
        duration = 180_000L,
        sourceId = "s1",
    )

    private fun setHome(
        state: HomeUiState,
        greeting: String = "Good evening",
        onRefresh: () -> Unit = {},
        onPlaySong: (List<Song>, Int) -> Unit = { _, _ -> },
    ) {
        rule.setContent {
            OmoTheme {
                HomeScreen(
                    state = state,
                    greeting = greeting,
                    onRefresh = onRefresh,
                    onPlaySong = onPlaySong,
                    onAlbumClick = {},
                    onArtistClick = {},
                    onRemotePlaylistClick = {},
                    onPlaylistClick = {},
                )
            }
        }
    }

    @Test
    fun greetingOnlyDependsOnHourBucket() {
        assertEquals("Good morning", greetingForHour(5))
        assertEquals("Good afternoon", greetingForHour(12))
        assertEquals("Good evening", greetingForHour(18))
        assertEquals("Good night", greetingForHour(23))
        assertEquals("Good night", greetingForHour(3))
    }

    @Test
    fun showsLoadingIndicator() {
        setHome(HomeUiState(isLoading = true))
        rule.onNodeWithText("Good evening").assertIsDisplayed()
        rule.onNodeWithText("Ready for your next listen?").assertIsDisplayed()
        rule.onNodeWithText("Loading your music...").assertIsDisplayed()
    }

    @Test
    fun emptyFeedShowsExplainedEmptyState() {
        setHome(HomeUiState(isLoading = false, feed = HomeFeed()))
        rule.onNodeWithText("Nothing here yet").assertIsDisplayed()
        rule.onNodeWithText(
            "Start searching for songs and artists. Your recommendations and recent plays will show up here."
        ).assertIsDisplayed()
    }

    @Test
    fun errorCardRetriesOnClick() {
        var retries = 0
        setHome(
            state = HomeUiState(isLoading = false, feed = null, error = "You are offline"),
            onRefresh = { retries += 1 },
        )
        rule.onNodeWithText("Recommendations unavailable").assertIsDisplayed()
        rule.onNodeWithText("You are offline").assertIsDisplayed()
        rule.onNodeWithText("Try again").performClick()
        assertEquals(1, retries)
    }

    @Test
    fun rendersFeedSectionsAndRecentlyPlayed() {
        var playedIndex = -1
        setHome(
            state = HomeUiState(
                isLoading = false,
                recentlyPlayed = listOf(song),
                feed = HomeFeed(
                    sections = listOf(
                        HomeSection(title = "Made for you", items = listOf(CatalogItem.SongItem(song)))
                    )
                ),
            ),
            onPlaySong = { _, index -> playedIndex = index },
        )
        rule.onNodeWithText("Recently played").assertIsDisplayed()
        rule.onNodeWithText("Made for you").assertIsDisplayed()
        rule.onAllNodesWithText("First Light")[0].performClick()
        assertEquals(0, playedIndex)
    }
}
