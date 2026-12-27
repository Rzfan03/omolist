package com.omo.music.feature.library

import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song

enum class LibraryTab(val label: String) {
    LIKED("Liked"),
    PLAYLISTS("Playlists"),
    ALBUMS("Albums"),
    ARTISTS("Artists"),
    HISTORY("History"),
}

enum class LibrarySort(val label: String) {
    RECENT("Recent"),
    TITLE("Title"),
    ARTIST("Artist"),
    NAME("Name"),
    UPDATED("Updated"),
    TRACK_COUNT("Track count"),
    YEAR("Newest"),
}

fun sortOptionsFor(tab: LibraryTab): List<LibrarySort> = when (tab) {
    LibraryTab.LIKED -> listOf(LibrarySort.RECENT, LibrarySort.TITLE, LibrarySort.ARTIST)
    LibraryTab.PLAYLISTS -> listOf(LibrarySort.UPDATED, LibrarySort.NAME, LibrarySort.TRACK_COUNT)
    LibraryTab.ALBUMS -> listOf(LibrarySort.TITLE, LibrarySort.ARTIST, LibrarySort.YEAR)
    LibraryTab.ARTISTS -> listOf(LibrarySort.NAME)
    LibraryTab.HISTORY -> listOf(LibrarySort.RECENT, LibrarySort.TITLE, LibrarySort.ARTIST)
}

fun defaultSortFor(tab: LibraryTab): LibrarySort = sortOptionsFor(tab).first()

data class LibraryUiState(
    val selectedTab: LibraryTab = LibraryTab.LIKED,
    val query: String = "",
    val sort: LibrarySort = LibrarySort.RECENT,
    val songs: List<Song> = emptyList(),
    val playlists: List<Playlist> = emptyList(),
    val albums: List<Album> = emptyList(),
    val artists: List<Artist> = emptyList(),
    val history: List<ListeningHistoryEntry> = emptyList(),
    val isLoading: Boolean = true,
    val error: String? = null,
) {
    val isFiltering: Boolean get() = query.isNotBlank()
    val sortOptions: List<LibrarySort> get() = sortOptionsFor(selectedTab)
    val historySongs: List<Song> get() = history.map { it.song }
}

/** Formats a timestamp as a short relative label such as "Just now", "12m ago" or "3d ago". */
fun relativePlayedLabel(playedAt: Long, now: Long): String {
    val diff = (now - playedAt).coerceAtLeast(0L)
    val minutes = diff / 60_000L
    return when {
        minutes < 1L -> "Just now"
        minutes < 60L -> "${minutes}m ago"
        minutes < 24L * 60L -> "${minutes / 60L}h ago"
        minutes < 30L * 24L * 60L -> "${minutes / (24L * 60L)}d ago"
        else -> "${minutes / (30L * 24L * 60L)}mo ago"
    }
}
