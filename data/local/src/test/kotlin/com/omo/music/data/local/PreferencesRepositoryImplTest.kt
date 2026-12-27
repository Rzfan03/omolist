package com.omo.music.data.local

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.AudioQuality
import com.omo.music.domain.model.ThemeMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File
import java.nio.file.Files

@OptIn(ExperimentalCoroutinesApi::class)
class PreferencesRepositoryImplTest {
    @Test
    fun defaultsThenPersistsEveryPreference() = runTest {
        val directory = Files.createTempDirectory("omo-prefs").toFile()
        val scope = CoroutineScope(UnconfinedTestDispatcher(testScheduler) + Job())
        try {
            val dataStore = PreferenceDataStoreFactory.create(
                scope = scope,
                produceFile = { File(directory, "settings.preferences_pb") },
            )
            val repository = PreferencesRepositoryImpl(dataStore)
            assertEquals(AppSettings(), repository.settings.first())

            repository.setThemeMode(ThemeMode.LIGHT)
            repository.setBlurEnabled(false)
            repository.setBlurRadius(12f)
            repository.setReducedTransparency(true)
            repository.setReducedMotion(true)
            repository.setDynamicArtworkBackground(false)
            repository.setAudioQuality(AudioQuality.LOW)

            val updated = repository.settings.first()
            assertEquals(ThemeMode.LIGHT, updated.themeMode)
            assertEquals(false, updated.blurEnabled)
            assertEquals(12f, updated.blurRadius)
            assertEquals(true, updated.reducedTransparency)
            assertEquals(true, updated.reducedMotion)
            assertEquals(false, updated.dynamicArtworkBackground)
            assertEquals(AudioQuality.LOW, updated.audioQuality)

            repository.setBlurRadius(999f)
            assertEquals(40f, repository.settings.first().blurRadius)
            repository.setBlurRadius(-10f)
            assertEquals(0f, repository.settings.first().blurRadius)

            repository.setThemeMode(ThemeMode.SYSTEM)
            repository.setAudioQuality(AudioQuality.MAX)
            assertEquals(ThemeMode.SYSTEM, repository.settings.first().themeMode)
            assertEquals(AudioQuality.MAX, repository.settings.first().audioQuality)
        } finally {
            scope.cancel()
            directory.deleteRecursively()
        }
    }
}
