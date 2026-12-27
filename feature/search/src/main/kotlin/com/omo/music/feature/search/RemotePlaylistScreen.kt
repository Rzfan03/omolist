package com.omo.music.feature.search

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.common.trackCountLabel
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.RemotePlaylistDetail
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun RemotePlaylistScreen(
    state: LoadState<RemotePlaylistDetail>,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onPlay: (List<Song>, Int) -> Unit,
    onShuffle: (List<Song>) -> Unit,
    onSongMore: (Song) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = (state as? LoadState.Ready)?.data?.playlist?.name ?: "Playlist",
            onBack = onBack,
        )
        when (state) {
            LoadState.Loading -> OmoLoadingState(
                message = "Loading playlist...",
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            is LoadState.Error -> OmoErrorState(
                title = "Could not load this playlist",
                message = state.message,
                onRetry = onRetry,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            is LoadState.Ready -> {
                val detail = state.data
                val playlist = detail.playlist
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = OmoSpacing.xxl),
                    verticalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
                ) {
                    item(key = "header") {
                        DetailHeader(
                            title = playlist.name,
                            subtitle = playlist.author,
                            secondaryLine = listOfNotNull(
                                trackCountLabel(detail.songs.size).takeIf { detail.songs.isNotEmpty() },
                                playlist.trackCountText,
                            ).distinct().joinToString(" · ").ifBlank { "Playlist" },
                            artworkUrl = playlist.artworkUrl,
                            fallbackIcon = Icons.Rounded.QueueMusic,
                        )
                    }
                    item(key = "buttons") {
                        DetailPlayButtons(
                            onPlay = { onPlay(detail.songs, 0) },
                            onShuffle = { onShuffle(detail.songs) },
                            enabled = detail.songs.isNotEmpty(),
                        )
                    }
                    if (detail.songs.isEmpty()) {
                        item(key = "empty") {
                            OmoEmptyState(
                                icon = Icons.Rounded.MusicNote,
                                title = "No tracks available",
                                message = "This playlist does not list any playable tracks right now.",
                            )
                        }
                    } else {
                        item(key = "tracks_header") {
                            OmoSectionHeader(
                                title = "Tracks",
                                modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = 6.dp),
                            )
                        }
                        itemsIndexed(
                            items = detail.songs,
                            key = { index, song -> "track:${song.id}:$index" },
                        ) { index, song ->
                            SongRow(
                                song = song,
                                onClick = { onPlay(detail.songs, index) },
                                isPlaying = song.id == playingSongId,
                                leadingText = "${index + 1}",
                                onMore = { onSongMore(song) },
                                modifier = Modifier.padding(horizontal = OmoSpacing.lg),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun RemotePlaylistRoute(
    playlistId: String,
    musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var reloadKey by remember(playlistId) { mutableIntStateOf(0) }
    val state by produceState<LoadState<RemotePlaylistDetail>>(
        initialValue = LoadState.Loading,
        playlistId,
        reloadKey,
    ) {
        value = LoadState.Loading
        value = musicRepository.getRemotePlaylist(playlistId).fold(
            onSuccess = { LoadState.Ready(it) },
            onFailure = { LoadState.Error(it.toUserMessage()) },
        )
    }
    var selectedSong by remember { mutableStateOf<Song?>(null) }
    val playbackState by playback.state.collectAsStateWithLifecycle()

    RemotePlaylistScreen(
        state = state,
        onBack = onBack,
        onRetry = { reloadKey++ },
        onPlay = { queue, index -> playback.playQueue(queue, index) },
        onShuffle = { queue ->
            if (queue.isNotEmpty()) playback.playQueue(queue.shuffled(), 0)
        },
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
