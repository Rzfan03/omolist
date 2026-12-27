package com.omo.music.data.repository

import com.omo.music.core.common.OmoConstants
import com.omo.music.core.database.UserProfileDao
import com.omo.music.core.database.UserProfileEntity
import com.omo.music.core.database.toDomain
import com.omo.music.core.database.toEntity
import com.omo.music.domain.model.ImageChange
import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.model.ProfileUpdate
import com.omo.music.domain.model.UserProfile
import com.omo.music.domain.repository.ImageStore
import com.omo.music.domain.repository.ProfileRepository
import com.omo.music.domain.usecase.UsernameValidation
import com.omo.music.domain.usecase.UsernameValidator
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

class ProfileRepositoryImpl(
    private val dao: UserProfileDao,
    private val imageStore: ImageStore,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val clock: () -> Long = System::currentTimeMillis,
    private val additionalKeepUris: suspend () -> Set<String> = { emptySet() },
    /** Clears every remaining local table (library, history, cache) during [resetProfile]. */
    private val resetRemainingTables: suspend () -> Unit = {},
) : ProfileRepository {

    override fun observeProfile(): Flow<UserProfile?> =
        dao.observeProfile().map { it?.toDomain() }.flowOn(ioDispatcher)

    override suspend fun getProfile(): UserProfile? = withContext(ioDispatcher) {
        dao.getProfile()?.toDomain()
    }

    override suspend fun isUsernameAvailable(username: String): Boolean = withContext(ioDispatcher) {
        val validation = UsernameValidator.validate(username)
        if (validation !is UsernameValidation.Valid) return@withContext false
        dao.countProfiles() == 0 && dao.findByUsername(validation.username) == null
    }

    override suspend fun createProfile(username: String, displayName: String?): Result<UserProfile> =
        withContext(ioDispatcher) {
            runCatching {
                val normalized = validatedUsername(username)
                if (dao.countProfiles() > 0) {
                    throw IllegalStateException("A local profile already exists on this device")
                }
                if (dao.findByUsername(normalized) != null) {
                    throw IllegalStateException("That username is already taken")
                }
                val now = clock()
                val entity = UserProfileEntity(
                    id = UserProfile.DEFAULT_PROFILE_ID,
                    username = normalized,
                    displayName = displayName.clean(40),
                    bio = null,
                    avatarUri = null,
                    bannerUri = null,
                    createdAt = now,
                    updatedAt = now,
                )
                dao.insert(entity)
                entity.toDomain()
            }
        }

    override suspend fun updateProfile(update: ProfileUpdate): Result<UserProfile> =
        withContext(ioDispatcher) {
            runCatching {
                val current = dao.getProfile()?.toDomain()
                    ?: throw IllegalStateException("No local profile found")
                val cleanName = update.displayName.clean(OmoConstants.MAX_DISPLAY_NAME_LENGTH)
                val cleanBio = update.bio.clean(OmoConstants.MAX_BIO_LENGTH)

                // Phase 1: stage every new image before touching the database or old files.
                // If any copy fails the staged files are removed and the profile stays untouched.
                val staged = mutableListOf<String>()
                val avatarUri: String?
                val bannerUri: String?
                try {
                    avatarUri = stageChange(current.avatarUri, ImageKind.AVATAR, update.avatarChange, staged)
                    bannerUri = stageChange(current.bannerUri, ImageKind.BANNER, update.bannerChange, staged)
                    val updated = current.copy(
                        displayName = cleanName,
                        bio = cleanBio,
                        avatarUri = avatarUri,
                        bannerUri = bannerUri,
                        updatedAt = clock(),
                    )
                    dao.update(updated.toEntity())
                } catch (error: Throwable) {
                    staged.forEach { runCatching { imageStore.delete(it) } }
                    throw error
                }

                // Phase 2: database now points at the new files; obsolete files can be removed safely.
                if (update.avatarChange !is ImageChange.Keep && current.avatarUri != null) {
                    runCatching { imageStore.delete(current.avatarUri) }
                }
                if (update.bannerChange !is ImageChange.Keep && current.bannerUri != null) {
                    runCatching { imageStore.delete(current.bannerUri) }
                }
                (dao.getProfile() ?: error("Profile disappeared after update")).toDomain()
            }
        }

    private suspend fun stageChange(
        currentUri: String?,
        kind: ImageKind,
        change: ImageChange,
        staged: MutableList<String>,
    ): String? = when (change) {
        ImageChange.Keep -> currentUri
        ImageChange.Remove -> null
        is ImageChange.Replace -> {
            val saved = imageStore.save(kind, change.sourceUri).getOrElse { throw it }
            staged.add(saved)
            saved
        }
    }

    override suspend fun changeUsername(newUsername: String): Result<UserProfile> =
        withContext(ioDispatcher) {
            runCatching {
                val current = dao.getProfile()?.toDomain()
                    ?: throw IllegalStateException("No local profile found")
                val normalized = validatedUsername(newUsername)
                val existing = dao.findByUsername(normalized)
                if (existing != null && existing.id != current.id) {
                    throw IllegalStateException("That username is already taken")
                }
                val updated = current.copy(username = normalized, updatedAt = clock())
                dao.update(updated.toEntity())
                updated
            }
        }

    override suspend fun clearProfile(): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            val current = dao.getProfile()?.toDomain()
            dao.deleteAll()
            imageStore.delete(current?.avatarUri)
            imageStore.delete(current?.bannerUri)
        }
    }

    override suspend fun resetProfile(): Result<Unit> = withContext(ioDispatcher) {
        runCatching {
            resetRemainingTables()
            dao.deleteAll()
            imageStore.cleanupOrphans(emptySet())
        }
    }

    override suspend fun cleanupOrphanedImages() {
        withContext(ioDispatcher) {
            val current = dao.getProfile()?.toDomain()
            val keep = buildSet {
                current?.avatarUri?.let(::add)
                current?.bannerUri?.let(::add)
                addAll(additionalKeepUris())
            }
            imageStore.cleanupOrphans(keep)
        }
    }

    private fun validatedUsername(raw: String): String = when (val validation = UsernameValidator.validate(raw)) {
        is UsernameValidation.Valid -> validation.username
        is UsernameValidation.Invalid -> throw IllegalArgumentException(validation.message)
    }

    private fun String?.clean(maxLength: Int): String? =
        this?.trim()?.takeIf { it.isNotEmpty() }?.take(maxLength)
}
