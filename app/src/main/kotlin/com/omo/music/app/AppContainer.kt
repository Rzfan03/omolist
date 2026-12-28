package com.omo.music.app

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import com.omo.music.core.database.OmoDatabase
import com.omo.music.core.network.AndroidNetworkMonitor
import com.omo.music.core.network.NetworkMonitor
import com.omo.music.core.playback.PlaybackConnection
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.data.local.ProfileImageStore
import com.omo.music.data.local.createPreferencesRepository
import com.omo.music.data.remote.MusicRepositoryImpl
import com.omo.music.data.repository.LibraryRepositoryImpl
import com.omo.music.data.repository.ProfileRepositoryImpl
import com.omo.music.data.repository.QueueRepositoryImpl
import com.omo.music.data.repository.StorageRepositoryImpl
import com.omo.music.domain.repository.ImageStore
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.MusicProvider
import com.omo.music.domain.repository.ProfileRepository
import com.omo.music.domain.repository.QueueRepository
import com.omo.music.domain.repository.SettingsRepository
import com.omo.music.domain.repository.StorageRepository
import com.omo.music.provider.youtube.YouTubeMusicProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/**
 * Manual dependency graph. One instance lives in [OmoApplication]; everything is wired with
 * constructor injection so tests can build repositories against in-memory doubles.
 */
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val database: OmoDatabase = OmoDatabase.create(appContext)
    val imageStore: ImageStore = ProfileImageStore(appContext)
    val settingsRepository: SettingsRepository = createPreferencesRepository(appContext)
    val networkMonitor: NetworkMonitor = AndroidNetworkMonitor(appContext)

    val musicProvider: MusicProvider = YouTubeMusicProvider()
    val musicRepository: MusicRepositoryImpl = MusicRepositoryImpl(musicProvider, database)
    val libraryRepository: LibraryRepository = LibraryRepositoryImpl(database, imageStore)
    val queueRepository: QueueRepository = QueueRepositoryImpl(database)
    val storageRepository: StorageRepository = StorageRepositoryImpl(appContext, database)
    val profileRepository: ProfileRepository = ProfileRepositoryImpl(
        dao = database.userProfileDao(),
        imageStore = imageStore,
        additionalKeepUris = { database.playlistDao().getAllArtworkUris().toSet() },
        resetRemainingTables = { database.clearAllTables() },
    )

    /** Weak devices (low-RAM flag) skip backdrop blur even when the setting is on. */
    val isLowRamDevice: Boolean =
        appContext.getSystemService(ActivityManager::class.java)?.isLowRamDevice == true
    val blurSupported: Boolean = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !isLowRamDevice

    val playback: PlaybackManager = PlaybackConnection(appContext, queueRepository, settingsRepository)
    val appScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
}
