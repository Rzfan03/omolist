package com.omo.music.data.repository

import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.repository.ImageStore

/** In-memory image store that models staged saves, deletions, and failure injection. */
class FakeImageStore : ImageStore {
    val files = mutableMapOf<String, String>()
    val deleted = mutableListOf<String>()
    var failKinds: Set<ImageKind> = emptySet()
    private var counter = 0

    override suspend fun save(kind: ImageKind, sourceUri: String): Result<String> {
        if (kind in failKinds) {
            return Result.failure(IllegalArgumentException("Could not read the selected image"))
        }
        counter += 1
        val managed = "file:///managed/${kind.name.lowercase()}_$counter"
        files[managed] = sourceUri
        return Result.success(managed)
    }

    override suspend fun delete(managedUri: String?) {
        if (managedUri == null) return
        deleted.add(managedUri)
        files.remove(managedUri)
    }

    override suspend fun cleanupOrphans(keep: Set<String>) {
        val removed = files.keys.filterNot { it in keep }
        deleted.addAll(removed)
        files.keys.retainAll(keep)
    }
}
