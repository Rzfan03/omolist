package com.omo.music.feature.search

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Text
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
import com.omo.music.core.designsystem.components.CatalogCard
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.ArtistDetail
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun ArtistDetailScreen(
    state: LoadState<ArtistDetail>,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onShuffle: (List<Song>) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    onSongMore: (Song) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val colors = OmoTheme.colors
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = (state as? LoadState.Ready)?.data?.artist?.name ?: "Artist",
            onBack = onBack,
        )
        when (state) {
            LoadState.Loading -> OmoLoadingState(
                message = "Loading artist...",
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            is LoadState.Error -> OmoErrorState(
                title = "Could not load this artist",
                message = state.message,
                onRetry = onRetry,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            is LoadState.Ready -> {
                val detail = state.data
                val description = detail.description?.takeIf { it.isNotBlank() }
                val topSongs = detail.topSongs
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = OmoSpacing.xxl),
                    verticalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
                ) {
                    item(key = "header") {
                        Column(modifier = Modifier.fillMaxSize()) {
                            DetailHeader(
                                title = detail.artist.name,
                                subtitle = "Artist",
                                artworkUrl = detail.artist.artworkUrl,
                                shape = CircleShape,
                                fallbackIcon = Icons.Rounded.Person,
                            )
                            if (description != null) {
                                Text(
                                    text = description,
                                    style = OmoTheme.typography.bodySmall,
                                    color = colors.secondaryText,
                                    modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.xs),
                                    maxLines = 6,
                                )
                            }
                        }
                    }
                    if (topSongs.isNotEmpty()) {
                        item(key = "buttons") {
                            DetailPlayButtons(
                                onPlay = { onPlaySongs(topSongs, 0) },
                                onShuffle = { onShuffle(topSongs) },
                            )
                        }
                        item(key = "top_header") {
                            OmoSectionHeader(
                                title = "Top songs",
                                modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = 6.dp),
                            )
                        }
                        itemsIndexed(
                            items = topSongs,
                            key = { index, song -> "top:${song.id}:$index" },
                        ) { index, song ->
                            SongRow(
                                song = song,
                                onClick = { onPlaySongs(topSongs, index) },
                                isPlaying = song.id == playingSongId,
                                leadingText = "${index + 1}",
                                onMore = { onSongMore(song) },
                                modifier = Modifier.padding(horizontal = OmoSpacing.lg),
                            )
                        }
                    }
                    if (detail.albums.isNotEmpty()) {
                        item(key = "albums") {
                            CatalogShelf(
                                title = "Albums",
                                items = detail.albums.map { CatalogItem.AlbumItem(it) },
                                onAlbumClick = onAlbumClick,
                                onRemotePlaylistClick = onRemotePlaylistClick,
                            )
                        }
                    }
                    if (detail.singles.isNotEmpty()) {
                        item(key = "singles") {
                            CatalogShelf(
                                title = "Singles and EPs",
                                items = detail.singles.map { CatalogItem.AlbumItem(it) },
                                onAlbumClick = onAlbumClick,
                                onRemotePlaylistClick = onRemotePlaylistClick,
                            )
                        }
                    }
                    if (detail.playlists.isNotEmpty()) {
                        item(key = "playlists") {
                            CatalogShelf(
                                title = "Playlists",
                                items = detail.playlists.map { CatalogItem.PlaylistItem(it) },
                                onAlbumClick = onAlbumClick,
                                onRemotePlaylistClick = onRemotePlaylistClick,
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(0.dp))
    }
}

@Composable
internal fun CatalogShelf(
    title: String,
    items: List<CatalogItem>,
    onAlbumClick: (Album) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        Spacer(Modifier.height(10.dp))
        OmoSectionHeader(
            title = title,
            modifier = Modifier.padding(horizontal = OmoSpacing.xl),
        )
        Spacer(Modifier.height(OmoSpacing.sm))
        LazyRow(
            contentPadding = PaddingValues(horizontal = OmoSpacing.xl),
            horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
        ) {
            itemsIndexed(
                items = items,
                key = { index, item -> "${item.stableKey}:$index" },
            ) { _, item ->
                CatalogCard(
                    item = item,
                    onClick = {
                        when (item) {
                            is CatalogItem.AlbumItem -> onAlbumClick(item.album)
                            is CatalogItem.PlaylistItem -> onRemotePlaylistClick(item.playlist)
                            else -> Unit
                        }
                    },
                )
            }
        }
        Spacer(Modifier.height(OmoSpacing.xs))
    }
}

@Composable
fun ArtistDetailRoute(
    browseId: String,
    musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onBack: () -> Unit,
    onAlbumClick: (Album) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    modifier: Modifier = Modifier,
) {
    var reloadKey by remember(browseId) { mutableIntStateOf(0) }
    val state by produceState<LoadState<ArtistDetail>>(initialValue = LoadState.Loading, browseId, reloadKey) {
        value = LoadState.Loading
        value = musicRepository.getArtist(browseId).fold(
            onSuccess = { LoadState.Ready(it) },
            onFailure = { LoadState.Error(it.toUserMessage()) },
        )
    }
    var selectedSong by remember { mutableStateOf<Song?>(null) }
    val playbackState by playback.state.collectAsStateWithLifecycle()

    ArtistDetailScreen(
        state = state,
        onBack = onBack,
        onRetry = { reloadKey++ },
        onPlaySongs = { queue, index -> playback.playQueue(queue, index) },
        onShuffle = { queue ->
            if (queue.isNotEmpty()) playback.playQueue(queue.shuffled(), 0)
        },
        onAlbumClick = onAlbumClick,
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
