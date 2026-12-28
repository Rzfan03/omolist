package com.omo.music.core.database

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "user_profiles",
    indices = [Index(value = ["username"], unique = true)],
)
data class UserProfileEntity(
    @PrimaryKey val id: Long = 1L,
    val username: String,
    val displayName: String?,
    val bio: String?,
    val avatarUri: String?,
    val bannerUri: String?,
    val createdAt: Long,
    val updatedAt: Long,
)

@Entity(
    tableName = "songs",
    indices = [
        Index(value = ["title"]),
        Index(value = ["artist"]),
    ],
)
data class SongEntity(
    @PrimaryKey val id: String,
    val title: String,
    val artist: String,
    val album: String?,
    val artworkUrl: String?,
    val duration: Long,
    val sourceId: String?,
)

@Entity(
    tableName = "artists",
    indices = [Index(value = ["name"])],
)
data class ArtistEntity(
    @PrimaryKey val id: String,
    val name: String,
    val artworkUrl: String?,
)

@Entity(
    tableName = "albums",
    indices = [Index(value = ["artistId"])],
)
data class AlbumEntity(
    @PrimaryKey val id: String,
    val title: String,
    val artistId: String?,
    val artworkUrl: String?,
)

@Entity(
    tableName = "playlists",
    indices = [Index(value = ["updatedAt"])],
)
data class PlaylistEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val name: String,
    val artworkUri: String?,
    val createdAt: Long,
    val updatedAt: Long,
    val description: String? = null,
    @ColumnInfo(defaultValue = "0") val isFavorite: Boolean = false,
)

@Entity(
    tableName = "playlist_songs",
    primaryKeys = ["playlistId", "songId"],
    foreignKeys = [
        ForeignKey(
            entity = PlaylistEntity::class,
            parentColumns = ["id"],
            childColumns = ["playlistId"],
            onDelete = ForeignKey.CASCADE,
        ),
        ForeignKey(
            entity = SongEntity::class,
            parentColumns = ["id"],
            childColumns = ["songId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [
        Index(value = ["playlistId", "position"]),
        Index(value = ["songId"]),
    ],
)
data class PlaylistSongEntity(
    val playlistId: Long,
    val songId: String,
    val position: Int,
)

@Entity(
    tableName = "favorites",
    indices = [
        Index(value = ["songId"], unique = true),
        Index(value = ["createdAt"]),
    ],
    foreignKeys = [
        ForeignKey(
            entity = SongEntity::class,
            parentColumns = ["id"],
            childColumns = ["songId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
)
data class FavoriteEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val songId: String,
    val createdAt: Long,
)

@Entity(
    tableName = "listening_history",
    indices = [
        Index(value = ["songId"]),
        Index(value = ["playedAt"]),
    ],
    foreignKeys = [
        ForeignKey(
            entity = SongEntity::class,
            parentColumns = ["id"],
            childColumns = ["songId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
)
data class ListeningHistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val songId: String,
    val playedAt: Long,
    @ColumnInfo(defaultValue = "0") val durationPlayed: Long = 0L,
    @ColumnInfo(defaultValue = "0") val trackDuration: Long = 0L,
    @ColumnInfo(defaultValue = "0") val playbackCompleted: Boolean = false,
    val source: String? = null,
)

@Entity(
    tableName = "search_history",
    indices = [Index(value = ["query"], unique = true)],
)
data class SearchHistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val query: String,
    val searchedAt: Long,
)

@Entity(
    tableName = "cached_metadata",
    indices = [
        Index(value = ["sourceId"], unique = true),
        Index(value = ["expiresAt"]),
    ],
)
data class CachedMetadataEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val sourceId: String,
    val metadata: String,
    val cachedAt: Long,
    val expiresAt: Long,
)

@Entity(tableName = "queue_state")
data class QueueStateEntity(
    @PrimaryKey val id: Int = 1,
    val currentIndex: Int,
    val positionMs: Long,
    val shuffleEnabled: Boolean,
    val repeatMode: String,
    val updatedAt: Long,
)

@Entity(
    tableName = "queue_items",
    primaryKeys = ["position"],
    foreignKeys = [
        ForeignKey(
            entity = SongEntity::class,
            parentColumns = ["id"],
            childColumns = ["songId"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [Index(value = ["songId"])],
)
data class QueueItemEntity(
    val position: Int,
    val songId: String,
)
