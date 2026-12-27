package com.omo.music.feature.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omo.music.core.common.toUserMessage
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.UserProfile
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.ProfileRepository
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

data class ProfileUiState(
    val isLoading: Boolean = true,
    val profile: UserProfile? = null,
    val playlists: List<Playlist> = emptyList(),
    val likedSongs: List<Song> = emptyList(),
    val error: String? = null,
)

class ProfileViewModel(
    profileRepository: ProfileRepository,
    libraryRepository: LibraryRepository,
) : ViewModel() {
    val state: StateFlow<ProfileUiState> = combine(
        profileRepository.observeProfile(),
        libraryRepository.observePlaylists(),
        libraryRepository.observeFavoriteSongs(),
    ) { profile, playlists, likedSongs ->
        ProfileUiState(
            isLoading = false,
            profile = profile,
            playlists = playlists,
            likedSongs = likedSongs,
        )
    }
        .catch { error ->
            emit(
                ProfileUiState(
                    isLoading = false,
                    error = error.toUserMessage(),
                )
            )
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000L),
            initialValue = ProfileUiState(),
        )
}
