package com.omo.music.feature.library

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omo.music.core.common.toUserMessage
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.LibraryRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

private data class LibraryPrefs(
    val tab: LibraryTab = LibraryTab.LIKED,
    val query: String = "",
    val sort: LibrarySort = LibrarySort.RECENT,
)

private data class LibraryCatalog(
    val favorites: List<Song>,
    val playlists: List<Playlist>,
    val albums: List<Album>,
    val artists: List<Artist>,
)

class LibraryViewModel(
    libraryRepository: LibraryRepository,
) : ViewModel() {
    private val prefs = MutableStateFlow(LibraryPrefs())

    private val catalog = combine(
        libraryRepository.observeFavoriteSongs(),
        libraryRepository.observePlaylists(),
        libraryRepository.observeAlbums(),
        libraryRepository.observeArtists(),
    ) { favorites, playlists, albums, artists ->
        LibraryCatalog(favorites, playlists, albums, artists)
    }

    val state: StateFlow<LibraryUiState> = combine(
        prefs,
        catalog,
        libraryRepository.observeHistory(limit = 100),
    ) { currentPrefs, data, history ->
        buildState(currentPrefs, data, history)
    }.catch { error ->
        emit(LibraryUiState(isLoading = false, error = error.toUserMessage()))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000L),
        initialValue = LibraryUiState(),
    )

    fun onTabSelect(tab: LibraryTab) {
        if (prefs.value.tab == tab) return
        prefs.value = LibraryPrefs(tab = tab, query = prefs.value.query, sort = defaultSortFor(tab))
    }

    fun onQueryChange(query: String) {
        prefs.value = prefs.value.copy(query = query.take(80))
    }

    fun onClearQuery() {
        prefs.value = prefs.value.copy(query = "")
    }

    fun onSortChange(sort: LibrarySort) {
        prefs.value = prefs.value.copy(sort = sort)
    }

    private fun buildState(
        prefs: LibraryPrefs,
        data: LibraryCatalog,
        history: List<ListeningHistoryEntry>,
    ): LibraryUiState {
        val query = prefs.query.trim()
        val matches: (String?) -> Boolean = { value ->
            query.isEmpty() || value?.contains(query, ignoreCase = true) == true
        }
        val songs = data.favorites
            .filter { matches(it.title) || matches(it.artist) || matches(it.album) }
            .let { list ->
                when (prefs.sort) {
                    LibrarySort.TITLE -> list.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.title })
                    LibrarySort.ARTIST -> list.sortedWith(
                        compareBy<Song, String>(String.CASE_INSENSITIVE_ORDER) { it.artist }
                            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.title }
                    )
                    else -> list
                }
            }
        val playlists = data.playlists
            .filter { matches(it.name) }
            .let { list ->
                when (prefs.sort) {
                    LibrarySort.NAME -> list.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })
                    LibrarySort.TRACK_COUNT -> list.sortedWith(
                        compareByDescending<Playlist> { it.trackCount }
                            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.name }
                    )
                    else -> list.sortedByDescending { it.updatedAt }
                }
            }
        val albums = data.albums
            .filter { matches(it.title) || matches(it.artistName) }
            .let { list ->
                when (prefs.sort) {
                    LibrarySort.ARTIST -> list.sortedWith(
                        compareBy<Album, String>(String.CASE_INSENSITIVE_ORDER) { it.artistName ?: "" }
                            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.title }
                    )
                    LibrarySort.YEAR -> list.sortedWith(
                        compareByDescending<Album> { it.year ?: 0 }
                            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.title }
                    )
                    else -> list.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.title })
                }
            }
        val artists = data.artists
            .filter { matches(it.name) }
            .sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })
        val filteredHistory = history
            .filter { matches(it.song.title) || matches(it.song.artist) || matches(it.song.album) }
            .let { list ->
                when (prefs.sort) {
                    LibrarySort.TITLE -> list.sortedWith(
                        compareBy(String.CASE_INSENSITIVE_ORDER) { it.song.title }
                    )
                    LibrarySort.ARTIST -> list.sortedWith(
                        compareBy<ListeningHistoryEntry, String>(String.CASE_INSENSITIVE_ORDER) { it.song.artist }
                            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.song.title }
                    )
                    else -> list
                }
            }
        return LibraryUiState(
            selectedTab = prefs.tab,
            query = prefs.query,
            sort = prefs.sort,
            songs = songs,
            playlists = playlists,
            albums = albums,
            artists = artists,
            history = filteredHistory,
            isLoading = false,
        )
    }
}
