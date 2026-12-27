package com.omo.music.data.remote

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.OmoDatabase
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.AlbumDetail
import com.omo.music.domain.model.ArtistDetail
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.HomeFeed
import com.omo.music.domain.model.HomeSection
import com.omo.music.domain.model.RemotePlaylistDetail
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchResults
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.StreamInfo
import com.omo.music.domain.repository.MusicProvider
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

private class FakeMusicProvider : MusicProvider {
    var homeCalls = 0
    var searchCalls = 0
    var failHome = false
    var failSearch = false
    var homeResult: Result<HomeFeed> = Result.success(HomeFeed())
    var searchResult: Result<SearchResults> = Result.success(SearchResults())
    var streamResult: Result<StreamInfo> =
        Result.success(StreamInfo(songId = "s1", url = "https://stream.example/audio", expiresInSeconds = 3600))
    var lyricsCalls = 0
    var lyricsResult: Result<String?> = Result.success(null)

    override suspend fun home(): Result<HomeFeed> {
        homeCalls += 1
        return if (failHome) Result.failure(IllegalStateException("offline")) else homeResult
    }

    override suspend fun search(query: String, filter: SearchFilter): Result<SearchResults> {
        searchCalls += 1
        return if (failSearch) Result.failure(IllegalStateException("offline")) else searchResult
    }

    override suspend fun searchContinuation(continuation: String): Result<SearchResults> =
        Result.failure(UnsupportedOperationException())

    override suspend fun suggestions(query: String): Result<List<String>> = Result.success(emptyList())

    override suspend fun album(browseId: String): Result<AlbumDetail> = Result.failure(UnsupportedOperationException())

    override suspend fun artist(browseId: String): Result<ArtistDetail> = Result.failure(UnsupportedOperationException())

    override suspend fun playlist(playlistId: String): Result<RemotePlaylistDetail> =
        Result.failure(UnsupportedOperationException())

    override suspend fun resolveStream(songId: String): Result<StreamInfo> = streamResult

    override suspend fun lyrics(songId: String): Result<String?> {
        lyricsCalls += 1
        return lyricsResult
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class MusicRepositoryImplTest {
    private lateinit var database: OmoDatabase
    private lateinit var provider: FakeMusicProvider
    private lateinit var repository: MusicRepositoryImpl
    private var now = 1_000_000L

    private val song = Song(
        id = "s1",
        title = "First Light",
        artist = "Nova",
        album = "Dawn",
        artworkUrl = null,
        duration = 210_000L,
        sourceId = "s1",
    )
    private val album = Album(
        id = "a1",
        title = "Dawn",
        artistId = "ar1",
        artistName = "Nova",
        artworkUrl = null,
    )

    @Before
    fun setUp() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            OmoDatabase::class.java,
        ).allowMainThreadQueries().build()
        provider = FakeMusicProvider()
        repository = MusicRepositoryImpl(
            provider = provider,
            database = database,
            ioDispatcher = UnconfinedTestDispatcher(),
            clock = { now },
        )
    }

    @After
    fun tearDown() {
        database.close()
    }

    @Test
    fun homeFeedIsCachedPersistedAndServedWhenOffline() = runTest {
        val feed = HomeFeed(
            sections = listOf(
                HomeSection(
                    title = "Recommended",
                    subtitle = "For you",
                    items = listOf(CatalogItem.SongItem(song), CatalogItem.AlbumItem(album)),
                )
            )
        )
        provider.homeResult = Result.success(feed)

        val first = repository.getHomeFeed().getOrThrow()
        assertEquals(feed, first)
        assertEquals(1, provider.homeCalls)
        assertEquals("First Light", repository.getCachedSong("s1")?.title)
        val storedAlbum = database.albumDao().observeAll().first().single()
        assertEquals("Dawn", storedAlbum.album.title)
        assertEquals("Nova", storedAlbum.artistName)

        // Fresh cache is returned without another provider call.
        assertEquals(feed, repository.getHomeFeed().getOrThrow())
        assertEquals(1, provider.homeCalls)

        // After TTL expiry an offline provider falls back to the stale cached feed.
        now += OmoConstants.HOME_CACHE_TTL_MS + 1
        provider.failHome = true
        assertEquals(feed, repository.getHomeFeed().getOrThrow())
        assertEquals(2, provider.homeCalls)

        // Force refresh still falls back to the cached copy when the network fails.
        assertEquals(feed, repository.getHomeFeed(forceRefresh = true).getOrThrow())
        assertEquals(3, provider.homeCalls)
    }

    @Test
    fun searchSuccessIsPersistedAndCachedPerFilter() = runTest {
        provider.searchResult = Result.success(SearchResults(items = listOf(CatalogItem.SongItem(song)), continuation = "next"))
        val results = repository.search("  Jazz ", SearchFilter.SONGS).getOrThrow()
        assertEquals(1, results.items.size)
        assertEquals("next", results.continuation)
        assertEquals(1, provider.searchCalls)
        assertNotNull(repository.getCachedSong("s1"))

        // Same query and filter is keyed case-insensitively and served from cache when offline.
        provider.failSearch = true
        val cached = repository.search("jazz", SearchFilter.SONGS).getOrThrow()
        assertEquals("next", cached.continuation)
        assertEquals(2, provider.searchCalls)

        // Different filter has no cache entry and surfaces the failure.
        assertTrue(repository.search("jazz", SearchFilter.ALBUMS).isFailure)

        // Blank queries never hit the provider.
        val callsBefore = provider.searchCalls
        assertTrue(repository.search("   ", SearchFilter.SONGS).getOrThrow().items.isEmpty())
        assertEquals(callsBefore, provider.searchCalls)
    }

    @Test
    fun streamResolutionDelegatesToProvider() = runTest {
        val info = repository.resolveStream("s1").getOrThrow()
        assertEquals("s1", info.songId)
        assertEquals("https://stream.example/audio", info.url)

        provider.streamResult = Result.failure(IllegalStateException("This track is not available"))
        assertTrue(repository.resolveStream("s1").isFailure)
    }

    @Test
    fun albumDetailPersistsCatalogRows() = runTest {
        val detail = AlbumDetail(
            album = album,
            songs = listOf(song),
            otherVersions = listOf(album.copy(id = "a2", title = "Dawn (Deluxe)")),
        )
        // Rebuild repository with a provider that answers album lookups.
        val localProvider = object : MusicProvider by provider {
            override suspend fun album(browseId: String): Result<AlbumDetail> = Result.success(detail)
        }
        val repo = MusicRepositoryImpl(localProvider, database, UnconfinedTestDispatcher(), { now })
        assertEquals(detail, repo.getAlbum("a1").getOrThrow())
        assertEquals(2, database.albumDao().observeAll().first().size)
        assertEquals(listOf("ar1"), database.artistDao().observeAll().first().map { it.id })
    }

    @Test
    fun lyricsAreParsedCachedAndFallBackWhenOffline() = runTest {
        provider.lyricsResult = Result.success("[00:10.00]First line\n[00:12.50]Second line")
        val lyrics = repository.getLyrics("s1").getOrThrow()!!
        assertEquals("s1", lyrics.trackId)
        assertEquals(true, lyrics.isSynced)
        assertEquals(listOf("First line", "Second line"), lyrics.lines.map { it.text })
        assertEquals(1, provider.lyricsCalls)

        // Fresh cache avoids a provider call.
        repository.getLyrics("s1").getOrThrow()
        assertEquals(1, provider.lyricsCalls)

        // Expired cache falls back to the cached lyrics when the provider fails.
        now += 31L * 24 * 60 * 60 * 1000L
        provider.lyricsResult = Result.failure(IllegalStateException("offline"))
        val stale = repository.getLyrics("s1").getOrThrow()!!
        assertEquals(listOf("First line", "Second line"), stale.lines.map { it.text })
        assertEquals(2, provider.lyricsCalls)

        // Uncached lyrics surface provider failure.
        assertTrue(repository.getLyrics("missing").isFailure)

        // Plain text lyrics parse as unsynchronized and empty responses stay unavailable.
        provider.lyricsResult = Result.success("Line one\nLine two")
        val plain = repository.getLyrics("s2").getOrThrow()!!
        assertEquals(false, plain.isSynced)
        assertEquals(listOf("Line one", "Line two"), plain.lines.map { it.text })
        provider.lyricsResult = Result.success(null)
        assertTrue(repository.getLyrics("s3").getOrThrow() == null)
    }
}
