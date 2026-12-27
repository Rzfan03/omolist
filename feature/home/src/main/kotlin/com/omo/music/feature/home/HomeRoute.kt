package com.omo.music.feature.home

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import java.util.Calendar

@Composable
fun HomeRoute(
    musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    userName: String,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    onPlaylistClick: (Long) -> Unit,
    modifier: Modifier = Modifier,
) {
    val viewModel: HomeViewModel = viewModel(
        factory = viewModelFactory {
            initializer { HomeViewModel(musicRepository, libraryRepository) }
        },
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val playbackState by playback.state.collectAsStateWithLifecycle()
    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    HomeScreen(
        state = state,
        greeting = "${greetingForHour(hour)}, $userName",
        onRefresh = viewModel::refresh,
        onPlaySong = { queue, index -> playback.playQueue(queue, index) },
        onAlbumClick = onAlbumClick,
        onArtistClick = onArtistClick,
        onRemotePlaylistClick = onRemotePlaylistClick,
        onPlaylistClick = onPlaylistClick,
        playingSongId = playbackState.currentSong?.id,
        modifier = modifier,
    )
}
