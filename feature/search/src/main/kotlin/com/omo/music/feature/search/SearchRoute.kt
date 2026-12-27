package com.omo.music.feature.search

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository

@Composable
fun SearchRoute(
    musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    modifier: Modifier = Modifier,
) {
    val viewModel: SearchViewModel = viewModel(
        factory = viewModelFactory {
            initializer { SearchViewModel(musicRepository, libraryRepository) }
        },
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val playbackState by playback.state.collectAsStateWithLifecycle()
    var selectedSong by remember { mutableStateOf<Song?>(null) }

    SearchScreen(
        state = state,
        onQueryChange = viewModel::onQueryChange,
        onSubmit = viewModel::onSubmit,
        onSuggestionClick = viewModel::onSuggestionClick,
        onFilterChange = viewModel::onFilterChange,
        onClearQuery = viewModel::onClearQuery,
        onLoadMore = viewModel::onLoadMore,
        onRetry = viewModel::onRetry,
        onHistoryClick = viewModel::onHistoryClick,
        onRemoveHistory = viewModel::onRemoveHistory,
        onClearHistory = viewModel::onClearHistory,
        onPlaySongs = { queue, index -> playback.playQueue(queue, index) },
        onAlbumClick = onAlbumClick,
        onArtistClick = onArtistClick,
        onRemotePlaylistClick = onRemotePlaylistClick,
        onSongMore = { selectedSong = it },
        modifier = modifier,
        playingSongId = playbackState.currentSong?.id,
    )

    SongActionsHost(
        selectedSong = selectedSong,
        playback = playback,
        libraryRepository = libraryRepository,
        onDismiss = { selectedSong = null },
    )
}
