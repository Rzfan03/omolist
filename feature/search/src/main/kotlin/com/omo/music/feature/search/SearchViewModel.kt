package com.omo.music.feature.search

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omo.music.core.common.toUserMessage
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Drives search: suggestions are debounced briefly, full searches a little longer. Explicit
 * submissions (keyboard action, suggestion tap, history tap) skip the debounce and are recorded
 * in the local search history.
 */
class SearchViewModel(
    private val musicRepository: MusicRepository,
    private val libraryRepository: LibraryRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(SearchUiState())
    val state: StateFlow<SearchUiState> = _state.asStateFlow()

    private var suggestionJob: Job? = null
    private var searchJob: Job? = null
    private var loadMoreJob: Job? = null

    init {
        viewModelScope.launch {
            libraryRepository.observeSearchHistory(limit = 20).collect { history ->
                _state.update { it.copy(history = history) }
            }
        }
    }

    fun onQueryChange(rawQuery: String) {
        val query = rawQuery.take(100)
        suggestionJob?.cancel()
        loadMoreJob?.cancel()
        if (query.isBlank()) {
            searchJob?.cancel()
            _state.update {
                it.copy(
                    query = query,
                    suggestions = emptyList(),
                    showSuggestions = false,
                    results = emptyList(),
                    continuation = null,
                    isSearching = false,
                    isLoadingMore = false,
                    hasSearched = false,
                    error = null,
                )
            }
            return
        }
        _state.update { it.copy(query = query, showSuggestions = true, error = null, isLoadingMore = false) }

        suggestionJob = viewModelScope.launch {
            delay(SUGGESTION_DEBOUNCE_MS)
            musicRepository.getSuggestions(query).onSuccess { suggestions ->
                if (_state.value.query == query) {
                    _state.update { it.copy(suggestions = suggestions) }
                }
            }
        }

        searchJob?.cancel()
        val filter = _state.value.filter
        searchJob = viewModelScope.launch {
            delay(SEARCH_DEBOUNCE_MS)
            executeSearch(query.trim(), filter, recordHistory = false)
        }
    }

    fun onSubmit() {
        val query = _state.value.query.trim()
        if (query.isEmpty()) return
        suggestionJob?.cancel()
        loadMoreJob?.cancel()
        _state.update { it.copy(showSuggestions = false) }
        val filter = _state.value.filter
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            executeSearch(query, filter, recordHistory = true)
        }
    }

    fun onSuggestionClick(suggestion: String) {
        val query = suggestion.trim()
        if (query.isEmpty()) return
        suggestionJob?.cancel()
        loadMoreJob?.cancel()
        _state.update { it.copy(query = query, showSuggestions = false) }
        val filter = _state.value.filter
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            executeSearch(query, filter, recordHistory = true)
        }
    }

    fun onHistoryClick(query: String) = onSuggestionClick(query)

    fun onFilterChange(filter: SearchFilter) {
        if (filter == _state.value.filter) return
        _state.update { it.copy(filter = filter) }
        val query = _state.value.query.trim()
        if (query.isNotEmpty()) {
            suggestionJob?.cancel()
            loadMoreJob?.cancel()
            searchJob?.cancel()
            _state.update { it.copy(showSuggestions = false) }
            searchJob = viewModelScope.launch {
                executeSearch(query, filter, recordHistory = false)
            }
        }
    }

    fun onClearQuery() {
        suggestionJob?.cancel()
        searchJob?.cancel()
        loadMoreJob?.cancel()
        _state.update {
            it.copy(
                query = "",
                suggestions = emptyList(),
                showSuggestions = false,
                results = emptyList(),
                continuation = null,
                isSearching = false,
                isLoadingMore = false,
                hasSearched = false,
                error = null,
            )
        }
    }

    fun onLoadMore() {
        val current = _state.value
        val continuation = current.continuation ?: return
        if (current.isLoadingMore || current.isSearching) return
        val query = current.query.trim()
        val filter = current.filter
        loadMoreJob?.cancel()
        loadMoreJob = viewModelScope.launch {
            _state.update { it.copy(isLoadingMore = true, error = null) }
            musicRepository.searchContinuation(continuation).fold(
                onSuccess = { more ->
                    _state.update { latest ->
                        if (latest.continuation != continuation || latest.query.trim() != query || latest.filter != filter) {
                            latest
                        } else {
                            val seen = latest.results.map { item -> item.stableKey }.toSet()
                            latest.copy(
                                results = latest.results + more.items.filter { item -> item.stableKey !in seen },
                                continuation = more.continuation,
                                isLoadingMore = false,
                            )
                        }
                    }
                },
                onFailure = { error ->
                    _state.update { latest ->
                        if (latest.continuation != continuation) latest
                        else latest.copy(isLoadingMore = false, error = error.toUserMessage())
                    }
                },
            )
        }
    }

    fun onRetry() {
        val current = _state.value
        if (current.isLoadingMore) return
        if (current.results.isNotEmpty() && current.continuation != null) {
            onLoadMore()
            return
        }
        val query = current.query.trim()
        if (query.isEmpty()) return
        val filter = current.filter
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            executeSearch(query, filter, recordHistory = false)
        }
    }

    fun onRemoveHistory(id: Long) {
        viewModelScope.launch { libraryRepository.removeSearchQuery(id) }
    }

    fun onClearHistory() {
        viewModelScope.launch { libraryRepository.clearSearchHistory() }
    }

    private suspend fun executeSearch(query: String, filter: SearchFilter, recordHistory: Boolean) {
        if (query.isEmpty()) return
        if (recordHistory) {
            libraryRepository.addSearchQuery(query)
        }
        _state.update { current ->
            if (current.query.trim() != query || current.filter != filter) {
                current
            } else {
                current.copy(
                    isSearching = true,
                    error = null,
                    results = emptyList(),
                    continuation = null,
                    isLoadingMore = false,
                    hasSearched = true,
                )
            }
        }
        musicRepository.search(query, filter).fold(
            onSuccess = { searchResults ->
                _state.update { current ->
                    if (current.query.trim() != query || current.filter != filter) {
                        current
                    } else {
                        current.copy(
                            results = searchResults.items,
                            continuation = searchResults.continuation,
                            isSearching = false,
                            showSuggestions = false,
                            error = null,
                            hasSearched = true,
                        )
                    }
                }
            },
            onFailure = { error ->
                _state.update { current ->
                    if (current.query.trim() != query || current.filter != filter) {
                        current
                    } else {
                        current.copy(
                            results = emptyList(),
                            continuation = null,
                            isSearching = false,
                            showSuggestions = false,
                            error = error.toUserMessage(),
                            hasSearched = true,
                        )
                    }
                }
            },
        )
    }

    private companion object {
        const val SUGGESTION_DEBOUNCE_MS = 250L
        const val SEARCH_DEBOUNCE_MS = 500L
    }
}
