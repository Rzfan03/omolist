package com.omo.music.feature.library

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.designsystem.components.TextInputDialog
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import kotlinx.coroutines.launch

@Composable
fun LibraryRoute(
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onPlaylistClick: (Long) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    modifier: Modifier = Modifier,
) {
    val viewModel: LibraryViewModel = viewModel(
        factory = viewModelFactory {
            initializer { LibraryViewModel(libraryRepository) }
        },
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val playbackState by playback.state.collectAsStateWithLifecycle()
    var selectedSong by remember { mutableStateOf<Song?>(null) }
    var showCreateDialog by remember { mutableStateOf(false) }
    var createBusy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val nowMs = remember(state.history) { System.currentTimeMillis() }

    LibraryScreen(
        state = state,
        nowMs = nowMs,
        onTabSelect = viewModel::onTabSelect,
        onQueryChange = viewModel::onQueryChange,
        onClearQuery = viewModel::onClearQuery,
        onSortChange = viewModel::onSortChange,
        onPlaySongs = { queue, index -> playback.playQueue(queue, index) },
        onPlaylistClick = onPlaylistClick,
        onAlbumClick = onAlbumClick,
        onArtistClick = onArtistClick,
        onSongMore = { selectedSong = it },
        onCreatePlaylistClick = { showCreateDialog = true },
        modifier = modifier,
        playingSongId = playbackState.currentSong?.id,
    )

    if (showCreateDialog) {
        TextInputDialog(
            title = "New playlist",
            label = "Playlist name",
            placeholder = "e.g. Late night",
            confirmText = "Create",
            confirmLoading = createBusy,
            onDismiss = {
                if (!createBusy) showCreateDialog = false
            },
            onConfirm = { name ->
                if (createBusy) return@TextInputDialog
                createBusy = true
                scope.launch {
                    val result = libraryRepository.createPlaylist(name)
                    createBusy = false
                    showCreateDialog = false
                    result.onSuccess { playlistId ->
                        viewModel.onTabSelect(LibraryTab.PLAYLISTS)
                        onPlaylistClick(playlistId)
                    }
                }
            },
        )
    }

    SongActionsHost(
        selectedSong = selectedSong,
        playback = playback,
        libraryRepository = libraryRepository,
        onDismiss = { selectedSong = null },
    )
}
