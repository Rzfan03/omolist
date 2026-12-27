package com.omo.music.feature.profile

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.UserProfile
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
class ProfileScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val profile = UserProfile(
        username = "nova",
        displayName = "Nova",
        bio = "Ambient jazz",
    )
    private val playlist = Playlist(
        id = 1L,
        name = "Late night",
        createdAt = 1L,
        updatedAt = 1L,
    )
    private val song = Song(id = "s1", title = "First Light", artist = "Nova", duration = 180_000L)

    private fun setState(
        state: ProfileUiState,
        onEditProfile: () -> Unit = {},
        onPlaylistClick: (Long) -> Unit = {},
        onOpenLibrary: () -> Unit = {},
        onPlaySongs: (List<Song>, Int) -> Unit = { _, _ -> },
        onSongMore: (Song) -> Unit = {},
        onSignOutClick: () -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme {
                ProfileScreen(
                    state = state,
                    onEditProfile = onEditProfile,
                    onPlaylistClick = onPlaylistClick,
                    onOpenLibrary = onOpenLibrary,
                    onPlaySongs = onPlaySongs,
                    onSongMore = onSongMore,
                    onSignOutClick = onSignOutClick,
                    playingSongId = null,
                )
            }
        }
    }

    @Test
    fun loadingShowsSpinner() {
        setState(ProfileUiState(isLoading = true))
        rule.onNodeWithText("Loading your profile...").assertIsDisplayed()
    }

    @Test
    fun errorShowsRetryableError() {
        setState(ProfileUiState(isLoading = false, error = "Could not load your profile"))
        rule.onNodeWithText("Could not load your profile").assertIsDisplayed()
    }

    @Test
    fun noProfileExplainsSetup() {
        setState(ProfileUiState(isLoading = false))
        rule.onNodeWithText("No profile on this device").assertIsDisplayed()
        rule.onNodeWithText("Create a username to set up your local profile.").assertIsDisplayed()
    }

    @Test
    fun loadedProfileShowsHeaderSectionsAndSignOut() {
        var signedOut = 0
        setState(
            state = ProfileUiState(
                isLoading = false,
                profile = profile,
                playlists = listOf(playlist),
                likedSongs = listOf(song),
            ),
            onSignOutClick = { signedOut += 1 },
        )

        rule.onNodeWithText("Playlists").assertIsDisplayed()
        rule.onNodeWithText("Liked music").assertIsDisplayed()
        rule.onNodeWithText("Late night").assertIsDisplayed()
        rule.onNodeWithText("First Light").assertIsDisplayed()
        rule.onNodeWithText("Local profile").assertIsDisplayed()
        rule.onNodeWithText("Sign out and reset").assertIsDisplayed()

        rule.onNodeWithText("Sign out and reset").performClick()
        assertEquals(1, signedOut)
    }

    @Test
    fun emptySectionsShowExplainedEmptyStates() {
        setState(
            state = ProfileUiState(isLoading = false, profile = profile),
        )
        rule.onNodeWithText("No playlists yet. Create one from the Library tab or from any song's menu.").assertIsDisplayed()
        rule.onNodeWithText("Songs you like will show up here. Tap the heart on any track to add it.").assertIsDisplayed()
    }
}
