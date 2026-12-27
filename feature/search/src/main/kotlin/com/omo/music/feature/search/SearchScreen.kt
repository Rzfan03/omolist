package com.omo.music.feature.search

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SearchOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.components.CatalogListRow
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.GlassSearchBar
import com.omo.music.core.designsystem.components.GlassTabBar
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.Song
import kotlinx.coroutines.flow.distinctUntilChanged
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun SearchScreen(
    state: SearchUiState,
    onQueryChange: (String) -> Unit,
    onSubmit: () -> Unit,
    onSuggestionClick: (String) -> Unit,
    onFilterChange: (SearchFilter) -> Unit,
    onClearQuery: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    onHistoryClick: (String) -> Unit,
    onRemoveHistory: (Long) -> Unit,
    onClearHistory: () -> Unit,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    onSongMore: (Song) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val colors = OmoTheme.colors
    val filters = SearchFilter.entries
    Column(modifier = modifier.fillMaxSize()) {
        GlassSearchBar(
            value = state.query,
            onValueChange = onQueryChange,
            placeholder = "Songs, albums, artists, playlists",
            onSearch = onSubmit,
            onClear = onClearQuery,
            modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
        )
        Spacer(Modifier.height(6.dp))
        GlassTabBar(
            tabs = filters.map { it.label },
            selectedIndex = filters.indexOf(state.filter),
            onSelect = { index -> onFilterChange(filters[index]) },
        )
        Spacer(Modifier.height(10.dp))
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when {
                state.query.isBlank() -> SearchIdleContent(
                    history = state.history,
                    onHistoryClick = onHistoryClick,
                    onRemoveHistory = onRemoveHistory,
                    onClearHistory = onClearHistory,
                )

                state.showSuggestions && state.suggestions.isNotEmpty() -> SuggestionsList(
                    suggestions = state.suggestions,
                    onSuggestionClick = onSuggestionClick,
                )

                state.isSearching -> OmoLoadingState(
                    message = "Searching for \"${state.query.trim()}\"...",
                    modifier = Modifier.padding(top = OmoSpacing.huge),
                )

                state.error != null && state.results.isEmpty() -> OmoErrorState(
                    title = "Search failed",
                    message = state.error,
                    onRetry = onRetry,
                    modifier = Modifier.padding(top = OmoSpacing.xxl),
                )

                state.hasSearched && state.results.isEmpty() -> OmoEmptyState(
                    icon = Icons.Rounded.SearchOff,
                    title = "No results found",
                    message = "Nothing matched \"${state.query.trim()}\" in ${state.filter.label.lowercase()}. Try a different spelling or another filter.",
                    modifier = Modifier.padding(top = OmoSpacing.xxxl),
                )

                else -> SearchResultsList(
                    results = state.results,
                    query = state.query.trim(),
                    continuation = state.continuation,
                    isLoadingMore = state.isLoadingMore,
                    error = state.error,
                    onLoadMore = onLoadMore,
                    onRetry = onRetry,
                    onPlaySongs = onPlaySongs,
                    onAlbumClick = onAlbumClick,
                    onArtistClick = onArtistClick,
                    onRemotePlaylistClick = onRemotePlaylistClick,
                    onSongMore = onSongMore,
                    playingSongId = playingSongId,
                )
            }
        }
    }
}

@Composable
private fun SearchIdleContent(
    history: List<com.omo.music.domain.model.SearchHistoryEntry>,
    onHistoryClick: (String) -> Unit,
    onRemoveHistory: (Long) -> Unit,
    onClearHistory: () -> Unit,
) {
    val colors = OmoTheme.colors
    if (history.isEmpty()) {
        OmoEmptyState(
            icon = Icons.Rounded.Search,
            title = "Find something to play",
            message = "Search YouTube Music for songs, albums, artists and playlists. Your recent searches will appear here.",
            modifier = Modifier.padding(top = OmoSpacing.xxxl),
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxl),
    ) {
        item(key = "history_header") {
            OmoSectionHeader(
                title = "Recent searches",
                actionLabel = "Clear all",
                onAction = onClearHistory,
            )
        }
        itemsIndexed(
            items = history,
            key = { _, entry -> "history:${entry.id}" },
        ) { _, entry ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp)
                    .clip(OmoShapes.medium)
                    .clickable(role = Role.Button) { onHistoryClick(entry.query) }
                    .padding(start = OmoSpacing.xs),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Rounded.History,
                    contentDescription = null,
                    tint = colors.mutedText,
                    modifier = Modifier.size(20.dp),
                )
                Spacer(Modifier.width(OmoSpacing.md))
                Text(
                    text = entry.query,
                    style = OmoTheme.typography.bodyLarge,
                    color = colors.primaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                GlassIconButton(
                    icon = Icons.Rounded.Close,
                    contentDescription = "Remove ${entry.query} from recent searches",
                    onClick = { onRemoveHistory(entry.id) },
                    container = false,
                )
            }
        }
    }
}

@Composable
private fun SuggestionsList(
    suggestions: List<String>,
    onSuggestionClick: (String) -> Unit,
) {
    val colors = OmoTheme.colors
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = OmoSpacing.xl, vertical = OmoSpacing.xs),
    ) {
        itemsIndexed(
            items = suggestions,
            key = { index, suggestion -> "suggestion:$index:$suggestion" },
        ) { _, suggestion ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp)
                    .clip(OmoShapes.medium)
                    .clickable(role = Role.Button) { onSuggestionClick(suggestion) }
                    .padding(horizontal = OmoSpacing.xs),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Search,
                    contentDescription = null,
                    tint = colors.mutedText,
                    modifier = Modifier.size(20.dp),
                )
                Spacer(Modifier.width(OmoSpacing.md))
                Text(
                    text = suggestion,
                    style = OmoTheme.typography.bodyLarge,
                    color = colors.primaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun SearchResultsList(
    results: List<CatalogItem>,
    query: String,
    continuation: String?,
    isLoadingMore: Boolean,
    error: String?,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    onSongMore: (Song) -> Unit,
    playingSongId: String?,
) {
    val colors = OmoTheme.colors
    val listState = rememberLazyListState()
    val songResults = results.mapNotNull { (it as? CatalogItem.SongItem)?.song }

    LaunchedEffect(listState, results.size, continuation) {
        if (continuation == null) return@LaunchedEffect
        snapshotFlow {
            val lastVisible = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            lastVisible >= results.size - 3
        }
            .distinctUntilChanged()
            .collect { nearEnd ->
                if (nearEnd) onLoadMore()
            }
    }

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
    ) {
        item(key = "result_count") {
            Text(
                text = "Results for \"$query\"",
                style = OmoTheme.typography.caption,
                color = colors.mutedText,
                modifier = Modifier.padding(bottom = OmoSpacing.xs),
            )
        }
        itemsIndexed(
            items = results,
            key = { index, item -> "${item.stableKey}:$index" },
        ) { _, item ->
            when (item) {
                is CatalogItem.SongItem -> {
                    val songIndex = songResults.indexOfFirst { it.id == item.song.id }.coerceAtLeast(0)
                    SongRow(
                        song = item.song,
                        onClick = { onPlaySongs(songResults, songIndex) },
                        isPlaying = item.song.id == playingSongId,
                        onMore = { onSongMore(item.song) },
                    )
                }
                is CatalogItem.AlbumItem -> CatalogListRow(
                    item = item,
                    onClick = { onAlbumClick(item.album) },
                )
                is CatalogItem.ArtistItem -> CatalogListRow(
                    item = item,
                    onClick = { onArtistClick(item.artist) },
                )
                is CatalogItem.PlaylistItem -> CatalogListRow(
                    item = item,
                    onClick = { onRemotePlaylistClick(item.playlist) },
                )
            }
        }
        if (error != null && results.isNotEmpty()) {
            item(key = "pagination_error") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = OmoSpacing.md),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = error,
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassButton(
                        text = "Try again",
                        onClick = onRetry,
                        style = GlassButtonStyle.Secondary,
                    )
                }
            }
        } else if (continuation != null) {
            item(key = "load_more") {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = OmoSpacing.md),
                    contentAlignment = Alignment.Center,
                ) {
                    if (isLoadingMore) {
                        OmoLoadingState(message = "Loading more...", modifier = Modifier.padding(OmoSpacing.sm))
                    } else {
                        GlassButton(
                            text = "Load more",
                            onClick = onLoadMore,
                            style = GlassButtonStyle.Secondary,
                        )
                    }
                }
            }
        }
    }
}
