package com.omo.music.provider.youtube

import com.omo.music.domain.model.Album
import com.omo.music.domain.model.AlbumDetail
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ArtistDetail
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.HomeFeed
import com.omo.music.domain.model.HomeSection
import com.omo.music.domain.model.RemotePlaylist
import com.omo.music.domain.model.RemotePlaylistDetail
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchResults
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.StreamInfo
import com.omo.music.domain.repository.MusicProvider
import com.omo.music.provider.youtube.innertube.YouTube
import com.omo.music.provider.youtube.innertube.models.AlbumItem
import com.omo.music.provider.youtube.innertube.models.ArtistItem
import com.omo.music.provider.youtube.innertube.models.PlaylistItem
import com.omo.music.provider.youtube.innertube.models.SongItem
import com.omo.music.provider.youtube.innertube.models.YTItem
import com.omo.music.provider.youtube.innertube.models.WatchEndpoint
import com.omo.music.provider.youtube.innertube.models.YouTubeClient
import com.omo.music.provider.youtube.innertube.models.response.PlayerResponse
import com.omo.music.provider.youtube.innertube.utils.createUrl
import kotlinx.coroutines.CancellationException

/**
 * YouTube Music implementation of [MusicProvider].
 *
 * Uses an InnerTube client adapted from Metrolist v11 (GPL-3.0), see THIRD_PARTY_LICENSES.
 * Only public, unauthenticated catalog endpoints are used. No credentials are embedded and
 * no DRM or access controls are bypassed. Stream resolution tries several public clients and
 * fails with a readable error when the service does not return a playable audio format.
 */
class YouTubeMusicProvider : MusicProvider {

    private val streamClients: List<YouTubeClient> = listOf(
        YouTubeClient.WEB_REMIX,
        YouTubeClient.IOS,
        YouTubeClient.ANDROID_VR,
        YouTubeClient.TVHTML5_SIMPLY_EMBEDDED_PLAYER,
    )

    override suspend fun home(): Result<HomeFeed> = safeCall {
        YouTube.home().map { page ->
            HomeFeed(
                sections = page.sections
                    .take(MAX_HOME_SECTIONS)
                    .map { section ->
                        HomeSection(
                            title = section.title,
                            subtitle = section.label,
                            items = section.items
                                .take(MAX_SECTION_ITEMS)
                                .mapNotNull { it.toCatalogItem() },
                        )
                    }
                    .filter { it.items.isNotEmpty() },
            )
        }
    }

    override suspend fun search(query: String, filter: SearchFilter): Result<SearchResults> = safeCall {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) return@safeCall Result.success(SearchResults())
        YouTube.search(trimmed, filter.toYouTubeFilter()).map { result ->
            SearchResults(
                items = result.items.mapNotNull { it.toCatalogItem() },
                continuation = result.continuation,
            )
        }
    }

    override suspend fun searchContinuation(continuation: String): Result<SearchResults> = safeCall {
        YouTube.searchContinuation(continuation).map { result ->
            SearchResults(
                items = result.items.mapNotNull { it.toCatalogItem() },
                continuation = result.continuation,
            )
        }
    }

    override suspend fun suggestions(query: String): Result<List<String>> = safeCall {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) return@safeCall Result.success(emptyList())
        YouTube.searchSuggestions(trimmed).map { suggestions ->
            suggestions.queries.map { it.trim() }.filter { it.isNotEmpty() }.distinct().take(10)
        }
    }

    override suspend fun album(browseId: String): Result<AlbumDetail> = safeCall {
        YouTube.album(browseId).map { page ->
            AlbumDetail(
                album = page.album.toAlbum(),
                songs = page.songs.map { it.toSong() },
                otherVersions = page.otherVersions.map { it.toAlbum() },
            )
        }
    }

    override suspend fun artist(browseId: String): Result<ArtistDetail> = safeCall {
        YouTube.artist(browseId).map { page ->
            val allAlbums = page.sections.flatMap { section ->
                section.items.filterIsInstance<AlbumItem>()
            }.distinctBy { it.browseId }
            val singleAlbums = page.sections
                .filter { section ->
                    section.title.contains("single", ignoreCase = true) ||
                        section.title == "EPs" || section.title.endsWith(" EP", ignoreCase = true)
                }
                .flatMap { section -> section.items.filterIsInstance<AlbumItem>() }
                .distinctBy { it.browseId }
            val singleIds = singleAlbums.map { it.browseId }.toSet()
            val topSongs = page.sections
                .flatMap { section -> section.items.filterIsInstance<SongItem>() }
                .distinctBy { it.id }
                .take(MAX_ARTIST_TOP_SONGS)
                .map { it.toSong() }
            val playlists = page.sections
                .flatMap { section -> section.items.filterIsInstance<PlaylistItem>() }
                .distinctBy { it.id }
                .map { it.toRemotePlaylist() }
            ArtistDetail(
                artist = Artist(
                    id = page.artist.id,
                    name = page.artist.title,
                    artworkUrl = page.artist.thumbnail,
                ),
                description = page.description,
                topSongs = topSongs,
                albums = allAlbums.filter { it.browseId !in singleIds }.map { it.toAlbum() },
                singles = singleAlbums.map { it.toAlbum() },
                playlists = playlists,
            )
        }
    }

    override suspend fun playlist(playlistId: String): Result<RemotePlaylistDetail> = safeCall {
        YouTube.playlist(playlistId).map { page ->
            RemotePlaylistDetail(
                playlist = page.playlist.toRemotePlaylist(),
                songs = page.songs.map { it.toSong() },
            )
        }
    }

    override suspend fun resolveStream(songId: String): Result<StreamInfo> = safeCall {
        var lastError: Throwable? = null
        for (client in streamClients) {
            val response = YouTube.player(songId, client = client).getOrNull()
            if (response == null) {
                lastError = IllegalStateException("Could not reach the music provider")
                continue
            }
            val status = response.playabilityStatus
            if (status.status != "OK") {
                lastError = IllegalStateException(
                    status.reason?.takeIf { it.isNotBlank() }
                        ?: "This track is not available for streaming (${status.status})"
                )
                continue
            }
            val streamingData = response.streamingData
            if (streamingData == null) {
                lastError = IllegalStateException("The music provider did not return stream data")
                continue
            }
            val audioFormats = streamingData.adaptiveFormats
                .filter { it.isAudio }
                .sortedByDescending { it.bitrate }
            for (format in audioFormats) {
                val url = resolveFormatUrl(format) ?: continue
                return@safeCall Result.success(
                    StreamInfo(
                        songId = songId,
                        url = url,
                        expiresInSeconds = streamingData.expiresInSeconds,
                        mimeType = format.mimeType,
                        bitrate = format.bitrate,
                    )
                )
            }
            lastError = IllegalStateException("No playable audio stream was returned for this track")
        }
        Result.failure(lastError ?: IllegalStateException("Unable to resolve a stream for this track"))
    }

    override suspend fun lyrics(songId: String): Result<String?> = safeCall {
        val next = YouTube.next(WatchEndpoint(videoId = songId))
            .getOrElse { error -> return@safeCall Result.failure(error) }
        val endpoint = next.lyricsEndpoint ?: return@safeCall Result.success(null)
        YouTube.lyrics(endpoint)
    }

    private fun resolveFormatUrl(format: PlayerResponse.StreamingData.Format): String? {
        // Direct URLs are handed out by some clients already signed; use them untouched.
        format.url?.takeIf { it.isNotBlank() }?.let { return it }
        val cipher = format.signatureCipher?.takeIf { it.isNotBlank() } ?: return null
        return runCatching { createUrl(cipher = cipher) }.getOrNull()?.takeIf { it.isNotBlank() }
    }

    private suspend fun <T> safeCall(block: suspend () -> Result<T>): Result<T> = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (error: Throwable) {
        Result.failure(error)
    }

    private fun SearchFilter.toYouTubeFilter(): YouTube.SearchFilter = when (this) {
        SearchFilter.SONGS -> YouTube.SearchFilter.FILTER_SONG
        SearchFilter.ALBUMS -> YouTube.SearchFilter.FILTER_ALBUM
        SearchFilter.ARTISTS -> YouTube.SearchFilter.FILTER_ARTIST
        SearchFilter.PLAYLISTS -> YouTube.SearchFilter.FILTER_FEATURED_PLAYLIST
    }

    private fun YTItem.toCatalogItem(): CatalogItem? = when (this) {
        is SongItem -> CatalogItem.SongItem(toSong())
        is AlbumItem -> CatalogItem.AlbumItem(toAlbum())
        is ArtistItem -> CatalogItem.ArtistItem(
            Artist(id = id, name = title, artworkUrl = thumbnail)
        )
        is PlaylistItem -> CatalogItem.PlaylistItem(toRemotePlaylist())
    }

    private fun SongItem.toSong(): Song = Song(
        id = id,
        title = title,
        artist = artists.map { it.name }.filter { it.isNotBlank() }.joinToString(", ")
            .ifBlank { "Unknown artist" },
        album = album?.name,
        artworkUrl = thumbnail,
        duration = (duration ?: 0).coerceAtLeast(0) * 1000L,
        sourceId = id,
    )

    private fun AlbumItem.toAlbum(): Album = Album(
        id = browseId,
        title = title,
        artistId = artists?.firstOrNull()?.id,
        artistName = artists?.map { it.name }?.filter { it.isNotBlank() }?.joinToString(", ")?.ifBlank { null },
        artworkUrl = thumbnail,
        year = year,
    )

    private fun PlaylistItem.toRemotePlaylist(): RemotePlaylist = RemotePlaylist(
        id = id,
        name = title,
        artworkUrl = thumbnail,
        author = author?.name,
        trackCountText = songCountText,
    )

    companion object {
        private const val MAX_HOME_SECTIONS = 12
        private const val MAX_SECTION_ITEMS = 20
        private const val MAX_ARTIST_TOP_SONGS = 10
    }
}
