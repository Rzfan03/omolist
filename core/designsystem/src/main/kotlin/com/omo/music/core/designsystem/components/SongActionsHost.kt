package com.omo.music.core.designsystem.components

import android.widget.Toast
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.common.trackCountLabel
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import kotlinx.coroutines.launch
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * Drop-in host for the song overflow menu. Screens only keep `selectedSong`; this composable wires
 * playback actions, favorites, the playlist picker and playlist creation against the repositories.
 */
@Composable
fun SongActionsHost(
    selectedSong: Song?,
    playback: PlaybackManager,
    libraryRepository: LibraryRepository,
    onDismiss: () -> Unit,
    onMessage: ((String) -> Unit)? = null,
    onRemoveFromPlaylist: (() -> Unit)? = null,
) {
    if (selectedSong == null) return
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val notify: (String) -> Unit = onMessage ?: { message ->
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
    }
    val favoriteIds by libraryRepository.observeFavoriteIds().collectAsStateWithLifecycle(initialValue = emptySet())
    val playlists by libraryRepository.observePlaylists().collectAsStateWithLifecycle(initialValue = emptyList())
    val isFavorite = selectedSong.id in favoriteIds
    var showPlaylistPicker by remember(selectedSong.id) { mutableStateOf(false) }

    if (!showPlaylistPicker) {
        SongActionsSheet(
            song = selectedSong,
            isFavorite = isFavorite,
            onDismiss = onDismiss,
            onPlayNow = {
                playback.play(selectedSong)
                onDismiss()
            },
            onPlayNext = {
                playback.playNext(selectedSong)
                notify("Playing next: ${selectedSong.title}")
                onDismiss()
            },
            onAddToQueue = {
                playback.addToQueue(selectedSong)
                notify("Added to queue")
                onDismiss()
            },
            onToggleFavorite = {
                val target = !isFavorite
                scope.launch {
                    libraryRepository.setFavorite(selectedSong, target).fold(
                        onSuccess = {
                            notify(if (target) "Added to liked songs" else "Removed from liked songs")
                        },
                        onFailure = { notify(it.toUserMessage()) },
                    )
                }
                onDismiss()
            },
            onAddToPlaylist = { showPlaylistPicker = true },
            onRemoveFromPlaylist = onRemoveFromPlaylist?.let { action ->
                {
                    action()
                    onDismiss()
                }
            },
        )
    } else {
        AddToPlaylistSheet(
            song = selectedSong,
            playlists = playlists,
            onDismiss = {
                showPlaylistPicker = false
                onDismiss()
            },
            onBack = { showPlaylistPicker = false },
            onSelectPlaylist = { playlist ->
                scope.launch {
                    libraryRepository.addSongToPlaylist(playlist.id, selectedSong).fold(
                        onSuccess = { notify("Added to ${playlist.name}") },
                        onFailure = { notify(it.toUserMessage()) },
                    )
                }
                onDismiss()
            },
            onCreatePlaylist = { name ->
                scope.launch {
                    libraryRepository.createPlaylist(name).fold(
                        onSuccess = { playlistId ->
                            libraryRepository.addSongToPlaylist(playlistId, selectedSong).fold(
                                onSuccess = { notify("Created \"$name\" and added the track") },
                                onFailure = { notify(it.toUserMessage()) },
                            )
                        },
                        onFailure = { notify(it.toUserMessage()) },
                    )
                }
                onDismiss()
            },
        )
    }
}

@Composable
fun SongActionsSheet(
    song: Song,
    isFavorite: Boolean,
    onDismiss: () -> Unit,
    onPlayNow: () -> Unit,
    onPlayNext: () -> Unit,
    onAddToQueue: () -> Unit,
    onToggleFavorite: () -> Unit,
    onAddToPlaylist: () -> Unit,
    onRemoveFromPlaylist: (() -> Unit)? = null,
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
        SheetActionRow(label = "Add to playlist", onClick = onAddToPlaylist, icon = Icons.Rounded.PlaylistAdd)
        if (onRemoveFromPlaylist != null) {
            SheetActionRow(
                label = "Remove from this playlist",
                onClick = onRemoveFromPlaylist,
                icon = Icons.Rounded.Delete,
                tint = colors.error,
            )
        }
    }
}

@Composable
fun AddToPlaylistSheet(
    song: Song,
    playlists: List<Playlist>,
    onDismiss: () -> Unit,
    onSelectPlaylist: (Playlist) -> Unit,
    onCreatePlaylist: (String) -> Unit,
    onBack: (() -> Unit)? = null,
) {
    val colors = OmoTheme.colors
    var creating by rememberSaveable { mutableStateOf(false) }
    var name by rememberSaveable { mutableStateOf("") }
    GlassBottomSheet(onDismissRequest = onDismiss) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = OmoSpacing.xs, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (onBack != null) {
                GlassIconButton(
                    icon = Icons.Rounded.ArrowBack,
                    contentDescription = "Back to song actions",
                    onClick = onBack,
                    container = false,
                )
                Spacer(Modifier.width(OmoSpacing.xs))
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Add to playlist",
                    style = OmoTheme.typography.titleLarge,
                    color = colors.primaryText,
                )
                Text(
                    text = song.title,
                    style = OmoTheme.typography.bodySmall,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (playlists.isNotEmpty()) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 280.dp)
                    .verticalScroll(rememberScrollState()),
            ) {
                playlists.forEach { playlist ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp)
                            .clip(OmoShapes.medium)
                            .clickable(role = Role.Button) { onSelectPlaylist(playlist) }
                            .padding(horizontal = OmoSpacing.xs, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Artwork(
                            url = playlist.artworkUri,
                            contentDescription = null,
                            modifier = Modifier.size(44.dp),
                            shape = OmoShapes.small,
                            fallbackIcon = Icons.Rounded.QueueMusic,
                        )
                        Spacer(Modifier.width(OmoSpacing.md))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = playlist.name,
                                style = OmoTheme.typography.titleSmall,
                                color = colors.primaryText,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = trackCountLabel(playlist.trackCount),
                                style = OmoTheme.typography.bodySmall,
                                color = colors.secondaryText,
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
        } else if (!creating) {
            Text(
                text = "No playlists yet. Create one to start collecting tracks.",
                style = OmoTheme.typography.bodyMedium,
                color = colors.secondaryText,
                modifier = Modifier.padding(vertical = OmoSpacing.sm),
            )
        }
        if (creating) {
            GlassTextField(
                value = name,
                onValueChange = { name = it.take(60) },
                label = "Playlist name",
                placeholder = "e.g. Late night",
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(OmoSpacing.md))
            Row(modifier = Modifier.fillMaxWidth()) {
                GlassButton(
                    text = "Cancel",
                    onClick = {
                        creating = false
                        name = ""
                    },
                    style = GlassButtonStyle.Secondary,
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(10.dp))
                GlassButton(
                    text = "Create",
                    onClick = { onCreatePlaylist(name.trim()) },
                    enabled = name.trim().isNotEmpty(),
                    modifier = Modifier.weight(1f),
                )
            }
        } else {
            GlassButton(
                text = "New playlist",
                onClick = { creating = true },
                icon = Icons.Rounded.Add,
                style = GlassButtonStyle.Secondary,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
