package com.omo.music.feature.playlist

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.PlaylistDetail
import com.omo.music.domain.model.Song
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1400dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PlaylistDetailScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val playlist = Playlist(
        id = 1L,
        name = "Late night",
        createdAt = 1L,
        updatedAt = 1L,
    )
    private val song = Song(id = "s1", title = "First Light", artist = "Nova", duration = 180_000L)

    private fun setState(state: LoadState<PlaylistDetail?>) {
        rule.setContent {
            OmoTheme {
                PlaylistDetailScreen(
                    state = state,
                    onBack = {},
                    onPlay = { _, _ -> },
                    onShuffle = {},
                    onRenameClick = {},
                    onDeleteClick = {},
                    onChangeArtwork = {},
                    onRemoveArtwork = {},
                    onSongMore = { _, _ -> },
                )
            }
        }
    }

    @Test
    fun loadingShowsSpinner() {
        setState(LoadState.Loading)
        rule.onNodeWithText("Loading playlist...").assertIsDisplayed()
    }

    @Test
    fun readyShowsPlaylistNameAndTracks() {
        val detail = PlaylistDetail(playlist = playlist, songs = listOf(song))
        setState(LoadState.Ready(detail))

        rule.onNodeWithText("Tracks").assertIsDisplayed()
        rule.onNodeWithText("First Light").assertIsDisplayed()
        rule.onNodeWithText("Play").assertIsDisplayed()
        rule.onNodeWithText("Shuffle").assertIsDisplayed()
    }

    @Test
    fun emptyPlaylistExplainsHowToAddTracks() {
        val detail = PlaylistDetail(playlist = playlist, songs = emptyList())
        setState(LoadState.Ready(detail))
        rule.onNodeWithText("No tracks in this playlist").assertIsDisplayed()
        rule.onNodeWithText(
            "Open any song's menu and choose Add to playlist to bring it here. Then you can reorder and play it."
        ).assertIsDisplayed()
    }
}
