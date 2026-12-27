package com.omo.music.domain.repository

import com.omo.music.domain.model.ImageKind

/**
 * Stores profile images as app-managed files. Only image references (file URIs) are kept in Room.
 */
interface ImageStore {
    /** Copies [sourceUri] into managed storage and returns the managed file URI. */
    suspend fun save(kind: ImageKind, sourceUri: String): Result<String>

    /** Deletes a single managed image. Safe to call with null or non-managed values. */
    suspend fun delete(managedUri: String?)

    /** Removes managed files that are not referenced by [keep]. */
    suspend fun cleanupOrphans(keep: Set<String>)
}
