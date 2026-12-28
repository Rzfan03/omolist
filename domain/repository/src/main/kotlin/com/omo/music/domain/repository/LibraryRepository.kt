package com.omo.music.domain.repository

import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.PlaylistDetail
import com.omo.music.domain.model.SearchHistoryEntry
import com.omo.music.domain.model.Song
import kotlinx.coroutines.flow.Flow

interface LibraryRepository {
    fun observeFavoriteSongs(): Flow<List<Song>>
    fun observeFavoriteIds(): Flow<Set<String>>
    fun observeIsFavorite(songId: String): Flow<Boolean>
    suspend fun setFavorite(song: Song, favorite: Boolean): Result<Unit>

    fun observePlaylists(): Flow<List<Playlist>>
    fun observePlaylistDetail(playlistId: Long): Flow<PlaylistDetail?>
    suspend fun createPlaylist(name: String): Result<Long>
    suspend fun renamePlaylist(playlistId: Long, name: String): Result<Unit>
    suspend fun setPlaylistDescription(playlistId: Long, description: String?): Result<Unit>
    suspend fun setPlaylistFavorite(playlistId: Long, favorite: Boolean): Result<Unit>
    suspend fun deletePlaylist(playlistId: Long): Result<Unit>
    suspend fun addSongToPlaylist(playlistId: Long, song: Song): Result<Unit>
    suspend fun removeSongFromPlaylist(playlistId: Long, songId: String): Result<Unit>
    suspend fun reorderPlaylist(playlistId: Long, orderedSongIds: List<String>): Result<Unit>

    /**
     * Replaces the playlist artwork with a managed copy of [sourceUri], or removes it when null.
     * The previous managed image is only deleted after the new reference is safely stored.
     */
    suspend fun setPlaylistArtwork(playlistId: Long, sourceUri: String?): Result<Unit>

    fun observeHistory(limit: Int = 100): Flow<List<ListeningHistoryEntry>>
    fun observeRecentlyPlayed(limit: Int = 10): Flow<List<Song>>
    suspend fun recordPlayed(song: Song): Result<Unit>
    suspend fun recordPlaybackEnded(
        songId: String,
        durationPlayedMs: Long,
        trackDurationMs: Long,
        completed: Boolean,
    ): Result<Unit>
    suspend fun clearListeningHistory(): Result<Unit>

    fun observeSearchHistory(limit: Int = 20): Flow<List<SearchHistoryEntry>>
    suspend fun addSearchQuery(query: String): Result<Unit>
    suspend fun removeSearchQuery(id: Long): Result<Unit>
    suspend fun clearSearchHistory(): Result<Unit>

    fun observeAlbums(): Flow<List<Album>>
    fun observeArtists(): Flow<List<Artist>>
}
