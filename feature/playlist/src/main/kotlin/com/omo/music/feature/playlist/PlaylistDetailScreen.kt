package com.omo.music.feature.playlist

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.common.trackCountLabel
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.GlassBottomSheet
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.SheetActionRow
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.PlaylistDetail
import com.omo.music.domain.model.Song

@Composable
fun PlaylistDetailScreen(
    state: LoadState<PlaylistDetail?>,
    onBack: () -> Unit,
    onPlay: (List<Song>, Int) -> Unit,
    onShuffle: (List<Song>) -> Unit,
    onRenameClick: () -> Unit,
    onDeleteClick: () -> Unit,
    onChangeArtwork: () -> Unit,
    onRemoveArtwork: () -> Unit,
    onSongMore: (Int, Song) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val colors = OmoTheme.colors
    val detail = (state as? LoadState.Ready)?.data
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = detail?.playlist?.name ?: "Playlist",
            onBack = onBack,
            actions = {
                if (detail != null) {
                    GlassIconButton(
                        icon = Icons.Rounded.Edit,
                        contentDescription = "Rename playlist",
                        onClick = onRenameClick,
                        container = false,
                    )
                    GlassIconButton(
                        icon = Icons.Rounded.DeleteOutline,
                        contentDescription = "Delete playlist",
                        onClick = onDeleteClick,
                        container = false,
                    )
                }
            },
        )
        when (state) {
            LoadState.Loading -> OmoLoadingState(
                message = "Loading playlist...",
                modifier = Modifier.padding(top = 48.dp),
            )
            is LoadState.Error -> OmoErrorState(
                title = "Could not load this playlist",
                message = state.message,
                onRetry = null,
                modifier = Modifier.padding(top = 24.dp),
            )
            is LoadState.Ready -> {
                if (detail == null) {
                    OmoEmptyState(
                        icon = Icons.Rounded.QueueMusic,
                        title = "Playlist not found",
                        message = "This playlist may have been deleted. Go back to see your remaining playlists.",
                        modifier = Modifier.padding(top = 32.dp),
                    )
                } else {
                    val playlist = detail.playlist
                    val songs = detail.songs
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(bottom = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        item(key = "header") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 8.dp, bottom = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Box(
                                    modifier = Modifier.size(156.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Artwork(
                                        url = playlist.artworkUri,
                                        contentDescription = "Playlist artwork for ${playlist.name}",
                                        modifier = Modifier.fillMaxSize(),
                                        shape = OmoShapes.extraLarge,
                                        fallbackIcon = Icons.Rounded.QueueMusic,
                                    )
                                    GlassIconButton(
                                        icon = Icons.Rounded.AddPhotoAlternate,
                                        contentDescription = "Change playlist artwork",
                                        onClick = onChangeArtwork,
                                        modifier = Modifier
                                            .align(Alignment.BottomEnd)
                                            .padding(6.dp),
                                    )
                                }
                                Spacer(Modifier.height(14.dp))
                                Text(
                                    text = playlist.name,
                                    style = OmoTheme.typography.headlineSmall,
                                    color = colors.primaryText,
                                    textAlign = TextAlign.Center,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(horizontal = 24.dp),
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = trackCountLabel(songs.size),
                                    style = OmoTheme.typography.bodyMedium,
                                    color = colors.secondaryText,
                                )
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 20.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    GlassButton(
                                        text = "Play",
                                        onClick = { onPlay(songs, 0) },
                                        icon = Icons.Rounded.PlayArrow,
                                        enabled = songs.isNotEmpty(),
                                        modifier = Modifier.weight(1f),
                                    )
                                    GlassButton(
                                        text = "Shuffle",
                                        onClick = { onShuffle(songs) },
                                        icon = Icons.Rounded.Shuffle,
                                        style = GlassButtonStyle.Secondary,
                                        enabled = songs.isNotEmpty(),
                                        modifier = Modifier.weight(1f),
                                    )
                                }
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp),
                                    horizontalArrangement = Arrangement.Center,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    TextButton(onClick = onChangeArtwork) {
                                        Text(
                                            text = if (playlist.artworkUri == null) "Add artwork" else "Change artwork",
                                            style = OmoTheme.typography.labelLarge,
                                            color = colors.accent,
                                        )
                                    }
                                    if (playlist.artworkUri != null) {
                                        TextButton(onClick = onRemoveArtwork) {
                                            Text(
                                                text = "Remove artwork",
                                                style = OmoTheme.typography.labelLarge,
                                                color = colors.secondaryText,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        item(key = "tracks_header") {
                            OmoSectionHeader(
                                title = "Tracks",
                                subtitle = if (songs.isEmpty()) null else "Use the track menu to reorder or remove songs",
                                modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp),
                            )
                        }
                        if (songs.isEmpty()) {
                            item(key = "empty") {
                                OmoEmptyState(
                                    icon = Icons.Rounded.PlaylistAdd,
                                    title = "No tracks in this playlist",
                                    message = "Open any song's menu and choose Add to playlist to bring it here. Then you can reorder and play it.",
                                )
                            }
                        } else {
                            itemsIndexed(
                                items = songs,
                                key = { index, song -> "playlist_song:${song.id}:$index" },
                            ) { index, song ->
                                SongRow(
                                    song = song,
                                    onClick = { onPlay(songs, index) },
                                    isPlaying = song.id == playingSongId,
                                    leadingText = "${index + 1}",
                                    onMore = { onSongMore(index, song) },
                                    modifier = Modifier.padding(horizontal = 16.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PlaylistSongSheet(
    song: Song,
    isFavorite: Boolean,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onDismiss: () -> Unit,
    onPlayNow: () -> Unit,
    onPlayNext: () -> Unit,
    onAddToQueue: () -> Unit,
    onToggleFavorite: () -> Unit,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
    onRemove: () -> Unit,
) {
    val colors = OmoTheme.colors
    GlassBottomSheet(onDismissRequest = onDismiss) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 8.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Artwork(
                url = song.artworkUrl,
                contentDescription = null,
                modifier = Modifier.size(52.dp),
                shape = OmoShapes.small,
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = song.title,
                    style = OmoTheme.typography.titleMedium,
                    color = colors.primaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = song.artist,
                    style = OmoTheme.typography.bodySmall,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        SheetActionRow(label = "Play now", onClick = onPlayNow, icon = Icons.Rounded.PlayArrow)
        SheetActionRow(label = "Play next", onClick = onPlayNext, icon = Icons.Rounded.PlaylistPlay)
        SheetActionRow(label = "Add to queue", onClick = onAddToQueue, icon = Icons.Rounded.QueueMusic)
        SheetActionRow(
            label = if (isFavorite) "Remove from favorites" else "Add to favorites",
            onClick = onToggleFavorite,
            icon = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            tint = if (isFavorite) colors.accent else null,
        )
        if (canMoveUp) {
            SheetActionRow(label = "Move up", onClick = onMoveUp, icon = Icons.Rounded.ArrowUpward)
        }
        if (canMoveDown) {
            SheetActionRow(label = "Move down", onClick = onMoveDown, icon = Icons.Rounded.ArrowDownward)
        }
        SheetActionRow(
            label = "Remove from playlist",
            onClick = onRemove,
            icon = Icons.Rounded.Delete,
            tint = colors.error,
        )
    }
}
