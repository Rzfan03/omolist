package com.omo.music.domain.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

enum class SearchFilter(val label: String) {
    SONGS("Songs"),
    ALBUMS("Albums"),
    ARTISTS("Artists"),
    PLAYLISTS("Playlists"),
}

@Serializable
sealed interface CatalogItem {
    val stableKey: String

    @Serializable
    @SerialName("song")
    data class SongItem(val song: Song) : CatalogItem {
        override val stableKey: String get() = "song:${song.id}"
    }

    @Serializable
    @SerialName("album")
    data class AlbumItem(val album: Album) : CatalogItem {
        override val stableKey: String get() = "album:${album.id}"
    }

    @Serializable
    @SerialName("artist")
    data class ArtistItem(val artist: Artist) : CatalogItem {
        override val stableKey: String get() = "artist:${artist.id}"
    }

    @Serializable
    @SerialName("playlist")
    data class PlaylistItem(val playlist: RemotePlaylist) : CatalogItem {
        override val stableKey: String get() = "playlist:${playlist.id}"
    }
}

@Serializable
data class HomeSection(
    val title: String,
    val subtitle: String? = null,
    val items: List<CatalogItem>,
)

@Serializable
data class HomeFeed(
    val sections: List<HomeSection> = emptyList(),
)

@Serializable
data class SearchResults(
    val items: List<CatalogItem> = emptyList(),
    val continuation: String? = null,
)

@Serializable
data class AlbumDetail(
    val album: Album,
    val songs: List<Song> = emptyList(),
    val otherVersions: List<Album> = emptyList(),
)

@Serializable
data class ArtistDetail(
    val artist: Artist,
    val description: String? = null,
    val topSongs: List<Song> = emptyList(),
    val albums: List<Album> = emptyList(),
    val singles: List<Album> = emptyList(),
    val playlists: List<RemotePlaylist> = emptyList(),
)

@Serializable
data class RemotePlaylistDetail(
    val playlist: RemotePlaylist,
    val songs: List<Song> = emptyList(),
)
