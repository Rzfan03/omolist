package com.omo.music.feature.home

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.components.CatalogCard
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassCard
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.PlaylistCard
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.HomeSection
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * Home is a vertical feed of horizontal shelves. Every shelf is derived from real data:
 * recently played tracks and local playlists come from Room, the rest from the current home feed.
 * The greeting and the refresh action are the focal point; artwork supplies the colour.
 */
@Composable
fun HomeScreen(
    state: HomeUiState,
    greeting: String,
    onRefresh: () -> Unit,
    onPlaySong: (queue: List<Song>, startIndex: Int) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onRemotePlaylistClick: (RemotePlaylist) -> Unit,
    onPlaylistClick: (Long) -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val colors = OmoTheme.colors
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xl),
    ) {
        item(key = "greeting") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = OmoSpacing.xl, end = OmoSpacing.md, top = OmoSpacing.xs),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = greeting,
                        style = OmoTheme.typography.headlineMedium,
                        color = colors.primaryText,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "Ready for your next listen?",
                        style = OmoTheme.typography.bodyMedium,
                        color = colors.secondaryText,
                    )
                }
                GlassIconButton(
                    icon = Icons.Rounded.Refresh,
                    contentDescription = "Refresh home",
                    onClick = onRefresh,
                    enabled = !state.isRefreshing,
                    container = true,
                )
            }
        }

        if (state.error != null) {
            item(key = "error") {
                HomeErrorCard(message = state.error, onRetry = onRefresh)
            }
        }

        if (state.isLoading && state.feed == null && state.error == null) {
            item(key = "loading") {
                Box(modifier = Modifier.fillMaxWidth().padding(top = 40.dp)) {
                    OmoLoadingState(message = "Loading your music...")
                }
            }
        }

        if (state.recentlyPlayed.isNotEmpty()) {
            item(key = "recently_played") {
                Shelf(
                    title = "Recently played",
                    subtitle = "Pick up where you left off",
                ) {
                    itemsIndexed(
                        items = state.recentlyPlayed,
                        key = { index, song -> "recent:${song.id}:$index" },
                    ) { index, song ->
                        CatalogCard(
                            item = CatalogItem.SongItem(song),
                            onClick = { onPlaySong(state.recentlyPlayed, index) },
                        )
                    }
                }
            }
        }

        if (state.playlists.isNotEmpty()) {
            item(key = "your_playlists") {
                Shelf(
                    title = "Your playlists",
                    subtitle = "Quick access to your collections",
                ) {
                    itemsIndexed(
                        items = state.playlists,
                        key = { index, playlist -> "playlist:${playlist.id}:$index" },
                    ) { _, playlist ->
                        PlaylistCard(
                            playlist = playlist,
                            onClick = { onPlaylistClick(playlist.id) },
                        )
                    }
                }
            }
        }

        val sections = state.feed?.sections.orEmpty()
        if (!state.isLoading && state.error == null && sections.isEmpty() &&
            state.recentlyPlayed.isEmpty() && state.playlists.isEmpty()
        ) {
            item(key = "empty") {
                OmoEmptyState(
                    icon = Icons.Rounded.CloudOff,
                    title = "Nothing here yet",
                    message = "Start searching for songs and artists. Your recommendations and recent plays will show up here.",
                    modifier = Modifier.padding(top = OmoSpacing.xxl),
                )
            }
        }

        itemsIndexed(
            items = sections,
            key = { index, section -> "section:$index:${section.title}" },
        ) { _, section ->
            val songQueue = section.items
                .filterIsInstance<CatalogItem.SongItem>()
                .map { it.song }
            Shelf(
                title = section.title.ifBlank { "Recommended" },
                subtitle = section.subtitle,
            ) {
                itemsIndexed(
                    items = section.items,
                    key = { index, item -> "${item.stableKey}:$index" },
                ) { _, item ->
                    CatalogCard(
                        item = item,
                        onClick = {
                            when (item) {
                                is CatalogItem.SongItem -> {
                                    val startIndex = songQueue.indexOfFirst { it.id == item.song.id }
                                        .coerceAtLeast(0)
                                    onPlaySong(songQueue, startIndex)
                                }
                                is CatalogItem.AlbumItem -> onAlbumClick(item.album)
                                is CatalogItem.ArtistItem -> onArtistClick(item.artist)
                                is CatalogItem.PlaylistItem -> onRemotePlaylistClick(item.playlist)
                            }
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun HomeErrorCard(
    message: String,
    onRetry: () -> Unit,
) {
    val colors = OmoTheme.colors
    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = OmoSpacing.xl),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = Icons.Rounded.CloudOff,
                contentDescription = null,
                tint = colors.secondaryText,
                modifier = Modifier.size(22.dp),
            )
            Spacer(Modifier.width(OmoSpacing.md))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Recommendations unavailable",
                    style = OmoTheme.typography.titleSmall,
                    color = colors.primaryText,
                )
                Text(
                    text = message,
                    style = OmoTheme.typography.bodySmall,
                    color = colors.secondaryText,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Spacer(Modifier.height(OmoSpacing.md))
        GlassButton(
            text = "Try again",
            onClick = onRetry,
            style = GlassButtonStyle.Secondary,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun Shelf(
    title: String,
    subtitle: String?,
    content: androidx.compose.foundation.lazy.LazyListScope.() -> Unit,
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        OmoSectionHeader(
            title = title,
            subtitle = subtitle,
            modifier = Modifier.padding(horizontal = OmoSpacing.xl),
        )
        Spacer(Modifier.height(10.dp))
        LazyRow(
            contentPadding = PaddingValues(horizontal = OmoSpacing.xl),
            horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
            content = content,
        )
    }
}
