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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Album
import androidx.compose.material.icons.rounded.MusicNote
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
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.AlbumDetail
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun AlbumDetailScreen(
    state: LoadState<AlbumDetail>,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onPlay: (List<Song>, Int) -> Unit,
    onShuffle: (List<Song>) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (String) -> Unit,
    onSongMore: (Song) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = (state as? LoadState.Ready)?.data?.album?.title ?: "Album",
            onBack = onBack,
        )
        when (state) {
            LoadState.Loading -> OmoLoadingState(
                message = "Loading album...",
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            is LoadState.Error -> OmoErrorState(
                title = "Could not load this album",
                message = state.message,
                onRetry = onRetry,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            is LoadState.Ready -> {
                val detail = state.data
                val album = detail.album
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = OmoSpacing.xxl),
                    verticalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
                ) {
                    item(key = "header") {
                        DetailHeader(
                            title = album.title,
                            subtitle = album.artistName,
                            secondaryLine = album.year?.let { "Album, $it" } ?: "Album",
                            artworkUrl = album.artworkUrl,
                            fallbackIcon = Icons.Rounded.Album,
                        )
                    }
                    item(key = "buttons") {
                        DetailPlayButtons(
                            onPlay = { onPlay(detail.songs, 0) },
                            onShuffle = { onShuffle(detail.songs) },
                            enabled = detail.songs.isNotEmpty(),
                        )
                    }
                    if (detail.otherVersions.isNotEmpty()) {
                        item(key = "other_versions") {
                            Column {
                                Spacer(Modifier.height(OmoSpacing.sm))
                                OmoSectionHeader(
                                    title = "Other versions",
                                    modifier = Modifier.padding(horizontal = OmoSpacing.xl),
                                )
                                Spacer(Modifier.height(OmoSpacing.sm))
                                LazyRow(
                                    contentPadding = PaddingValues(horizontal = OmoSpacing.xl),
                                    horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
                                ) {
                                    itemsIndexed(
                                        items = detail.otherVersions,
                                        key = { index, version -> "version:${version.id}:$index" },
                                    ) { _, version ->
                                        CatalogCard(
                                            item = CatalogItem.AlbumItem(version),
                                            onClick = { onAlbumClick(version) },
                                        )
                                    }
                                }
                                Spacer(Modifier.height(OmoSpacing.sm))
                            }
                        }
                    }
                    item(key = "tracks_header") {
                        OmoSectionHeader(
                            title = "Tracks",
                            modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = 6.dp),
                        )
                    }
                    if (detail.songs.isEmpty()) {
                        item(key = "empty") {
                            OmoEmptyState(
                                icon = Icons.Rounded.MusicNote,
                                title = "No tracks available",
                                message = "This album does not list any playable tracks right now.",
                            )
                        }
                    } else {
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
                    if (album.artistId != null) {
                        item(key = "artist_link") {
                            Spacer(Modifier.height(OmoSpacing.sm))
                            OmoSectionHeader(
                                title = "Artist",
                                subtitle = album.artistName,
                                actionLabel = "View artist",
                                onAction = { album.artistId?.let(onArtistClick) },
                                modifier = Modifier.padding(horizontal = OmoSpacing.xl),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AlbumDetailRoute(
    browseId: String,
    musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onBack: () -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var reloadKey by remember(browseId) { mutableIntStateOf(0) }
    val state by produceState<LoadState<AlbumDetail>>(initialValue = LoadState.Loading, browseId, reloadKey) {
        value = LoadState.Loading
        value = musicRepository.getAlbum(browseId).fold(
            onSuccess = { LoadState.Ready(it) },
            onFailure = { LoadState.Error(it.toUserMessage()) },
        )
    }
    var selectedSong by remember { mutableStateOf<Song?>(null) }
    val playbackState by playback.state.collectAsStateWithLifecycle()

    AlbumDetailScreen(
        state = state,
        onBack = onBack,
        onRetry = { reloadKey++ },
        onPlay = { queue, index -> playback.playQueue(queue, index) },
        onShuffle = { queue ->
            if (queue.isNotEmpty()) playback.playQueue(queue.shuffled(), 0)
        },
        onAlbumClick = onAlbumClick,
        onArtistClick = onArtistClick,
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
