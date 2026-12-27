package com.omo.music.domain.repository

import com.omo.music.domain.model.ProfileUpdate
import com.omo.music.domain.model.UserProfile
import kotlinx.coroutines.flow.Flow

/**
 * Single local profile storage. Implementations are expected to be local-first (Room + managed files);
 * a future remote authentication/sync implementation can replace this interface without touching the UI.
 */
interface ProfileRepository {
    fun observeProfile(): Flow<UserProfile?>
    suspend fun getProfile(): UserProfile?
    suspend fun isUsernameAvailable(username: String): Boolean
    suspend fun createProfile(username: String, displayName: String? = null): Result<UserProfile>
    suspend fun updateProfile(update: ProfileUpdate): Result<UserProfile>
    suspend fun changeUsername(newUsername: String): Result<UserProfile>
    suspend fun clearProfile(): Result<Unit>

    /**
     * Signs out and wipes local user data: the profile, every library table and all managed images
     * (profile and playlist artwork). Used by the "Sign out and reset" action.
     */
    suspend fun resetProfile(): Result<Unit>

    suspend fun cleanupOrphanedImages()
}
