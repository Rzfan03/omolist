package com.omo.music.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.omo.music.core.common.OmoConstants
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.AudioQuality
import com.omo.music.domain.model.ThemeMode
import com.omo.music.domain.repository.SettingsRepository
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

private val Context.omoDataStore: DataStore<Preferences> by preferencesDataStore(name = OmoConstants.DATASTORE_NAME)

fun createPreferencesRepository(context: Context): SettingsRepository =
    PreferencesRepositoryImpl(context.applicationContext.omoDataStore)

class PreferencesRepositoryImpl(
    private val dataStore: DataStore<Preferences>,
) : SettingsRepository {
    private object Keys {
        val themeMode = stringPreferencesKey("theme_mode")
        val blurEnabled = booleanPreferencesKey("blur_enabled")
        val blurRadius = floatPreferencesKey("blur_radius")
        val reducedTransparency = booleanPreferencesKey("reduced_transparency")
        val reducedMotion = booleanPreferencesKey("reduced_motion")
        val dynamicArtworkBackground = booleanPreferencesKey("dynamic_artwork_background")
        val audioQuality = stringPreferencesKey("audio_quality")
    }

    override val settings: Flow<AppSettings> = dataStore.data
        .catch { error ->
            if (error is IOException) emit(emptyPreferences()) else throw error
        }
        .map { prefs -> prefs.toSettings() }

    private fun Preferences.toSettings(): AppSettings {
        val defaults = AppSettings()
        return AppSettings(
            themeMode = enumOrDefault(this[Keys.themeMode], defaults.themeMode),
            blurEnabled = this[Keys.blurEnabled] ?: defaults.blurEnabled,
            blurRadius = (this[Keys.blurRadius] ?: defaults.blurRadius).coerceIn(MIN_BLUR_RADIUS, MAX_BLUR_RADIUS),
            reducedTransparency = this[Keys.reducedTransparency] ?: defaults.reducedTransparency,
            reducedMotion = this[Keys.reducedMotion] ?: defaults.reducedMotion,
            dynamicArtworkBackground = this[Keys.dynamicArtworkBackground] ?: defaults.dynamicArtworkBackground,
            audioQuality = enumOrDefault(this[Keys.audioQuality], defaults.audioQuality),
        )
    }

    private inline fun <reified T : Enum<T>> enumOrDefault(raw: String?, default: T): T =
        runCatching { enumValueOf<T>(raw ?: "") }.getOrDefault(default)

    override suspend fun setThemeMode(mode: ThemeMode) {
        dataStore.edit { it[Keys.themeMode] = mode.name }
    }

    override suspend fun setBlurEnabled(enabled: Boolean) {
        dataStore.edit { it[Keys.blurEnabled] = enabled }
    }

    override suspend fun setBlurRadius(radius: Float) {
        dataStore.edit { it[Keys.blurRadius] = radius.coerceIn(MIN_BLUR_RADIUS, MAX_BLUR_RADIUS) }
    }

    override suspend fun setReducedTransparency(enabled: Boolean) {
        dataStore.edit { it[Keys.reducedTransparency] = enabled }
    }

    override suspend fun setReducedMotion(enabled: Boolean) {
        dataStore.edit { it[Keys.reducedMotion] = enabled }
    }

    override suspend fun setDynamicArtworkBackground(enabled: Boolean) {
        dataStore.edit { it[Keys.dynamicArtworkBackground] = enabled }
    }

    override suspend fun setAudioQuality(quality: AudioQuality) {
        dataStore.edit { it[Keys.audioQuality] = quality.name }
    }

    companion object {
        const val MIN_BLUR_RADIUS = 0f
        const val MAX_BLUR_RADIUS = 40f
    }
}
