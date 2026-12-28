package com.omo.music.feature.playlist

import androidx.compose.foundation.gestures.detectDragGestures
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
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.DragHandle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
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
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun PlaylistDetailScreen(
    state: LoadState<PlaylistDetail?>,
    onBack: () -> Unit,
    onPlay: (List<Song>, Int) -> Unit,
    onShuffle: (List<Song>) -> Unit,
    onRenameClick: () -> Unit,
    onDeleteClick: () -> Unit,
    onToggleFavorite: () -> Unit = {},
    onEditDescription: () -> Unit = {},
    onChangeArtwork: () -> Unit,
    onRemoveArtwork: () -> Unit,
    onSongMore: (Int, Song) -> Unit,
    onMoveSong: (Int, Int) -> Unit = { _, _ -> },
    onRetry: (() -> Unit)? = null,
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
                        icon = if (detail.playlist.isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                        contentDescription = if (detail.playlist.isFavorite) {
                            "Remove playlist from favorites"
                        } else {
                            "Add playlist to favorites"
                        },
                        onClick = onToggleFavorite,
                        selected = detail.playlist.isFavorite,
                        container = false,
                    )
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
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            is LoadState.Error -> OmoErrorState(
                title = "Could not load this playlist",
                message = state.message,
                onRetry = onRetry,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            is LoadState.Ready -> {
                if (detail == null) {
                    OmoEmptyState(
                        icon = Icons.Rounded.QueueMusic,
                        title = "Playlist not found",
                        message = "This playlist may have been deleted. Go back to see your remaining playlists.",
                        modifier = Modifier.padding(top = OmoSpacing.xxxl),
                    )
                } else {
                    val playlist = detail.playlist
                    val songs = detail.songs
                    val trackKeys = remember(songs) {
                        val counts = mutableMapOf<String, Int>()
                        songs.map { item ->
                            val occurrence = counts.getOrDefault(item.id, 0)
                            counts[item.id] = occurrence + 1
                            "playlist_song:${item.id}#$occurrence"
                        }
                    }
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(bottom = OmoSpacing.xxl),
                        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
                    ) {
                        item(key = "header") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = OmoSpacing.sm, bottom = OmoSpacing.xs),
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
                                    modifier = Modifier.padding(horizontal = OmoSpacing.xxl),
                                )
                                val description = playlist.description
                                if (description != null) {
                                    Spacer(Modifier.height(OmoSpacing.xs))
                                    Text(
                                        text = description,
                                        style = OmoTheme.typography.bodySmall,
                                        color = colors.secondaryText,
                                        textAlign = TextAlign.Center,
                                        modifier = Modifier.padding(horizontal = OmoSpacing.xxl),
                                    )
                                }
                                Spacer(Modifier.height(OmoSpacing.xs))
                                Text(
                                    text = trackCountLabel(songs.size),
                                    style = OmoTheme.typography.bodyMedium,
                                    color = colors.secondaryText,
                                )
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = OmoSpacing.xl, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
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
                                    modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.xs),
                                    horizontalArrangement = Arrangement.spacedBy(OmoSpacing.sm),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    GlassButton(
                                        text = if (playlist.artworkUri == null) "Add artwork" else "Change artwork",
                                        onClick = onChangeArtwork,
                                        style = GlassButtonStyle.Secondary,
                                    )
                                    GlassButton(
                                        text = if (playlist.description == null) "Add description" else "Edit description",
                                        onClick = onEditDescription,
                                        style = GlassButtonStyle.Secondary,
                                    )
                                    if (playlist.artworkUri != null) {
                                        GlassButton(
                                            text = "Remove artwork",
                                            onClick = onRemoveArtwork,
                                            style = GlassButtonStyle.Secondary,
                                        )
                                    }
                                }
                            }
                        }
                        item(key = "tracks_header") {
                            OmoSectionHeader(
                                title = "Tracks",
                                subtitle = if (songs.isEmpty()) null else "Drag the handle to reorder songs",
                                modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.xs),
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
                                key = { index, _ -> trackKeys.getOrElse(index) { "playlist_song:$index" } },
                            ) { index, song ->
                                PlaylistTrackRow(
                                    song = song,
                                    index = index,
                                    songKey = trackKeys.getOrElse(index) { "playlist_song:${song.id}#$index" },
                                    allKeys = trackKeys,
                                    isPlaying = song.id == playingSongId,
                                    onPlay = { onPlay(songs, index) },
                                    onMore = { onSongMore(index, song) },
                                    onMoveSong = onMoveSong,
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
private fun PlaylistTrackRow(
    song: Song,
    index: Int,
    songKey: String,
    allKeys: List<String>,
    isPlaying: Boolean,
    onPlay: () -> Unit,
    onMore: () -> Unit,
    onMoveSong: (Int, Int) -> Unit,
) {
    val colors = OmoTheme.colors
    val density = LocalDensity.current
    val rowHeight = 60.dp
    val rowHeightPx = with(density) { rowHeight.toPx() }
    val latestKeys = rememberUpdatedState(allKeys)
    val latestMove = rememberUpdatedState(onMoveSong)
    var dragging by remember(songKey) { mutableStateOf(false) }
    var dragOffset by remember(songKey) { mutableStateOf(0f) }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(rowHeight)
            .zIndex(if (dragging) 1f else 0f)
            .graphicsLayer {
                translationY = if (dragging) dragOffset else 0f
            }
            .padding(horizontal = OmoSpacing.lg),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SongRow(
            song = song,
            onClick = onPlay,
            isPlaying = isPlaying,
            leadingText = "${index + 1}",
            onMore = onMore,
            modifier = Modifier.weight(1f),
        )
        Box(
            modifier = Modifier
                .size(44.dp)
                .pointerInput(songKey) {
                    var dragIndex = -1
                    detectDragGestures(
                        onDragStart = {
                            dragIndex = latestKeys.value.indexOf(songKey)
                            dragging = true
                            dragOffset = 0f
                        },
                        onDragEnd = {
                            dragIndex = -1
                            dragging = false
                            dragOffset = 0f
                        },
                        onDragCancel = {
                            dragIndex = -1
                            dragging = false
                            dragOffset = 0f
                        },
                        onDrag = { change, dragAmount ->
                            change.consume()
                            dragOffset += dragAmount.y
                            val keys = latestKeys.value
                            val from = if (dragIndex in keys.indices) dragIndex else keys.indexOf(songKey)
                            if (from >= 0) {
                                if (dragOffset > rowHeightPx * 0.5f && from < keys.lastIndex) {
                                    latestMove.value(from, from + 1)
                                    dragIndex = from + 1
                                    dragOffset -= rowHeightPx
                                } else if (dragOffset < -rowHeightPx * 0.5f && from > 0) {
                                    latestMove.value(from, from - 1)
                                    dragIndex = from - 1
                                    dragOffset += rowHeightPx
                                }
                            }
                        },
                    )
                },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.DragHandle,
                contentDescription = "Drag ${song.title} to reorder the playlist",
                tint = if (dragging) colors.accent else colors.secondaryText,
                modifier = Modifier.size(22.dp),
            )
        }
    }
}

@Composable
fun PlaylistSongSheet(
    song: Song,
    isFavorite: Boolean,
    onDismiss: () -> Unit,
    onPlayNow: () -> Unit,
    onPlayNext: () -> Unit,
    onAddToQueue: () -> Unit,
    onToggleFavorite: () -> Unit,
    onRemove: () -> Unit,
) {
    val colors = OmoTheme.colors
    GlassBottomSheet(onDismissRequest = onDismiss) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = OmoSpacing.sm, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Artwork(
                url = song.artworkUrl,
                contentDescription = null,
                modifier = Modifier.size(52.dp),
                shape = OmoShapes.small,
            )
            Spacer(Modifier.width(OmoSpacing.md))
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
        SheetActionRow(
            label = "Remove from playlist",
            onClick = onRemove,
            icon = Icons.Rounded.Delete,
            tint = colors.error,
        )
    }
}
