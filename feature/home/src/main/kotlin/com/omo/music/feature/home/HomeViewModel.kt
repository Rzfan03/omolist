package com.omo.music.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omo.music.core.common.toUserMessage
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class HomeViewModel(
    private val musicRepository: MusicRepository,
    libraryRepository: LibraryRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(HomeUiState())
    val state: StateFlow<HomeUiState> = _state.asStateFlow()
    private var loadJob: Job? = null

    init {
        viewModelScope.launch {
            libraryRepository.observeRecentlyPlayed(limit = 12).collect { songs ->
                _state.update { it.copy(recentlyPlayed = songs) }
            }
        }
        viewModelScope.launch {
            libraryRepository.observePlaylists().collect { lists ->
                _state.update { it.copy(playlists = lists) }
            }
        }
        load(force = false)
    }

    private fun load(force: Boolean) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _state.update {
                it.copy(
                    isLoading = it.feed == null && !it.isRefreshing,
                    isRefreshing = force && it.feed != null,
                    error = null,
                )
            }
            musicRepository.getHomeFeed(forceRefresh = force).fold(
                onSuccess = { feed ->
                    _state.update {
                        it.copy(feed = feed, isLoading = false, isRefreshing = false, error = null)
                    }
                },
                onFailure = { error ->
                    _state.update {
                        it.copy(
                            isLoading = false,
                            isRefreshing = false,
                            error = error.toUserMessage(),
                        )
                    }
                },
            )
        }
    }

    fun refresh() = load(force = true)

    fun retry() = load(force = false)
}
