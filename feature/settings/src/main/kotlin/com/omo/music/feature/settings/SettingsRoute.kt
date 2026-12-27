package com.omo.music.feature.settings

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.repository.SettingsRepository
import kotlinx.coroutines.launch

@Composable
fun SettingsRoute(
    settingsRepository: SettingsRepository,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    appVersion: String = "1.0.0",
) {
    val settings by settingsRepository.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val scope = rememberCoroutineScope()
    // Slider drags stay local until release, so DataStore is written once per adjustment.
    var previewBlur by remember(settings.blurRadius) { mutableFloatStateOf(settings.blurRadius) }
    var previewLyrics by remember(settings.lyricsStyle) { mutableStateOf(settings.lyricsStyle) }

    SettingsScreen(
        settings = settings,
        blurPreviewRadius = previewBlur,
        onBack = onBack,
        onThemeModeChange = { mode -> scope.launch { settingsRepository.setThemeMode(mode) } },
        onBlurEnabledChange = { enabled -> scope.launch { settingsRepository.setBlurEnabled(enabled) } },
        onBlurRadiusChange = { radius -> previewBlur = radius },
        onBlurRadiusChangeFinished = {
            val radius = previewBlur
            scope.launch { settingsRepository.setBlurRadius(radius) }
        },
        onReducedTransparencyChange = { enabled ->
            scope.launch { settingsRepository.setReducedTransparency(enabled) }
        },
        onReducedMotionChange = { enabled -> scope.launch { settingsRepository.setReducedMotion(enabled) } },
        onDynamicArtworkChange = { enabled ->
            scope.launch { settingsRepository.setDynamicArtworkBackground(enabled) }
        },
        onAudioQualityChange = { quality -> scope.launch { settingsRepository.setAudioQuality(quality) } },
        lyricsPreview = previewLyrics,
        onLyricsStylePreview = { style -> previewLyrics = style },
        onLyricsStyleChange = { style ->
            previewLyrics = style
            scope.launch { settingsRepository.setLyricsStyle(style) }
        },
        modifier = modifier,
        appVersion = appVersion,
    )
}
