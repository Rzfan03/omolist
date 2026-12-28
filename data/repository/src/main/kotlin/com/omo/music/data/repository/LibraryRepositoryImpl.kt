package com.omo.music.data.repository

import androidx.room.withTransaction
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.FavoriteEntity
import com.omo.music.core.database.ListeningHistoryEntity
import com.omo.music.core.database.OmoDatabase
import com.omo.music.core.database.PlaylistEntity
import com.omo.music.core.database.PlaylistSongEntity
import com.omo.music.core.database.SearchHistoryEntity
import com.omo.music.core.database.toDomain
import com.omo.music.core.database.toEntity
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.PlaylistDetail
import com.omo.music.domain.model.SearchHistoryEntry
import com.omo.music.domain.model.Song
import com.omo.music.domain.repository.ImageStore
import com.omo.music.domain.repository.LibraryRepository
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

class LibraryRepositoryImpl(
    private val database: OmoDatabase,
    private val imageStore: ImageStore,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val clock: () -> Long = System::currentTimeMillis,
) : LibraryRepository {
    private val songDao get() = database.songDao()
    private val playlistDao get() = database.playlistDao()
    private val favoriteDao get() = database.favoriteDao()
    private val historyDao get() = database.historyDao()
    private val searchHistoryDao get() = database.searchHistoryDao()
    private val albumDao get() = database.albumDao()
    private val artistDao get() = database.artistDao()

    override fun observeFavoriteSongs(): Flow<List<Song>> =
        favoriteDao.observeFavoriteSongs().map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    override fun observeFavoriteIds(): Flow<Set<String>> =
        favoriteDao.observeFavoriteIds().map { it.toSet() }.flowOn(ioDispatcher)

    override fun observeIsFavorite(songId: String): Flow<Boolean> =
        favoriteDao.observeFavoriteCount(songId).map { it > 0 }.flowOn(ioDispatcher)

    override suspend fun setFavorite(song: Song, favorite: Boolean): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            if (favorite) {
                database.withTransaction {
                    songDao.upsert(song.toEntity())
                    favoriteDao.insert(FavoriteEntity(songId = song.id, createdAt = clock()))
                }
            } else {
                favoriteDao.deleteBySongId(song.id)
            }
        }
    }

    override fun observePlaylists(): Flow<List<Playlist>> =
        playlistDao.observePlaylists().map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    override fun observePlaylistDetail(playlistId: Long): Flow<PlaylistDetail?> =
        kotlinx.coroutines.flow.combine(
            playlistDao.observePlaylist(playlistId),
            playlistDao.observeSongs(playlistId),
        ) { playlist, songs ->
            playlist?.let { detail ->
                PlaylistDetail(
                    playlist = detail.toDomain(),
                    songs = songs.map { it.toDomain() },
                )
            }
        }.flowOn(ioDispatcher)

    override suspend fun createPlaylist(name: String): Result<Long> = withContext(ioDispatcher) {
        runCatching {
            val clean = validatedPlaylistName(name)
            val now = clock()
            playlistDao.insert(
                PlaylistEntity(
                    name = clean,
                    artworkUri = null,
                    createdAt = now,
                    updatedAt = now,
                )
            )
        }
    }

    override suspend fun renamePlaylist(playlistId: Long, name: String): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            val clean = validatedPlaylistName(name)
            val existing = playlistDao.getPlaylist(playlistId)
                ?: throw NoSuchElementException("Playlist not found")
            playlistDao.update(existing.copy(name = clean, updatedAt = clock()))
        }
    }

    override suspend fun setPlaylistDescription(playlistId: Long, description: String?): Result<Unit> =
        withContext(ioDispatcher) {
            runCatching {
                val existing = playlistDao.getPlaylist(playlistId)
                    ?: throw NoSuchElementException("Playlist not found")
                val clean = description?.trim()?.takeIf { it.isNotEmpty() }?.take(OmoConstants.MAX_PLAYLIST_DESCRIPTION_LENGTH)
                playlistDao.update(existing.copy(description = clean, updatedAt = clock()))
            }
        }

    override suspend fun setPlaylistFavorite(playlistId: Long, favorite: Boolean): Result<Unit> =
        withContext(ioDispatcher) {
            runCatching {
                val existing = playlistDao.getPlaylist(playlistId)
                    ?: throw NoSuchElementException("Playlist not found")
                playlistDao.update(existing.copy(isFavorite = favorite, updatedAt = clock()))
            }
        }

    override suspend fun deletePlaylist(playlistId: Long): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            val existing = playlistDao.getPlaylist(playlistId)
            playlistDao.delete(playlistId)
            val artworkUri = existing?.artworkUri
            if (artworkUri != null) {
                runCatching { imageStore.delete(artworkUri) }
            }
        }
    }

    override suspend fun setPlaylistArtwork(playlistId: Long, sourceUri: String?): Result<Unit> =
        withContext(ioDispatcher) {
            runCatching {
                val existing = playlistDao.getPlaylist(playlistId)
                    ?: throw NoSuchElementException("Playlist not found")
                val previousUri = existing.artworkUri
                val newUri = if (sourceUri == null) {
                    null
                } else {
                    imageStore.save(ImageKind.PLAYLIST, sourceUri).getOrElse { throw it }
                }
                try {
                    playlistDao.update(existing.copy(artworkUri = newUri, updatedAt = clock()))
                } catch (error: Throwable) {
                    if (newUri != null) runCatching { imageStore.delete(newUri) }
                    throw error
                }
                if (previousUri != null && previousUri != newUri) {
                    runCatching { imageStore.delete(previousUri) }
                }
            }
        }

    override suspend fun addSongToPlaylist(playlistId: Long, song: Song): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            database.withTransaction {
                playlistDao.getPlaylist(playlistId) ?: throw NoSuchElementException("Playlist not found")
                songDao.upsert(song.toEntity())
                val position = playlistDao.nextPosition(playlistId)
                val rowId = playlistDao.insertSong(
                    PlaylistSongEntity(playlistId = playlistId, songId = song.id, position = position)
                )
                if (rowId != -1L) playlistDao.touch(playlistId, clock())
            }
        }
    }

    override suspend fun removeSongFromPlaylist(playlistId: Long, songId: String): Result<Unit> =
        withContext(ioDispatcher) {
            runCatching {
                database.withTransaction {
                    playlistDao.deleteSong(playlistId, songId)
                    playlistDao.touch(playlistId, clock())
                }
            }
        }

    override suspend fun reorderPlaylist(playlistId: Long, orderedSongIds: List<String>): Result<Unit> =
        withContext(ioDispatcher) {
            runCatching {
                database.withTransaction {
                    val existing = playlistDao.getPlaylistSongs(playlistId)
                    val existingIds = existing.map { it.songId }.toSet()
                    val ordered = orderedSongIds.filter { it in existingIds }.distinct()
                    // Never drop tracks if a caller sends an incomplete order.
                    val remaining = existing.map { it.songId }.filter { it !in ordered }
                    val finalOrder = ordered + remaining
                    playlistDao.deleteSongs(playlistId)
                    playlistDao.insertSongs(
                        finalOrder.mapIndexed { index, songId ->
                            PlaylistSongEntity(playlistId = playlistId, songId = songId, position = index)
                        }
                    )
                    playlistDao.touch(playlistId, clock())
                }
            }
        }

    override fun observeHistory(limit: Int): Flow<List<ListeningHistoryEntry>> =
        historyDao.observeHistory(limit).map { rows -> rows.map { it.toDomain() } }.flowOn(ioDispatcher)

    override fun observeRecentlyPlayed(limit: Int): Flow<List<Song>> =
        historyDao.observeRecentlyPlayed(limit).map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    override suspend fun recordPlayed(song: Song): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            database.withTransaction {
                songDao.upsert(song.toEntity())
                historyDao.insert(
                    ListeningHistoryEntity(
                        songId = song.id,
                        playedAt = clock(),
                        trackDuration = song.duration.coerceAtLeast(0L),
                        source = song.sourceId,
                    )
                )
            }
        }
    }

    override suspend fun recordPlaybackEnded(
        songId: String,
        durationPlayedMs: Long,
        trackDurationMs: Long,
        completed: Boolean,
    ): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            historyDao.updateLatestMetrics(
                songId = songId,
                durationPlayed = durationPlayedMs.coerceAtLeast(0L),
                trackDuration = trackDurationMs.coerceAtLeast(0L),
                completed = completed,
            )
        }
    }

    override suspend fun clearListeningHistory(): Result<Unit> = withContext(ioDispatcher) {
        runCatching { historyDao.clear() }
    }

    override fun observeSearchHistory(limit: Int): Flow<List<SearchHistoryEntry>> =
        searchHistoryDao.observeRecent(limit).map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    override suspend fun addSearchQuery(query: String): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            val clean = query.trim().take(80)
            if (clean.isEmpty()) return@runCatching
            database.withTransaction {
                searchHistoryDao.deleteByQuery(clean)
                searchHistoryDao.insert(SearchHistoryEntity(query = clean, searchedAt = clock()))
                val ids = searchHistoryDao.getAllIdsNewestFirst()
                if (ids.size > OmoConstants.MAX_SEARCH_HISTORY) {
                    searchHistoryDao.deleteByIds(ids.drop(OmoConstants.MAX_SEARCH_HISTORY))
                }
            }
        }
    }

    override suspend fun removeSearchQuery(id: Long): Result<Unit> = withContext(ioDispatcher) {
        runCatching { searchHistoryDao.deleteById(id) }
    }

    override suspend fun clearSearchHistory(): Result<Unit> = withContext(ioDispatcher) {
        runCatching { searchHistoryDao.clear() }
    }

    override fun observeAlbums(): Flow<List<Album>> =
        albumDao.observeAll().map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    override fun observeArtists(): Flow<List<Artist>> =
        artistDao.observeAll().map { list -> list.map { it.toDomain() } }.flowOn(ioDispatcher)

    private fun validatedPlaylistName(raw: String): String {
        val clean = raw.trim().take(OmoConstants.MAX_PLAYLIST_NAME_LENGTH)
        if (clean.isEmpty()) throw IllegalArgumentException("Playlist name is required")
        return clean
    }
}
