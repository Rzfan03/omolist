package com.omo.music.domain.model

import kotlinx.serialization.Serializable

/**
 * Local-only profile. Username-only access is a convenience identity for a single device,
 * not authentication. The data shape leaves room for a remote account id in future versions.
 */
@Serializable
data class UserProfile(
    val id: Long = DEFAULT_PROFILE_ID,
    val username: String,
    val displayName: String? = null,
    val bio: String? = null,
    val avatarUri: String? = null,
    val bannerUri: String? = null,
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L,
) {
    val preferredName: String
        get() = displayName?.takeIf { it.isNotBlank() } ?: username

    companion object {
        const val DEFAULT_PROFILE_ID = 1L
    }
}

@Serializable
data class Song(
    val id: String,
    val title: String,
    val artist: String,
    val album: String? = null,
    val artworkUrl: String? = null,
    /** Duration in milliseconds. */
    val duration: Long = 0L,
    val sourceId: String? = null,
)

@Serializable
data class Artist(
    val id: String,
    val name: String,
    val artworkUrl: String? = null,
)

@Serializable
data class Album(
    val id: String,
    val title: String,
    val artistId: String? = null,
    val artistName: String? = null,
    val artworkUrl: String? = null,
    val year: Int? = null,
)

@Serializable
data class RemotePlaylist(
    val id: String,
    val name: String,
    val artworkUrl: String? = null,
    val author: String? = null,
    val trackCountText: String? = null,
)

data class Playlist(
    val id: Long,
    val name: String,
    val description: String? = null,
    val artworkUri: String? = null,
    val isFavorite: Boolean = false,
    val createdAt: Long,
    val updatedAt: Long,
    val trackCount: Int = 0,
)

data class PlaylistDetail(
    val playlist: Playlist,
    val songs: List<Song>,
)

@Serializable
data class StreamInfo(
    val songId: String,
    val url: String,
    val expiresInSeconds: Int,
    val mimeType: String? = null,
    val bitrate: Int? = null,
)

data class ListeningHistoryEntry(
    val id: Long,
    val song: Song,
    val playedAt: Long,
    val durationPlayedMs: Long = 0L,
    val trackDurationMs: Long = 0L,
    val playbackCompleted: Boolean = false,
    val source: String? = null,
)

data class SearchHistoryEntry(
    val id: Long,
    val query: String,
    val searchedAt: Long,
)

/** Queue state persisted so a session can be restored after the app restarts. */
@Serializable
data class QueueSnapshot(
    val songs: List<Song> = emptyList(),
    val currentIndex: Int = 0,
    val positionMs: Long = 0L,
    val shuffleEnabled: Boolean = false,
    val repeatMode: String = "OFF",
    val updatedAt: Long = 0L,
)

/** Local storage breakdown shown in Settings. Sizes are bytes, never estimates. */
data class StorageSummary(
    val cacheBytes: Long = 0L,
    val cacheFileCount: Int = 0,
    val imageBytes: Long = 0L,
    val imageCount: Int = 0,
    val databaseBytes: Long = 0L,
    val cachedMetadataCount: Int = 0,
    val localMusicCount: Int = 0,
)
