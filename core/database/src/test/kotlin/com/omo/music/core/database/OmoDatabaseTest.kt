package com.omo.music.core.database

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class OmoDatabaseTest {
    private lateinit var database: OmoDatabase

    @Before
    fun setUp() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            OmoDatabase::class.java,
        ).allowMainThreadQueries().build()
    }

    @After
    fun tearDown() {
        database.close()
    }

    private fun song(id: String, title: String = "Title $id") = SongEntity(
        id = id,
        title = title,
        artist = "Artist",
        album = "Album",
        artworkUrl = null,
        duration = 200_000L,
        sourceId = id,
    )

    private fun profile(username: String) = UserProfileEntity(
        id = 1L,
        username = username,
        displayName = null,
        bio = null,
        avatarUri = null,
        bannerUri = null,
        createdAt = 1L,
        updatedAt = 1L,
    )

    @Test
    fun profileLookupIsCaseInsensitive() = runTest {
        database.userProfileDao().insert(profile("Nova"))
        assertEquals("Nova", database.userProfileDao().findByUsername("nova")?.username)
        assertEquals("Nova", database.userProfileDao().findByUsername("NOVA")?.username)
        assertNull(database.userProfileDao().findByUsername("other"))
        assertEquals(1, database.userProfileDao().countProfiles())
    }

    @Test
    fun deletingPlaylistCascadesTrackReferences() = runTest {
        val playlistId = database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = null, createdAt = 1L, updatedAt = 1L)
        )
        database.songDao().upsertAll(listOf(song("s1"), song("s2")))
        database.playlistDao().insertSong(PlaylistSongEntity(playlistId, "s1", 0))
        database.playlistDao().insertSong(PlaylistSongEntity(playlistId, "s2", 1))

        database.playlistDao().delete(playlistId)

        assertTrue(database.playlistDao().getPlaylistSongs(playlistId).isEmpty())
        // Songs themselves remain available for favorites, history and other playlists.
        assertEquals("s1", database.songDao().getById("s1")?.id)
    }

    @Test
    fun duplicatePlaylistInsertIsIgnored() = runTest {
        val playlistId = database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = null, createdAt = 1L, updatedAt = 1L)
        )
        database.songDao().upsert(song("s1"))
        val first = database.playlistDao().insertSong(PlaylistSongEntity(playlistId, "s1", 0))
        val second = database.playlistDao().insertSong(PlaylistSongEntity(playlistId, "s1", 1))

        assertTrue(first != -1L)
        assertEquals(-1L, second)
        assertEquals(1, database.playlistDao().getPlaylistSongs(playlistId).size)
    }

    @Test
    fun playlistSongsFollowPositionOrderAndCount() = runTest {
        val playlistId = database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = null, createdAt = 1L, updatedAt = 1L)
        )
        database.songDao().upsertAll(listOf(song("s1"), song("s2"), song("s3")))
        database.playlistDao().insertSongs(
            listOf(
                PlaylistSongEntity(playlistId, "s3", 0),
                PlaylistSongEntity(playlistId, "s1", 1),
                PlaylistSongEntity(playlistId, "s2", 2),
            )
        )

        val ordered = database.playlistDao().observeSongs(playlistId).first().map { it.id }
        assertEquals(listOf("s3", "s1", "s2"), ordered)
        assertEquals(3, database.playlistDao().nextPosition(playlistId))
        assertEquals(3, database.playlistDao().observePlaylists().first().single().trackCount)
    }

    @Test
    fun favoritesAreUniquePerSongAndSortedNewestFirst() = runTest {
        database.songDao().upsertAll(listOf(song("s1"), song("s2")))
        database.favoriteDao().insert(FavoriteEntity(songId = "s1", createdAt = 10L))
        database.favoriteDao().insert(FavoriteEntity(songId = "s1", createdAt = 20L))
        database.favoriteDao().insert(FavoriteEntity(songId = "s2", createdAt = 30L))

        val songs = database.favoriteDao().observeFavoriteSongs().first().map { it.id }
        assertEquals(listOf("s2", "s1"), songs)
    }

    @Test
    fun historyRowsJoinSongsAndLimitToMostRecent() = runTest {
        database.songDao().upsertAll(listOf(song("s1"), song("s2")))
        database.historyDao().insert(ListeningHistoryEntity(songId = "s1", playedAt = 100L))
        database.historyDao().insert(ListeningHistoryEntity(songId = "s2", playedAt = 200L))
        database.historyDao().insert(ListeningHistoryEntity(songId = "s1", playedAt = 300L))

        val rows = database.historyDao().observeHistory(2).first()
        assertEquals(2, rows.size)
        assertEquals("s1", rows[0].song.id)
        assertEquals(300L, rows[0].playedAt)
        val recent = database.historyDao().observeRecentlyPlayed(10).first().map { it.id }
        assertEquals(listOf("s1", "s2"), recent)
    }

    @Test
    fun searchHistoryDeletesCaseInsensitivelyAndById() = runTest {
        val firstId = database.searchHistoryDao().insert(SearchHistoryEntity(query = "jazz", searchedAt = 10L))
        // The repository removes a previous spelling before inserting the new query.
        database.searchHistoryDao().deleteByQuery("Jazz")
        database.searchHistoryDao().insert(SearchHistoryEntity(query = "Jazz", searchedAt = 20L))
        val recent = database.searchHistoryDao().observeRecent(10).first()
        assertEquals(1, recent.size)
        assertEquals("Jazz", recent.single().query)

        val ids = database.searchHistoryDao().getAllIdsNewestFirst()
        database.searchHistoryDao().deleteByIds(listOf(ids.first(), firstId).distinct())
        assertTrue(database.searchHistoryDao().observeRecent(10).first().isEmpty())
    }

    @Test
    fun songUpsertPreservesFavoritesPlaylistsAndHistory() = runTest {
        val playlistId = database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = null, createdAt = 1L, updatedAt = 1L)
        )
        database.songDao().upsert(song("s1", "Old title"))
        database.playlistDao().insertSong(PlaylistSongEntity(playlistId, "s1", 0))
        database.favoriteDao().insert(FavoriteEntity(songId = "s1", createdAt = 10L))
        database.historyDao().insert(ListeningHistoryEntity(songId = "s1", playedAt = 20L))

        // Seeing the same song again updates its metadata without cascading through child tables.
        database.songDao().upsert(song("s1", "New title"))

        assertEquals("New title", database.songDao().getById("s1")?.title)
        assertEquals(listOf("s1"), database.playlistDao().getPlaylistSongs(playlistId).map { it.songId })
        assertEquals(listOf("s1"), database.favoriteDao().observeFavoriteSongs().first().map { it.id })
        assertEquals(listOf("s1"), database.historyDao().observeHistory(10).first().map { it.song.id })
    }

    @Test
    fun cachedMetadataCanBePrunedByExpiry() = runTest {
        database.cachedMetadataDao().upsert(
            CachedMetadataEntity(sourceId = "expired", metadata = "{}", cachedAt = 1L, expiresAt = 10L)
        )
        database.cachedMetadataDao().upsert(
            CachedMetadataEntity(sourceId = "fresh", metadata = "{}", cachedAt = 1L, expiresAt = 100L)
        )
        database.cachedMetadataDao().deleteExpired(50L)

        assertNull(database.cachedMetadataDao().get("expired"))
        assertEquals("{}", database.cachedMetadataDao().get("fresh")?.metadata)
    }

    @Test
    fun migrationListCoversVersionOneToThree() {
        assertEquals(3, com.omo.music.core.common.OmoConstants.DATABASE_VERSION)
        assertEquals(2, DatabaseMigrations.ALL.size)
    }

    @Test
    fun queueStatePersistsOrderCurrentTrackAndPlaybackPosition() = runTest {
        database.songDao().upsertAll(listOf(song("s1"), song("s2"), song("s3")))
        database.queueDao().insertItems(
            listOf(
                QueueItemEntity(position = 0, songId = "s3"),
                QueueItemEntity(position = 1, songId = "s1"),
                QueueItemEntity(position = 2, songId = "s1"),
            )
        )
        database.queueDao().upsertState(
            QueueStateEntity(
                currentIndex = 1,
                positionMs = 42_000L,
                shuffleEnabled = true,
                repeatMode = "ALL",
                updatedAt = 100L,
            )
        )
        val state = database.queueDao().getState()!!
        assertEquals(1, state.currentIndex)
        assertEquals(42_000L, state.positionMs)
        assertTrue(state.shuffleEnabled)
        assertEquals("ALL", state.repeatMode)
        assertEquals(listOf("s3", "s1", "s1"), database.queueDao().getSongs().map { it.id })

        database.queueDao().clearItems()
        database.queueDao().clearState()
        assertNull(database.queueDao().getState())
    }
}
