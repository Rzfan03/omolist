package com.omo.music.core.database

import androidx.room.Dao
import androidx.room.Embedded
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

@Dao
interface UserProfileDao {
    @Query("SELECT * FROM user_profiles ORDER BY id ASC LIMIT 1")
    fun observeProfile(): Flow<UserProfileEntity?>

    @Query("SELECT * FROM user_profiles ORDER BY id ASC LIMIT 1")
    suspend fun getProfile(): UserProfileEntity?

    @Query("SELECT * FROM user_profiles WHERE username = :username COLLATE NOCASE LIMIT 1")
    suspend fun findByUsername(username: String): UserProfileEntity?

    @Query("SELECT COUNT(*) FROM user_profiles")
    suspend fun countProfiles(): Int

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insert(profile: UserProfileEntity)

    @Update
    suspend fun update(profile: UserProfileEntity)

    @Query("DELETE FROM user_profiles")
    suspend fun deleteAll()
}

@Dao
interface SongDao {
    // @Upsert updates existing rows in place. REPLACE deletes and reinserts, which would cascade
    // through favorites, playlist_songs and listening_history every time a known song is seen again.
    @Upsert
    suspend fun upsert(song: SongEntity)

    @Upsert
    suspend fun upsertAll(songs: List<SongEntity>)

    @Query("SELECT * FROM songs WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): SongEntity?

    @Query("SELECT * FROM songs WHERE id = :id LIMIT 1")
    fun observeById(id: String): Flow<SongEntity?>

    @Query("SELECT * FROM songs WHERE id IN (:ids)")
    suspend fun getByIds(ids: List<String>): List<SongEntity>

    @Query("SELECT * FROM songs ORDER BY title COLLATE NOCASE ASC")
    fun observeAll(): Flow<List<SongEntity>>
}

@Dao
interface ArtistDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(artists: List<ArtistEntity>)

    @Query("SELECT * FROM artists ORDER BY name COLLATE NOCASE ASC")
    fun observeAll(): Flow<List<ArtistEntity>>
}

data class AlbumWithArtistName(
    @Embedded val album: AlbumEntity,
    val artistName: String?,
)

@Dao
interface AlbumDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(albums: List<AlbumEntity>)

    @Query(
        """
        SELECT albums.*, artists.name AS artistName
        FROM albums
        LEFT JOIN artists ON albums.artistId = artists.id
        ORDER BY albums.title COLLATE NOCASE ASC
        """
    )
    fun observeAll(): Flow<List<AlbumWithArtistName>>
}

data class PlaylistWithCount(
    @Embedded val playlist: PlaylistEntity,
    val trackCount: Int,
)

@Dao
interface PlaylistDao {
    @Query(
        """
        SELECT p.*, (SELECT COUNT(*) FROM playlist_songs ps WHERE ps.playlistId = p.id) AS trackCount
        FROM playlists p
        ORDER BY p.updatedAt DESC
        """
    )
    fun observePlaylists(): Flow<List<PlaylistWithCount>>

    @Query(
        """
        SELECT p.*, (SELECT COUNT(*) FROM playlist_songs ps WHERE ps.playlistId = p.id) AS trackCount
        FROM playlists p
        WHERE p.id = :playlistId
        """
    )
    fun observePlaylist(playlistId: Long): Flow<PlaylistWithCount?>

    @Query("SELECT * FROM playlists WHERE id = :playlistId LIMIT 1")
    suspend fun getPlaylist(playlistId: Long): PlaylistEntity?

    @Query("SELECT artworkUri FROM playlists WHERE artworkUri IS NOT NULL")
    suspend fun getAllArtworkUris(): List<String>

    @Insert
    suspend fun insert(playlist: PlaylistEntity): Long

    @Update
    suspend fun update(playlist: PlaylistEntity)

    @Query("DELETE FROM playlists WHERE id = :playlistId")
    suspend fun delete(playlistId: Long)

    @Query(
        """
        SELECT songs.* FROM songs
        INNER JOIN playlist_songs ON songs.id = playlist_songs.songId
        WHERE playlist_songs.playlistId = :playlistId
        ORDER BY playlist_songs.position ASC
        """
    )
    fun observeSongs(playlistId: Long): Flow<List<SongEntity>>

    @Query("SELECT * FROM playlist_songs WHERE playlistId = :playlistId ORDER BY position ASC")
    suspend fun getPlaylistSongs(playlistId: Long): List<PlaylistSongEntity>

    @Query("SELECT COALESCE(MAX(position), -1) + 1 FROM playlist_songs WHERE playlistId = :playlistId")
    suspend fun nextPosition(playlistId: Long): Int

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertSong(ref: PlaylistSongEntity): Long

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertSongs(refs: List<PlaylistSongEntity>)

    @Query("DELETE FROM playlist_songs WHERE playlistId = :playlistId AND songId = :songId")
    suspend fun deleteSong(playlistId: Long, songId: String)

    @Query("DELETE FROM playlist_songs WHERE playlistId = :playlistId")
    suspend fun deleteSongs(playlistId: Long)

    @Query("UPDATE playlists SET updatedAt = :updatedAt WHERE id = :playlistId")
    suspend fun touch(playlistId: Long, updatedAt: Long)
}

@Dao
interface FavoriteDao {
    @Query(
        """
        SELECT songs.* FROM songs
        INNER JOIN favorites ON songs.id = favorites.songId
        ORDER BY favorites.createdAt DESC
        """
    )
    fun observeFavoriteSongs(): Flow<List<SongEntity>>

    @Query("SELECT songId FROM favorites")
    fun observeFavoriteIds(): Flow<List<String>>

    @Query("SELECT COUNT(*) FROM favorites WHERE songId = :songId")
    fun observeFavoriteCount(songId: String): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(favorite: FavoriteEntity)

    @Query("DELETE FROM favorites WHERE songId = :songId")
    suspend fun deleteBySongId(songId: String)
}

@Dao
interface HistoryDao {
    @Insert
    suspend fun insert(history: ListeningHistoryEntity)

    @Query(
        """
        SELECT h.id AS id, h.playedAt AS playedAt,
               h.durationPlayed AS durationPlayed,
               h.trackDuration AS trackDuration,
               h.playbackCompleted AS playbackCompleted,
               h.source AS source,
               s.id AS song_id, s.title AS song_title, s.artist AS song_artist,
               s.album AS song_album, s.artworkUrl AS song_artworkUrl,
               s.duration AS song_duration, s.sourceId AS song_sourceId
        FROM listening_history h
        INNER JOIN songs s ON s.id = h.songId
        ORDER BY h.playedAt DESC
        LIMIT :limit
        """
    )
    fun observeHistory(limit: Int): Flow<List<HistoryRow>>

    @Query(
        """
        UPDATE listening_history
        SET durationPlayed = :durationPlayed,
            trackDuration = :trackDuration,
            playbackCompleted = :completed
        WHERE id = (
            SELECT id FROM listening_history
            WHERE songId = :songId
            ORDER BY id DESC
            LIMIT 1
        )
        """
    )
    suspend fun updateLatestMetrics(
        songId: String,
        durationPlayed: Long,
        trackDuration: Long,
        completed: Boolean,
    )

    @Query(
        """
        SELECT s.* FROM songs s
        INNER JOIN listening_history h ON s.id = h.songId
        GROUP BY s.id
        ORDER BY MAX(h.playedAt) DESC
        LIMIT :limit
        """
    )
    fun observeRecentlyPlayed(limit: Int): Flow<List<SongEntity>>

    @Query("DELETE FROM listening_history")
    suspend fun clear()
}

data class HistoryRow(
    val id: Long,
    val playedAt: Long,
    val durationPlayed: Long,
    val trackDuration: Long,
    val playbackCompleted: Boolean,
    val source: String?,
    @Embedded(prefix = "song_") val song: SongEntity,
)

@Dao
interface SearchHistoryDao {
    @Query("SELECT * FROM search_history ORDER BY searchedAt DESC LIMIT :limit")
    fun observeRecent(limit: Int): Flow<List<SearchHistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entry: SearchHistoryEntity): Long

    @Query("DELETE FROM search_history WHERE query = :query COLLATE NOCASE")
    suspend fun deleteByQuery(query: String)

    @Query("DELETE FROM search_history WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("SELECT id FROM search_history ORDER BY searchedAt DESC")
    suspend fun getAllIdsNewestFirst(): List<Long>

    @Query("DELETE FROM search_history WHERE id IN (:ids)")
    suspend fun deleteByIds(ids: List<Long>)

    @Query("DELETE FROM search_history")
    suspend fun clear()
}

@Dao
interface CachedMetadataDao {
    @Query("SELECT * FROM cached_metadata WHERE sourceId = :sourceId LIMIT 1")
    suspend fun get(sourceId: String): CachedMetadataEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: CachedMetadataEntity)

    @Query("SELECT COUNT(*) FROM cached_metadata")
    suspend fun count(): Int

    @Query("DELETE FROM cached_metadata WHERE expiresAt < :now")
    suspend fun deleteExpired(now: Long)

    @Query("DELETE FROM cached_metadata")
    suspend fun clear()
}

@Dao
interface QueueDao {
    @Query("SELECT * FROM queue_state WHERE id = 1 LIMIT 1")
    suspend fun getState(): QueueStateEntity?

    @Query(
        """
        SELECT songs.* FROM queue_items
        INNER JOIN songs ON songs.id = queue_items.songId
        ORDER BY queue_items.position ASC
        """
    )
    suspend fun getSongs(): List<SongEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertItems(items: List<QueueItemEntity>)

    @Query("DELETE FROM queue_items")
    suspend fun clearItems()

    @Upsert
    suspend fun upsertState(state: QueueStateEntity)

    @Query("DELETE FROM queue_state")
    suspend fun clearState()
}
