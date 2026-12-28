package com.omo.music.feature.playlist

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.designsystem.components.ConfirmDialog
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.components.TextInputDialog
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.PlaylistDetail
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch

@Composable
fun PlaylistDetailRoute(
    playlistId: Long,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var retryKey by remember { mutableStateOf(0) }
    val state by produceState<LoadState<PlaylistDetail?>>(
        initialValue = LoadState.Loading,
        key1 = playlistId,
        key2 = retryKey,
    ) {
        value = LoadState.Loading
        libraryRepository.observePlaylistDetail(playlistId)
            .catch { error -> value = LoadState.Error(error.toUserMessage()) }
            .collect { detail ->
                value = LoadState.Ready(detail)
            }
    }
    val favoriteIds by libraryRepository.observeFavoriteIds()
        .collectAsStateWithLifecycle(initialValue = emptySet())
    val playbackState by playback.state.collectAsStateWithLifecycle()

    var sheetSelection by remember { mutableStateOf<Pair<Int, Song>?>(null) }
    var showRenameDialog by remember { mutableStateOf(false) }
    var showDescriptionDialog by remember { mutableStateOf(false) }
    var showDeleteDialog by remember { mutableStateOf(false) }
    var deleteBusy by remember { mutableStateOf(false) }

    val toast: (String) -> Unit = { message ->
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
    }

    val artworkPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
    ) { uri ->
        if (uri != null) {
            scope.launch {
                libraryRepository.setPlaylistArtwork(playlistId, uri.toString()).fold(
                    onSuccess = { toast("Playlist artwork updated") },
                    onFailure = { toast(it.toUserMessage()) },
                )
            }
        }
    }

    val detail = (state as? LoadState.Ready)?.data
    val songs = detail?.songs.orEmpty()

    PlaylistDetailScreen(
        state = state,
        onBack = onBack,
        onPlay = { queue, index -> playback.playQueue(queue, index) },
        onShuffle = { queue ->
            if (queue.isNotEmpty()) playback.playQueue(queue.shuffled(), 0)
        },
        onRenameClick = { showRenameDialog = true },
        onDeleteClick = { showDeleteDialog = true },
        onToggleFavorite = {
            val playlist = detail?.playlist
            if (playlist != null) {
                scope.launch {
                    libraryRepository.setPlaylistFavorite(playlistId, !playlist.isFavorite).fold(
                        onSuccess = {
                            toast(
                                if (playlist.isFavorite) {
                                    "Removed playlist from favorites"
                                } else {
                                    "Added playlist to favorites"
                                }
                            )
                        },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
            }
        },
        onEditDescription = { showDescriptionDialog = true },
        onChangeArtwork = {
            artworkPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        },
        onRemoveArtwork = {
            scope.launch {
                libraryRepository.setPlaylistArtwork(playlistId, null).fold(
                    onSuccess = { toast("Playlist artwork removed") },
                    onFailure = { toast(it.toUserMessage()) },
                )
            }
        },
        onSongMore = { index, song -> sheetSelection = index to song },
        onMoveSong = { from, to ->
            val ids = songs.map { it.id }.toMutableList()
            if (from in ids.indices && to in ids.indices && from != to) {
                val moved = ids.removeAt(from)
                ids.add(to, moved)
                scope.launch {
                    libraryRepository.reorderPlaylist(playlistId, ids).onFailure {
                        toast(it.toUserMessage())
                    }
                }
            }
        },
        onRetry = { retryKey += 1 },
        modifier = modifier,
        playingSongId = playbackState.currentSong?.id,
    )

    val selection = sheetSelection
    if (selection != null) {
        val (index, song) = selection
        val isFavorite = song.id in favoriteIds
        PlaylistSongSheet(
            song = song,
            isFavorite = isFavorite,
            onDismiss = { sheetSelection = null },
            onPlayNow = {
                playback.playQueue(songs, index)
                sheetSelection = null
            },
            onPlayNext = {
                playback.playNext(song)
                toast("Playing next: ${song.title}")
                sheetSelection = null
            },
            onAddToQueue = {
                playback.addToQueue(song)
                toast("Added to queue")
                sheetSelection = null
            },
            onToggleFavorite = {
                val target = !isFavorite
                scope.launch {
                    libraryRepository.setFavorite(song, target).fold(
                        onSuccess = {
                            toast(if (target) "Added to liked songs" else "Removed from liked songs")
                        },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
                sheetSelection = null
            },
            onRemove = {
                scope.launch {
                    libraryRepository.removeSongFromPlaylist(playlistId, song.id).fold(
                        onSuccess = { toast("Removed from ${detail?.playlist?.name ?: "playlist"}") },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
                sheetSelection = null
            },
        )
    }

    if (showDescriptionDialog && detail != null) {
        TextInputDialog(
            title = "Playlist description",
            label = "Description",
            placeholder = "What is this playlist for?",
            initialValue = detail.playlist.description.orEmpty(),
            confirmText = "Save",
            onDismiss = { showDescriptionDialog = false },
            onConfirm = { description ->
                showDescriptionDialog = false
                scope.launch {
                    libraryRepository.setPlaylistDescription(playlistId, description).fold(
                        onSuccess = { toast("Playlist description saved") },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
            },
        )
    }

    if (showRenameDialog && detail != null) {
        TextInputDialog(
            title = "Rename playlist",
            label = "Playlist name",
            initialValue = detail.playlist.name,
            confirmText = "Save",
            onDismiss = { showRenameDialog = false },
            onConfirm = { newName ->
                showRenameDialog = false
                if (newName != detail.playlist.name) {
                    scope.launch {
                        libraryRepository.renamePlaylist(playlistId, newName).fold(
                            onSuccess = { toast("Playlist renamed") },
                            onFailure = { toast(it.toUserMessage()) },
                        )
                    }
                }
            },
        )
    }

    if (showDeleteDialog && detail != null) {
        ConfirmDialog(
            title = "Delete playlist?",
            message = "\"${detail.playlist.name}\" and its track list will be removed from this device. Your liked songs and downloaded metadata stay untouched.",
            confirmText = "Delete",
            confirmLoading = deleteBusy,
            onDismiss = { if (!deleteBusy) showDeleteDialog = false },
            onConfirm = {
                if (deleteBusy) return@ConfirmDialog
                deleteBusy = true
                scope.launch {
                    libraryRepository.deletePlaylist(playlistId).fold(
                        onSuccess = {
                            deleteBusy = false
                            showDeleteDialog = false
                            onBack()
                        },
                        onFailure = { error ->
                            deleteBusy = false
                            showDeleteDialog = false
                            toast(error.toUserMessage())
                        },
                    )
                }
            },
        )
    }
}
