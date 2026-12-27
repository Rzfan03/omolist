package com.omo.music.data.repository

import androidx.room.withTransaction
import com.omo.music.core.database.OmoDatabase
import com.omo.music.core.database.QueueItemEntity
import com.omo.music.core.database.QueueStateEntity
import com.omo.music.core.database.toDomain
import com.omo.music.core.database.toEntity
import com.omo.music.domain.model.QueueSnapshot
import com.omo.music.domain.repository.QueueRepository
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Room-backed queue persistence. Queue songs are upserted into the shared songs table and the
 * ordered queue entries live in queue_items so duplicate tracks are preserved by position.
 */
class QueueRepositoryImpl(
    private val database: OmoDatabase,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val clock: () -> Long = System::currentTimeMillis,
) : QueueRepository {
    private val queueDao get() = database.queueDao()
    private val songDao get() = database.songDao()

    override suspend fun loadQueue(): QueueSnapshot? = withContext(ioDispatcher) {
        val state = queueDao.getState() ?: return@withContext null
        val songs = queueDao.getSongs().map { it.toDomain() }
        if (songs.isEmpty()) return@withContext null
        QueueSnapshot(
            songs = songs,
            currentIndex = state.currentIndex.coerceIn(0, songs.lastIndex),
            positionMs = state.positionMs.coerceAtLeast(0L),
            shuffleEnabled = state.shuffleEnabled,
            repeatMode = state.repeatMode,
            updatedAt = state.updatedAt,
        )
    }

    override suspend fun saveQueue(snapshot: QueueSnapshot) = withContext(ioDispatcher) {
        if (snapshot.songs.isEmpty()) {
            clearQueue()
            return@withContext
        }
        database.withTransaction {
            songDao.upsertAll(snapshot.songs.distinctBy { it.id }.map { it.toEntity() })
            queueDao.clearItems()
            queueDao.insertItems(
                snapshot.songs.mapIndexed { index, song ->
                    QueueItemEntity(position = index, songId = song.id)
                }
            )
            queueDao.upsertState(
                QueueStateEntity(
                    currentIndex = snapshot.currentIndex.coerceIn(0, snapshot.songs.lastIndex),
                    positionMs = snapshot.positionMs.coerceAtLeast(0L),
                    shuffleEnabled = snapshot.shuffleEnabled,
                    repeatMode = snapshot.repeatMode,
                    updatedAt = snapshot.updatedAt.takeIf { it > 0L } ?: clock(),
                )
            )
        }
    }

    override suspend fun clearQueue() = withContext(ioDispatcher) {
        database.withTransaction {
            queueDao.clearItems()
            queueDao.clearState()
        }
    }
}
