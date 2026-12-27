package com.omo.music.feature.search

import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchHistoryEntry

data class SearchUiState(
    val query: String = "",
    val filter: SearchFilter = SearchFilter.SONGS,
    val results: List<CatalogItem> = emptyList(),
    val continuation: String? = null,
    val isSearching: Boolean = false,
    val isLoadingMore: Boolean = false,
    val error: String? = null,
    val suggestions: List<String> = emptyList(),
    val showSuggestions: Boolean = false,
    val history: List<SearchHistoryEntry> = emptyList(),
    val hasSearched: Boolean = false,
)
