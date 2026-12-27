package com.omo.music.data.repository

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.omo.music.core.database.OmoDatabase
import com.omo.music.core.database.PlaylistEntity
import com.omo.music.domain.model.ImageChange
import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.model.ProfileUpdate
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
class ProfileRepositoryImplTest {
    private lateinit var database: OmoDatabase
    private lateinit var imageStore: FakeImageStore
    private lateinit var repository: ProfileRepositoryImpl
    private var now = 1_000L
    private var extraKeep: Set<String> = emptySet()
    private var resetCalls = 0

    @Before
    fun setUp() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            OmoDatabase::class.java,
        ).allowMainThreadQueries().build()
        imageStore = FakeImageStore()
        repository = ProfileRepositoryImpl(
            dao = database.userProfileDao(),
            imageStore = imageStore,
            ioDispatcher = UnconfinedTestDispatcher(),
            clock = { now },
            additionalKeepUris = { extraKeep },
            resetRemainingTables = {
                resetCalls += 1
                database.clearAllTables()
            },
        )
    }

    @After
    fun tearDown() {
        database.close()
    }

    @Test
    fun createProfileValidatesUsernameAndPersists() = runTest {
        val created = repository.createProfile("  Nova_01  ").getOrThrow()
        assertEquals("Nova_01", created.username)
        assertEquals("Nova_01", created.preferredName)
        assertEquals("Nova_01", repository.getProfile()?.username)
        assertEquals("Nova_01", repository.observeProfile().first()?.username)

        // Invalid and duplicate usernames fail without touching the stored profile.
        assertTrue(repository.createProfile("ab").isFailure)
        assertTrue(repository.createProfile("nova_01").isFailure)
        assertTrue(repository.createProfile("second").isFailure)
        assertEquals("Nova_01", repository.getProfile()?.username)
        assertFalse(repository.isUsernameAvailable("nova_01"))
    }

    @Test
    fun updateProfileStagesImagesThenDeletesReplacedFiles() = runTest {
        repository.createProfile("nova")

        val first = repository.updateProfile(
            ProfileUpdate(
                displayName = "  Nova  ",
                bio = "  ambient and jazz  ",
                avatarChange = ImageChange.Replace("content://picker/avatar1"),
                bannerChange = ImageChange.Replace("content://picker/banner.gif"),
            )
        ).getOrThrow()
        assertEquals("Nova", first.displayName)
        assertEquals("ambient and jazz", first.bio)
        val firstAvatar = first.avatarUri!!
        val firstBanner = first.bannerUri!!
        assertTrue(firstAvatar in imageStore.files)
        assertEquals("content://picker/avatar1", imageStore.files[firstAvatar])
        assertTrue(firstBanner in imageStore.files)

        val second = repository.updateProfile(
            ProfileUpdate(
                displayName = "",
                bio = null,
                avatarChange = ImageChange.Replace("content://picker/avatar2"),
                bannerChange = ImageChange.Remove,
            )
        ).getOrThrow()
        assertEquals(null, second.displayName)
        assertEquals(null, second.bio)
        assertEquals(null, second.bannerUri)
        assertNotNull(second.avatarUri)
        assertTrue(firstAvatar in imageStore.deleted)
        assertTrue(firstBanner in imageStore.deleted)
        assertTrue(firstBanner !in imageStore.files)
        assertTrue(second.avatarUri!! in imageStore.files)
    }

    @Test
    fun failedImageStageKeepsExistingProfileAndOldFiles() = runTest {
        repository.createProfile("nova")
        val initial = repository.updateProfile(
            ProfileUpdate(
                displayName = "Nova",
                bio = null,
                avatarChange = ImageChange.Replace("content://picker/avatar1"),
                bannerChange = ImageChange.Replace("content://picker/banner1"),
            )
        ).getOrThrow()
        val oldAvatar = initial.avatarUri!!
        val oldBanner = initial.bannerUri!!
        val filesBefore = imageStore.files.toMap()

        imageStore.failKinds = setOf(ImageKind.BANNER)
        val failed = repository.updateProfile(
            ProfileUpdate(
                displayName = "Changed",
                bio = "Should not persist",
                avatarChange = ImageChange.Replace("content://picker/avatar2"),
                bannerChange = ImageChange.Replace("content://picker/banner2"),
            )
        )
        assertTrue(failed.isFailure)

        val stored = repository.getProfile()!!
        assertEquals("Nova", stored.displayName)
        assertEquals(null, stored.bio)
        assertEquals(oldAvatar, stored.avatarUri)
        assertEquals(oldBanner, stored.bannerUri)
        assertEquals(filesBefore.keys, imageStore.files.keys)
        assertTrue(oldAvatar in imageStore.files)
        assertTrue(oldBanner in imageStore.files)
        // The staged avatar from the failed attempt must be rolled back.
        assertEquals(2, imageStore.files.size)
    }

    @Test
    fun changeUsernameEnforcesValidationAndCaseInsensitiveUniqueness() = runTest {
        repository.createProfile("nova")
        assertTrue(repository.changeUsername("no").isFailure)
        val updated = repository.changeUsername("  NOVA_2  ").getOrThrow()
        assertEquals("NOVA_2", updated.username)
        assertEquals("NOVA_2", repository.getProfile()?.username)

        // Same profile can change letter case without tripping the uniqueness check.
        val recased = repository.changeUsername("Nova_2").getOrThrow()
        assertEquals("Nova_2", recased.username)
    }

    @Test
    fun cleanupOrphansKeepsProfileImagesAndPlaylistArtwork() = runTest {
        repository.createProfile("nova")
        val profile = repository.updateProfile(
            ProfileUpdate(
                displayName = null,
                bio = null,
                avatarChange = ImageChange.Replace("content://picker/avatar"),
                bannerChange = ImageChange.Replace("content://picker/banner"),
            )
        ).getOrThrow()
        val orphan = imageStore.save(ImageKind.PLAYLIST, "content://picker/orphan").getOrThrow()
        val referenced = imageStore.save(ImageKind.PLAYLIST, "content://picker/playlist").getOrThrow()
        extraKeep = setOf(referenced)

        repository.cleanupOrphanedImages()

        assertTrue(profile.avatarUri!! in imageStore.files)
        assertTrue(profile.bannerUri!! in imageStore.files)
        assertTrue(referenced in imageStore.files)
        assertTrue(orphan !in imageStore.files)
    }

    @Test
    fun resetProfileClearsLibraryTablesAndAllImages() = runTest {
        repository.createProfile("nova")
        repository.updateProfile(
            ProfileUpdate(
                displayName = null,
                bio = null,
                avatarChange = ImageChange.Replace("content://picker/avatar"),
                bannerChange = ImageChange.Replace("content://picker/banner"),
            )
        ).getOrThrow()
        database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = null, createdAt = 1L, updatedAt = 1L)
        )
        imageStore.save(ImageKind.PLAYLIST, "content://picker/playlist").getOrThrow()

        repository.resetProfile().getOrThrow()

        assertEquals(1, resetCalls)
        assertNull(repository.getProfile())
        assertTrue(database.playlistDao().observePlaylists().first().isEmpty())
        assertTrue(imageStore.files.isEmpty())
    }

    @Test
    fun clearProfileRemovesProfileOnly() = runTest {
        repository.createProfile("nova")
        repository.updateProfile(
            ProfileUpdate(
                displayName = null,
                bio = null,
                avatarChange = ImageChange.Replace("content://picker/avatar"),
                bannerChange = ImageChange.Keep,
            )
        ).getOrThrow()
        val playlistArt = imageStore.save(ImageKind.PLAYLIST, "content://picker/playlist").getOrThrow()
        database.playlistDao().insert(
            PlaylistEntity(name = "Mix", artworkUri = playlistArt, createdAt = 1L, updatedAt = 1L)
        )

        repository.clearProfile().getOrThrow()

        assertNull(repository.getProfile())
        assertEquals(1, database.playlistDao().observePlaylists().first().size)
        assertTrue(playlistArt in imageStore.files)
        assertEquals(1, imageStore.files.size)
        assertEquals(0, resetCalls)
    }
}
