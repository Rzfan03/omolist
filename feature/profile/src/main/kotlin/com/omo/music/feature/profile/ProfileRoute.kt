package com.omo.music.feature.profile

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.designsystem.components.ConfirmDialog
import com.omo.music.core.designsystem.components.SongActionsHost
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.ProfileRepository
import kotlinx.coroutines.launch

@Composable
fun ProfileRoute(
    profileRepository: ProfileRepository,
    libraryRepository: LibraryRepository,
    playback: PlaybackManager,
    onEditProfile: () -> Unit,
    onPlaylistClick: (Long) -> Unit,
    onOpenLibrary: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val viewModel: ProfileViewModel = viewModel(
        factory = viewModelFactory {
            initializer { ProfileViewModel(profileRepository, libraryRepository) }
        },
    )
    val state by viewModel.state.collectAsStateWithLifecycle()
    val playbackState by playback.state.collectAsStateWithLifecycle()
    var selectedSong by remember { mutableStateOf<Song?>(null) }
    var showSignOutDialog by remember { mutableStateOf(false) }
    var signingOut by remember { mutableStateOf(false) }

    ProfileScreen(
        state = state,
        onEditProfile = onEditProfile,
        onPlaylistClick = onPlaylistClick,
        onOpenLibrary = onOpenLibrary,
        onPlaySongs = { queue, index -> playback.playQueue(queue, index) },
        onSongMore = { selectedSong = it },
        onSignOutClick = { showSignOutDialog = true },
        modifier = modifier,
        playingSongId = playbackState.currentSong?.id,
    )

    if (showSignOutDialog) {
        ConfirmDialog(
            title = "Sign out and reset?",
            message = "This removes your local profile, playlists, liked songs, listening history, and saved images from this device. It cannot be undone.",
            confirmText = "Sign out",
            confirmLoading = signingOut,
            onDismiss = { if (!signingOut) showSignOutDialog = false },
            onConfirm = {
                if (signingOut) return@ConfirmDialog
                signingOut = true
                scope.launch {
                    profileRepository.resetProfile().fold(
                        onSuccess = {
                            signingOut = false
                            showSignOutDialog = false
                            playback.clearQueue()
                        },
                        onFailure = { error ->
                            signingOut = false
                            showSignOutDialog = false
                            Toast.makeText(context, error.toUserMessage(), Toast.LENGTH_SHORT).show()
                        },
                    )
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
