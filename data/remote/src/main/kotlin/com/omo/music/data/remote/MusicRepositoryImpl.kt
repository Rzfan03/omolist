package com.omo.music.data.remote

import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.AlbumEntity
import com.omo.music.core.database.ArtistEntity
import com.omo.music.core.database.CachedMetadataEntity
import com.omo.music.core.database.OmoDatabase
import com.omo.music.core.database.SongEntity
import com.omo.music.core.database.toDomain
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.AlbumDetail
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ArtistDetail
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.HomeFeed
import com.omo.music.domain.model.Lyrics
import com.omo.music.domain.model.RemotePlaylistDetail
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchResults
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.StreamInfo
import com.omo.music.domain.repository.MusicProvider
import com.omo.music.domain.repository.MusicRepository
import com.omo.music.domain.repository.StreamResolver
import com.omo.music.domain.usecase.LrcParser
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/**
 * Combines the remote [MusicProvider] with local caching:
 * - Every song/album/artist returned by the catalog is persisted into Room so favorites,
 *   playlists and history always have valid references.
 * - Home feed and search responses are cached in `cached_metadata` and served as an offline
 *   fallback when the network request fails. Expired entries are pruned when new data arrives.
 */
class MusicRepositoryImpl(
    private val provider: MusicProvider,
    private val database: OmoDatabase,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val clock: () -> Long = System::currentTimeMillis,
    private val json: Json = Json { ignoreUnknownKeys = true; encodeDefaults = true },
) : MusicRepository, StreamResolver {

    private val songDao get() = database.songDao()
    private val artistDao get() = database.artistDao()
    private val albumDao get() = database.albumDao()
    private val cachedMetadataDao get() = database.cachedMetadataDao()

    override suspend fun getHomeFeed(forceRefresh: Boolean): Result<HomeFeed> = withContext(ioDispatcher) {
        val now = clock()
        if (!forceRefresh) {
            readCache<HomeFeed>(HOME_CACHE_KEY, now)?.let { return@withContext Result.success(it) }
        }
        safeCall { provider.home() }.fold(
            onSuccess = { feed ->
                runCatching {
                    persistCatalog(feed.sections.flatMap { it.items })
                    writeCache(HOME_CACHE_KEY, feed, now, HOME_TTL_MS)
                }
                Result.success(feed)
            },
            onFailure = { error ->
                val stale = readCache<HomeFeed>(HOME_CACHE_KEY, now, ignoreExpiry = true)
                if (stale != null) Result.success(stale) else Result.failure(error)
            },
        )
    }

    override suspend fun search(query: String, filter: SearchFilter): Result<SearchResults> =
        withContext(ioDispatcher) {
            val clean = query.trim()
            if (clean.isEmpty()) return@withContext Result.success(SearchResults())
            val now = clock()
            val cacheKey = "search:${filter.name}:${clean.lowercase()}"
            safeCall { provider.search(clean, filter) }.fold(
                onSuccess = { results ->
                    runCatching {
                        persistCatalog(results.items)
                        writeCache(cacheKey, results, now, SEARCH_TTL_MS)
                    }
                    Result.success(results)
                },
                onFailure = { error ->
                    val stale = readCache<SearchResults>(cacheKey, now, ignoreExpiry = true)
                    if (stale != null) Result.success(stale) else Result.failure(error)
                },
            )
        }

    override suspend fun searchContinuation(continuation: String): Result<SearchResults> =
        withContext(ioDispatcher) {
            safeCall { provider.searchContinuation(continuation) }.onSuccess { results ->
                runCatching { persistCatalog(results.items) }
            }
        }

    override suspend fun getSuggestions(query: String): Result<List<String>> = withContext(ioDispatcher) {
        safeCall { provider.suggestions(query) }
    }

    override suspend fun getAlbum(browseId: String): Result<AlbumDetail> = withContext(ioDispatcher) {
        safeCall { provider.album(browseId) }.onSuccess { detail ->
            runCatching {
                persistAlbums(listOf(detail.album) + detail.otherVersions)
                persistSongs(detail.songs)
            }
        }
    }

    override suspend fun getArtist(browseId: String): Result<ArtistDetail> = withContext(ioDispatcher) {
        safeCall { provider.artist(browseId) }.onSuccess { detail ->
            runCatching {
                persistArtists(listOf(detail.artist))
                persistAlbums(detail.albums + detail.singles)
                persistSongs(detail.topSongs)
            }
        }
    }

    override suspend fun getRemotePlaylist(playlistId: String): Result<RemotePlaylistDetail> =
        withContext(ioDispatcher) {
            safeCall { provider.playlist(playlistId) }.onSuccess { detail ->
                runCatching { persistSongs(detail.songs) }
            }
        }

    override suspend fun getLyrics(songId: String, forceRefresh: Boolean): Result<Lyrics?> =
        withContext(ioDispatcher) {
            val now = clock()
            val cacheKey = "$LYRICS_CACHE_PREFIX$songId"
            if (!forceRefresh) {
                readCache<Lyrics>(cacheKey, now)?.let { cached ->
                    return@withContext Result.success(cached)
                }
            }
            safeCall { provider.lyrics(songId) }.fold(
                onSuccess = { raw ->
                    val parsed = LrcParser.parse(
                        trackId = songId,
                        raw = raw,
                        source = LYRICS_SOURCE,
                    )
                    if (parsed != null) {
                        runCatching { writeCache(cacheKey, parsed, now, LYRICS_TTL_MS) }
                    }
                    Result.success(parsed)
                },
                onFailure = { error ->
                    val stale = readCache<Lyrics>(cacheKey, now, ignoreExpiry = true)
                    if (stale != null) Result.success(stale) else Result.failure(error)
                },
            )
        }

    override suspend fun getCachedSong(songId: String): Song? = withContext(ioDispatcher) {
        songDao.getById(songId)?.toDomain()
    }

    override suspend fun resolveStream(songId: String): Result<StreamInfo> = withContext(ioDispatcher) {
        safeCall { provider.resolveStream(songId) }
    }

    private suspend fun persistCatalog(items: List<CatalogItem>) {
        if (items.isEmpty()) return
        val songs = items.filterIsInstance<CatalogItem.SongItem>().map { it.song }
        val albums = items.filterIsInstance<CatalogItem.AlbumItem>().map { it.album }
        val artists = items.filterIsInstance<CatalogItem.ArtistItem>().map { it.artist }
        persistSongs(songs)
        persistAlbums(albums)
        persistArtists(artists)
    }

    private suspend fun persistSongs(songs: List<Song>) {
        if (songs.isEmpty()) return
        songDao.upsertAll(songs.distinctBy { it.id }.map { it.toSongEntity() })
    }

    private suspend fun persistAlbums(albums: List<Album>) {
        if (albums.isEmpty()) return
        val distinct = albums.distinctBy { it.id }
        albumDao.upsertAll(
            distinct.map { AlbumEntity(id = it.id, title = it.title, artistId = it.artistId, artworkUrl = it.artworkUrl) }
        )
        val artistEntities = distinct.mapNotNull { album ->
            val artistId = album.artistId ?: return@mapNotNull null
            val name = album.artistName?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
            ArtistEntity(id = artistId, name = name, artworkUrl = null)
        }
        if (artistEntities.isNotEmpty()) artistDao.upsertAll(artistEntities)
    }

    private suspend fun persistArtists(artists: List<Artist>) {
        if (artists.isEmpty()) return
        artistDao.upsertAll(
            artists.distinctBy { it.id }.map { ArtistEntity(id = it.id, name = it.name, artworkUrl = it.artworkUrl) }
        )
    }

    private fun Song.toSongEntity() = SongEntity(
        id = id,
        title = title,
        artist = artist,
        album = album,
        artworkUrl = artworkUrl,
        duration = duration,
        sourceId = sourceId,
    )

    private suspend inline fun <reified T> writeCache(sourceId: String, payload: T, now: Long, ttlMs: Long) {
        cachedMetadataDao.upsert(
            CachedMetadataEntity(
                sourceId = sourceId,
                metadata = json.encodeToString(payload),
                cachedAt = now,
                expiresAt = now + ttlMs,
            )
        )
        cachedMetadataDao.deleteExpired(now)
    }

    private suspend inline fun <reified T> readCache(
        sourceId: String,
        now: Long,
        ignoreExpiry: Boolean = false,
    ): T? {
        val entity = runCatching { cachedMetadataDao.get(sourceId) }.getOrNull() ?: return null
        if (!ignoreExpiry && entity.expiresAt <= now) return null
        return runCatching { json.decodeFromString<T>(entity.metadata) }.getOrNull()
    }

    private suspend fun <T> safeCall(block: suspend () -> Result<T>): Result<T> = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (error: Throwable) {
        Result.failure(error)
    }

    companion object {
        private const val HOME_CACHE_KEY = "home_feed"
        private const val HOME_TTL_MS = OmoConstants.HOME_CACHE_TTL_MS
        private const val SEARCH_TTL_MS = 10 * 60 * 1000L
        private const val LYRICS_CACHE_PREFIX = "lyrics:"
        private const val LYRICS_TTL_MS = 30L * 24 * 60 * 60 * 1000L
        private const val LYRICS_SOURCE = Lyrics.DEFAULT_SOURCE
    }
}
