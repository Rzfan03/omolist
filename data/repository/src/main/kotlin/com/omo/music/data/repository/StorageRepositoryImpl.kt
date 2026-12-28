package com.omo.music.data.repository

import android.content.Context
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.OmoDatabase
import com.omo.music.domain.model.StorageSummary
import com.omo.music.domain.repository.StorageRepository
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Measures local cache, managed image and database files on disk, and clears only regenerable
 * cache data (temporary cache directory and cached metadata rows such as lyrics and home feed).
 */
class StorageRepositoryImpl(
    context: Context,
    private val database: OmoDatabase,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
) : StorageRepository {
    private val appContext = context.applicationContext

    override suspend fun summary(): StorageSummary = withContext(ioDispatcher) {
        val cache = measureDirectory(appContext.cacheDir)
        val imageDir = File(appContext.filesDir, "profile")
        val images = measureDirectory(imageDir)
        val dbFile = appContext.getDatabasePath(OmoConstants.DATABASE_NAME)
        val dbBytes = listOf(
            dbFile,
            File("${dbFile.path}-wal"),
            File("${dbFile.path}-shm"),
        ).sumOf { if (it.exists()) it.length() else 0L }
        val cachedCount = runCatching { database.cachedMetadataDao().count() }.getOrDefault(0)
        StorageSummary(
            cacheBytes = cache.first,
            cacheFileCount = cache.second,
            imageBytes = images.first,
            imageCount = images.second,
            databaseBytes = dbBytes,
            cachedMetadataCount = cachedCount,
        )
    }

    override suspend fun clearCache(): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            database.cachedMetadataDao().clear()
            deleteChildren(appContext.cacheDir)
        }
    }

    private fun measureDirectory(directory: File): Pair<Long, Int> {
        if (!directory.exists()) return 0L to 0
        var bytes = 0L
        var count = 0
        directory.walkTopDown().forEach { file ->
            if (file.isFile) {
                bytes += file.length()
                count += 1
            }
        }
        return bytes to count
    }

    private fun deleteChildren(directory: File) {
        if (!directory.exists()) return
        directory.listFiles()?.forEach { child ->
            runCatching { child.deleteRecursively() }
        }
    }
}
