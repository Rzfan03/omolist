package com.omo.music.data.repository

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.OmoDatabase
import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.model.Song
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class LibraryRepositoryImplTest {
    private lateinit var database: OmoDatabase
    private lateinit var imageStore: FakeImageStore
    private lateinit var repository: LibraryRepositoryImpl
    private var now = 1_000L
    private val testDispatcher = UnconfinedTestDispatcher()

    @Before
    fun setUp() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            OmoDatabase::class.java,
        ).allowMainThreadQueries().build()
        imageStore = FakeImageStore()
        repository = LibraryRepositoryImpl(
            database = database,
            imageStore = imageStore,
            ioDispatcher = testDispatcher,
            clock = { now },
        )
    }

    @After
    fun tearDown() {
        database.close()
    }

    private fun song(id: String, title: String = "Song $id") = Song(
        id = id,
        title = title,
        artist = "Artist",
        album = "Album",
        artworkUrl = null,
        duration = 180_000L,
        sourceId = id,
    )

    @Test
    fun favoriteTogglePersistsSongAndRemovesIt() = runTest(testDispatcher) {
        repository.setFavorite(song("s1"), true).getOrThrow()
        assertEquals(listOf("s1"), repository.observeFavoriteSongs().first().map { it.id })
        assertEquals(setOf("s1"), repository.observeFavoriteIds().first())
        assertTrue(repository.observeIsFavorite("s1").first())

        repository.setFavorite(song("s1"), false).getOrThrow()
        assertTrue(repository.observeFavoriteSongs().first().isEmpty())
        assertFalse(repository.observeIsFavorite("s1").first())
        assertNotNull(database.songDao().getById("s1"))
    }

    @Test
    fun playlistLifecycleAddsRemovesAndReordersSongs() = runTest(testDispatcher) {
        val playlistId = repository.createPlaylist("  Late night  ").getOrThrow()
        assertTrue(repository.createPlaylist("   ").isFailure)
        assertEquals("Late night", repository.observePlaylists().first().single().name)

        repository.addSongToPlaylist(playlistId, song("s1")).getOrThrow()
        repository.addSongToPlaylist(playlistId, song("s2")).getOrThrow()
        repository.addSongToPlaylist(playlistId, song("s3")).getOrThrow()
        // Duplicate insert is ignored and does not change the order.
        repository.addSongToPlaylist(playlistId, song("s2")).getOrThrow()
        assertEquals(listOf("s1", "s2", "s3"), repository.playlistSongs(playlistId))

        // Reordering with a partial list keeps the omitted track at the end.
        repository.reorderPlaylist(playlistId, listOf("s3", "s1")).getOrThrow()
        assertEquals(listOf("s3", "s1", "s2"), repository.playlistSongs(playlistId))

        repository.renamePlaylist(playlistId, "  Morning  ").getOrThrow()
        assertTrue(repository.renamePlaylist(playlistId, " ").isFailure)
        val detail = repository.observePlaylistDetail(playlistId).first()!!
        assertEquals("Morning", detail.playlist.name)
        assertEquals(3, detail.playlist.trackCount)
        assertEquals(listOf("s3", "s1", "s2"), detail.songs.map { it.id })

        repository.removeSongFromPlaylist(playlistId, "s1").getOrThrow()
        assertEquals(listOf("s3", "s2"), repository.playlistSongs(playlistId))
    }

    @Test
    fun playlistArtworkIsManagedReplacedAndDeleted() = runTest(testDispatcher) {
        val playlistId = repository.createPlaylist("Mix").getOrThrow()
        repository.setPlaylistArtwork(playlistId, "content://picker/cover1").getOrThrow()
        val first = repository.observePlaylists().first().single().artworkUri!!
        assertEquals("content://picker/cover1", imageStore.files[first])

        repository.setPlaylistArtwork(playlistId, "content://picker/cover2").getOrThrow()
        val second = repository.observePlaylists().first().single().artworkUri!!
        assertTrue(first in imageStore.deleted)
        assertTrue(first !in imageStore.files)
        assertEquals("content://picker/cover2", imageStore.files[second])

        imageStore.failKinds = setOf(ImageKind.PLAYLIST)
        assertTrue(repository.setPlaylistArtwork(playlistId, "content://picker/cover3").isFailure)
        assertEquals(second, repository.observePlaylists().first().single().artworkUri)
        imageStore.failKinds = emptySet()

        repository.setPlaylistArtwork(playlistId, null).getOrThrow()
        assertNull(repository.observePlaylists().first().single().artworkUri)
        assertTrue(second in imageStore.deleted)

        repository.setPlaylistArtwork(playlistId, "content://picker/cover4").getOrThrow()
        val last = repository.observePlaylists().first().single().artworkUri!!
        repository.deletePlaylist(playlistId).getOrThrow()
        assertTrue(last in imageStore.deleted)
        assertTrue(repository.observePlaylists().first().isEmpty())
        assertTrue(database.playlistDao().getPlaylistSongs(playlistId).isEmpty())
    }

    @Test
    fun artworkSetterFailsForMissingPlaylist() = runTest(testDispatcher) {
        assertTrue(repository.setPlaylistArtwork(999L, "content://picker/cover").isFailure)
    }

    @Test
    fun recordPlayedPersistsHistoryAndRecentlyPlayed() = runTest(testDispatcher) {
        repository.recordPlayed(song("s1", "First")).getOrThrow()
        now = 2_000L
        repository.recordPlayed(song("s2", "Second")).getOrThrow()
        now = 3_000L
        repository.recordPlayed(song("s1", "First")).getOrThrow()

        val history = repository.observeHistory(10).first()
        assertEquals(listOf("s1", "s2", "s1"), history.map { it.song.id })
        assertEquals(listOf(3_000L, 2_000L, 1_000L), history.map { it.playedAt })
        assertEquals(listOf("s1", "s2"), repository.observeRecentlyPlayed(10).first().map { it.id })
        assertEquals(listOf("s1", "s2"), repository.observeHistory(2).first().map { it.song.id })
    }

    @Test
    fun searchHistoryDeduplicatesAndTrimsToLimit() = runTest(testDispatcher) {
        repository.addSearchQuery("  jazz  ").getOrThrow()
        now += 1
        repository.addSearchQuery("JAZZ").getOrThrow()
        assertEquals(listOf("JAZZ"), repository.observeSearchHistory().first().map { it.query })

        for (index in 0 until OmoConstants.MAX_SEARCH_HISTORY + 5) {
            now += 1
            repository.addSearchQuery("query $index").getOrThrow()
        }
        val trimmed = repository.observeSearchHistory(100).first()
        assertEquals(OmoConstants.MAX_SEARCH_HISTORY, trimmed.size)
        assertEquals("query ${OmoConstants.MAX_SEARCH_HISTORY + 4}", trimmed.first().query)

        repository.removeSearchQuery(trimmed.first().id).getOrThrow()
        assertEquals(OmoConstants.MAX_SEARCH_HISTORY - 1, repository.observeSearchHistory(100).first().size)

        repository.clearSearchHistory().getOrThrow()
        assertTrue(repository.observeSearchHistory().first().isEmpty())
    }

    private suspend fun LibraryRepositoryImpl.playlistSongs(playlistId: Long): List<String> =
        observePlaylistDetail(playlistId).first()?.songs?.map { it.id }.orEmpty()
}
