package com.omo.music.data.repository

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.omo.music.core.database.OmoDatabase
import com.omo.music.domain.model.QueueSnapshot
import com.omo.music.domain.model.Song
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
class QueueRepositoryImplTest {
    private lateinit var database: OmoDatabase
    private lateinit var repository: QueueRepositoryImpl
    private val testDispatcher = UnconfinedTestDispatcher()

    @Before
    fun setUp() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            OmoDatabase::class.java,
        ).allowMainThreadQueries().build()
        repository = QueueRepositoryImpl(
            database = database,
            ioDispatcher = testDispatcher,
            clock = { 5_000L },
        )
    }

    @After
    fun tearDown() {
        database.close()
    }

    private fun song(id: String) = Song(
        id = id,
        title = "Title $id",
        artist = "Artist",
        album = "Album",
        duration = 180_000L,
        sourceId = id,
    )

    @Test
    fun queueRoundTripsWithDuplicatesOrderAndPlaybackState() = runTest(testDispatcher) {
        assertNull(repository.loadQueue())

        repository.saveQueue(
            QueueSnapshot(
                songs = listOf(song("s2"), song("s1"), song("s2")),
                currentIndex = 2,
                positionMs = 42_000L,
                shuffleEnabled = true,
                repeatMode = "ALL",
            )
        )

        val loaded = repository.loadQueue()!!
        assertEquals(listOf("s2", "s1", "s2"), loaded.songs.map { it.id })
        assertEquals(2, loaded.currentIndex)
        assertEquals(42_000L, loaded.positionMs)
        assertTrue(loaded.shuffleEnabled)
        assertEquals("ALL", loaded.repeatMode)
        assertEquals(5_000L, loaded.updatedAt)
    }

    @Test
    fun clearQueueRemovesPersistedItemsAndKeepsSongs() = runTest(testDispatcher) {
        repository.saveQueue(
            QueueSnapshot(songs = listOf(song("s1")), currentIndex = 0, positionMs = 10L)
        )
        repository.clearQueue()

        assertNull(repository.loadQueue())
        assertEquals("s1", database.songDao().getById("s1")?.id)
        assertTrue(database.queueDao().getSongs().isEmpty())
    }

    @Test
    fun emptySnapshotClearsPreviousQueue() = runTest(testDispatcher) {
        repository.saveQueue(QueueSnapshot(songs = listOf(song("s1"))))
        repository.saveQueue(QueueSnapshot(songs = emptyList()))

        assertNull(repository.loadQueue())
        assertFalse(database.queueDao().getSongs().isNotEmpty())
    }

    @Test
    fun outOfRangeIndexIsClampedOnLoad() = runTest(testDispatcher) {
        repository.saveQueue(
            QueueSnapshot(songs = listOf(song("s1"), song("s2")), currentIndex = 9)
        )
        val loaded = repository.loadQueue()!!
        assertEquals(1, loaded.currentIndex)
    }
}
