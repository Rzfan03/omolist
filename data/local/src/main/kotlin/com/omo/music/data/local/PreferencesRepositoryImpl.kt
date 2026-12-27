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
import com.omo.music.domain.model.LyricsFontWeight
import com.omo.music.domain.model.LyricsStyle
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
        val lyricsFontSize = floatPreferencesKey("lyrics_font_size")
        val lyricsFontWeight = stringPreferencesKey("lyrics_font_weight")
        val lyricsLineSpacing = floatPreferencesKey("lyrics_line_spacing")
        val lyricsInactiveOpacity = floatPreferencesKey("lyrics_inactive_opacity")
        val lyricsActivePosition = floatPreferencesKey("lyrics_active_position")
        val lyricsAnimationIntensity = floatPreferencesKey("lyrics_animation_intensity")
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
            lyricsStyle = LyricsStyle(
                fontSizeSp = this[Keys.lyricsFontSize] ?: defaults.lyricsStyle.fontSizeSp,
                fontWeight = enumOrDefault(this[Keys.lyricsFontWeight], defaults.lyricsStyle.fontWeight),
                lineSpacing = this[Keys.lyricsLineSpacing] ?: defaults.lyricsStyle.lineSpacing,
                inactiveOpacity = this[Keys.lyricsInactiveOpacity] ?: defaults.lyricsStyle.inactiveOpacity,
                activePosition = this[Keys.lyricsActivePosition] ?: defaults.lyricsStyle.activePosition,
                animationIntensity = this[Keys.lyricsAnimationIntensity]
                    ?: defaults.lyricsStyle.animationIntensity,
            ).sanitized(),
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

    override suspend fun setLyricsStyle(style: LyricsStyle) {
        val clean = style.sanitized()
        dataStore.edit { prefs ->
            prefs[Keys.lyricsFontSize] = clean.fontSizeSp
            prefs[Keys.lyricsFontWeight] = clean.fontWeight.name
            prefs[Keys.lyricsLineSpacing] = clean.lineSpacing
            prefs[Keys.lyricsInactiveOpacity] = clean.inactiveOpacity
            prefs[Keys.lyricsActivePosition] = clean.activePosition
            prefs[Keys.lyricsAnimationIntensity] = clean.animationIntensity
        }
    }

    companion object {
        const val MIN_BLUR_RADIUS = 0f
        const val MAX_BLUR_RADIUS = 40f
    }
}
