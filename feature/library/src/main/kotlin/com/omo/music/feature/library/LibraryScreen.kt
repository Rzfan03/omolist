package com.omo.music.feature.library

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.common.trackCountLabel
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.CatalogListRow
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
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun LibraryScreen(
    state: LibraryUiState,
    nowMs: Long,
    onTabSelect: (LibraryTab) -> Unit,
    onQueryChange: (String) -> Unit,
    onClearQuery: () -> Unit,
    onSortChange: (LibrarySort) -> Unit,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onPlaylistClick: (Long) -> Unit,
    onAlbumClick: (Album) -> Unit,
    onArtistClick: (Artist) -> Unit,
    onSongMore: (Song) -> Unit,
    onCreatePlaylistClick: () -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val tabs = LibraryTab.entries
    Column(modifier = modifier.fillMaxSize()) {
        GlassSearchBar(
            value = state.query,
            onValueChange = onQueryChange,
            placeholder = "Search your library",
            onClear = onClearQuery,
            modifier = Modifier.padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
        )
        Spacer(Modifier.height(6.dp))
        GlassTabBar(
            tabs = tabs.map { it.label },
            selectedIndex = tabs.indexOf(state.selectedTab),
            onSelect = { index -> onTabSelect(tabs[index]) },
        )
        val sortOptions = state.sortOptions
        if (sortOptions.size > 1) {
            Spacer(Modifier.height(10.dp))
            LibrarySortBar(
                options = sortOptions,
                selected = state.sort,
                onSelect = onSortChange,
            )
        }
        Spacer(Modifier.height(OmoSpacing.sm))
        val error = state.error
        when {
            error != null -> OmoErrorState(
                title = "Could not load your library",
                message = error,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            state.isLoading -> OmoLoadingState(
                message = "Loading your library...",
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            state.selectedTab == LibraryTab.LIKED -> LikedTab(
                songs = state.songs,
                isFiltering = state.isFiltering,
                onPlaySongs = onPlaySongs,
                onSongMore = onSongMore,
                playingSongId = playingSongId,
            )
            state.selectedTab == LibraryTab.PLAYLISTS -> PlaylistsTab(
                playlists = state.playlists,
                isFiltering = state.isFiltering,
                onPlaylistClick = onPlaylistClick,
                onCreatePlaylistClick = onCreatePlaylistClick,
            )
            state.selectedTab == LibraryTab.ALBUMS -> AlbumsTab(
                albums = state.albums,
                isFiltering = state.isFiltering,
                onAlbumClick = onAlbumClick,
            )
            state.selectedTab == LibraryTab.ARTISTS -> ArtistsTab(
                artists = state.artists,
                isFiltering = state.isFiltering,
                onArtistClick = onArtistClick,
            )
            else -> HistoryTab(
                history = state.history,
                allHistorySongs = state.historySongs,
                isFiltering = state.isFiltering,
                nowMs = nowMs,
                onPlaySongs = onPlaySongs,
                onSongMore = onSongMore,
                playingSongId = playingSongId,
            )
        }
    }
}

@Composable
private fun LibrarySortBar(
    options: List<LibrarySort>,
    selected: LibrarySort,
    onSelect: (LibrarySort) -> Unit,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = OmoSpacing.xl),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(OmoSpacing.xs),
    ) {
        Text(
            text = "Sort",
            style = OmoTheme.typography.caption,
            color = colors.mutedText,
        )
        options.forEach { option ->
            val isSelected = option == selected
            Row(
                modifier = Modifier
                    .clip(OmoShapes.pill)
                    .clickable(role = Role.RadioButton) { onSelect(option) }
                    .heightIn(min = 44.dp)
                    .padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = option.label,
                    style = OmoTheme.typography.labelLarge,
                    color = if (isSelected) colors.primaryText else colors.secondaryText,
                    maxLines = 1,
                )
                if (isSelected) {
                    Spacer(Modifier.width(OmoSpacing.xs))
                    Icon(
                        imageVector = Icons.Rounded.ChevronRight,
                        contentDescription = "Selected sort order",
                        tint = colors.accent,
                        modifier = Modifier.size(14.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun LikedTab(
    songs: List<Song>,
    isFiltering: Boolean,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onSongMore: (Song) -> Unit,
    playingSongId: String?,
) {
    if (songs.isEmpty()) {
        LibraryEmptyState(
            icon = Icons.Rounded.FavoriteBorder,
            title = if (isFiltering) "No matches in liked songs" else "No liked songs yet",
            message = if (isFiltering) {
                "Try a different word or clear the library search."
            } else {
                "Tap the heart on any track to keep it here for quick listening."
            },
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.lg, end = OmoSpacing.lg, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xxs),
    ) {
        item(key = "count") {
            Text(
                text = trackCountLabel(songs.size),
                style = OmoTheme.typography.caption,
                color = OmoTheme.colors.mutedText,
                modifier = Modifier.padding(start = OmoSpacing.xs, bottom = OmoSpacing.xs),
            )
        }
        itemsIndexed(
            items = songs,
            key = { index, song -> "liked:${song.id}:$index" },
        ) { index, song ->
            SongRow(
                song = song,
                onClick = { onPlaySongs(songs, index) },
                isPlaying = song.id == playingSongId,
                onMore = { onSongMore(song) },
            )
        }
    }
}

@Composable
private fun PlaylistsTab(
    playlists: List<Playlist>,
    isFiltering: Boolean,
    onPlaylistClick: (Long) -> Unit,
    onCreatePlaylistClick: () -> Unit,
) {
    if (playlists.isEmpty()) {
        LibraryEmptyState(
            icon = Icons.Rounded.QueueMusic,
            title = if (isFiltering) "No matching playlists" else "No playlists yet",
            message = if (isFiltering) {
                "Try a different word or clear the library search."
            } else {
                "Create a playlist to group the tracks you want to hear together."
            },
            actionLabel = if (isFiltering) null else "New playlist",
            onAction = if (isFiltering) null else onCreatePlaylistClick,
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xxs),
    ) {
        item(key = "header") {
            OmoSectionHeader(
                title = "Your playlists",
                actionLabel = "New playlist",
                onAction = onCreatePlaylistClick,
            )
        }
        itemsIndexed(
            items = playlists,
            key = { _, playlist -> "playlist:${playlist.id}" },
        ) { _, playlist ->
            PlaylistRow(playlist = playlist, onClick = { onPlaylistClick(playlist.id) })
        }
    }
}

@Composable
private fun PlaylistRow(
    playlist: Playlist,
    onClick: () -> Unit,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(OmoShapes.medium)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = OmoSpacing.xs, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Artwork(
            url = playlist.artworkUri,
            contentDescription = null,
            modifier = Modifier.size(52.dp),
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
        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = colors.mutedText,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
private fun AlbumsTab(
    albums: List<Album>,
    isFiltering: Boolean,
    onAlbumClick: (Album) -> Unit,
) {
    if (albums.isEmpty()) {
        LibraryEmptyState(
            icon = Icons.Rounded.QueueMusic,
            title = if (isFiltering) "No matching albums" else "No albums yet",
            message = if (isFiltering) {
                "Try a different word or clear the library search."
            } else {
                "Albums you open or play will be collected here."
            },
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xxs),
    ) {
        item(key = "count") {
            Text(
                text = if (albums.size == 1) "1 album" else "${albums.size} albums",
                style = OmoTheme.typography.caption,
                color = OmoTheme.colors.mutedText,
                modifier = Modifier.padding(start = OmoSpacing.xs, bottom = OmoSpacing.xs),
            )
        }
        itemsIndexed(
            items = albums,
            key = { _, album -> "album:${album.id}" },
        ) { _, album ->
            CatalogListRow(item = CatalogItem.AlbumItem(album), onClick = { onAlbumClick(album) })
        }
    }
}

@Composable
private fun ArtistsTab(
    artists: List<Artist>,
    isFiltering: Boolean,
    onArtistClick: (Artist) -> Unit,
) {
    if (artists.isEmpty()) {
        LibraryEmptyState(
            icon = Icons.Rounded.Person,
            title = if (isFiltering) "No matching artists" else "No artists yet",
            message = if (isFiltering) {
                "Try a different word or clear the library search."
            } else {
                "Artists you open or play will be collected here."
            },
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xxs),
    ) {
        item(key = "count") {
            Text(
                text = if (artists.size == 1) "1 artist" else "${artists.size} artists",
                style = OmoTheme.typography.caption,
                color = OmoTheme.colors.mutedText,
                modifier = Modifier.padding(start = OmoSpacing.xs, bottom = OmoSpacing.xs),
            )
        }
        itemsIndexed(
            items = artists,
            key = { _, artist -> "artist:${artist.id}" },
        ) { _, artist ->
            CatalogListRow(item = CatalogItem.ArtistItem(artist), onClick = { onArtistClick(artist) })
        }
    }
}

@Composable
private fun HistoryTab(
    history: List<ListeningHistoryEntry>,
    allHistorySongs: List<Song>,
    isFiltering: Boolean,
    nowMs: Long,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onSongMore: (Song) -> Unit,
    playingSongId: String?,
) {
    if (history.isEmpty()) {
        LibraryEmptyState(
            icon = Icons.Rounded.History,
            title = if (isFiltering) "No matching history" else "Nothing played yet",
            message = if (isFiltering) {
                "Try a different word or clear the library search."
            } else {
                "Tracks you play will show up here so you can find them again."
            },
        )
        return
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = OmoSpacing.lg, end = OmoSpacing.lg, bottom = OmoSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(OmoSpacing.xxs),
    ) {
        item(key = "count") {
            Text(
                text = if (history.size == 1) "1 recent play" else "${history.size} recent plays",
                style = OmoTheme.typography.caption,
                color = OmoTheme.colors.mutedText,
                modifier = Modifier.padding(start = OmoSpacing.xs, bottom = OmoSpacing.xs),
            )
        }
        itemsIndexed(
            items = history,
            key = { index, entry -> "history:${entry.id}:$index" },
        ) { index, entry ->
            val songIndex = allHistorySongs.indexOfFirst { it.id == entry.song.id }
            SongRow(
                song = entry.song,
                onClick = {
                    if (songIndex >= 0) {
                        onPlaySongs(allHistorySongs, songIndex)
                    } else {
                        onPlaySongs(listOf(entry.song), 0)
                    }
                },
                isPlaying = entry.song.id == playingSongId,
                trailingText = relativePlayedLabel(entry.playedAt, nowMs),
                onMore = { onSongMore(entry.song) },
            )
        }
    }
}

@Composable
private fun LibraryEmptyState(
    icon: ImageVector,
    title: String,
    message: String,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    OmoEmptyState(
        icon = icon,
        title = title,
        message = message,
        actionLabel = actionLabel,
        onAction = onAction,
        modifier = Modifier.padding(top = OmoSpacing.xxxl),
    )
}
