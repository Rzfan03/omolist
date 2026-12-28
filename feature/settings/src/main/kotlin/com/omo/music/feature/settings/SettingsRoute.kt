package com.omo.music.feature.settings

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.playback.AudioEffectsState
import com.omo.music.core.playback.describeAudioOutputs
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.core.playback.VisualizerState
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.StorageSummary
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.SettingsRepository
import com.omo.music.domain.repository.StorageRepository
import kotlinx.coroutines.launch

@Composable
fun SettingsRoute(
    settingsRepository: SettingsRepository,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    appVersion: String = "1.0.0",
    playback: PlaybackManager? = null,
    libraryRepository: LibraryRepository? = null,
    storageRepository: StorageRepository? = null,
    onOpenLocalMusic: () -> Unit = {},
    onOpenBackup: () -> Unit = {},
    onOpenLicenses: () -> Unit = {},
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val settings by settingsRepository.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
    val effects = if (playback != null) {
        playback.audioEffects.collectAsStateWithLifecycle().value
    } else {
        AudioEffectsState(message = "Start a track to use the equalizer.")
    }
    val visualizer = if (playback != null) {
        playback.visualizer.collectAsStateWithLifecycle().value
    } else {
        VisualizerState(message = "Start a track to use the visualizer.")
    }
    val playbackState = if (playback != null) {
        playback.state.collectAsStateWithLifecycle().value
    } else {
        null
    }
    // Slider drags stay local until release, so DataStore is written once per adjustment.
    var previewBlur by remember(settings.blurRadius) { mutableFloatStateOf(settings.blurRadius) }
    var previewLyrics by remember(settings.lyricsStyle) { mutableStateOf(settings.lyricsStyle) }
    var storageSummary by remember { mutableStateOf<StorageSummary?>(null) }
    var storageRevision by remember { mutableIntStateOf(0) }
    val audioOutputInfo = remember(context) { describeAudioOutputs(context) }

    LaunchedEffect(storageRepository, storageRevision) {
        storageSummary = runCatching { storageRepository?.summary() }.getOrNull()
    }

    val toast: (String) -> Unit = { message ->
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
    }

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
        onPlaybackSpeedChange = { speed ->
            playback?.setPlaybackSpeed(speed)
            scope.launch { settingsRepository.setPlaybackSpeed(speed) }
        },
        onGaplessChange = { enabled ->
            playback?.setGaplessEnabled(enabled)
            scope.launch { settingsRepository.setGaplessEnabled(enabled) }
        },
        onCrossfadeChange = { durationMs ->
            scope.launch { settingsRepository.setCrossfadeMs(durationMs) }
        },
        onQueuePersistenceChange = { enabled ->
            scope.launch { settingsRepository.setQueuePersistenceEnabled(enabled) }
        },
        onKeepListeningHistoryChange = { enabled ->
            scope.launch { settingsRepository.setKeepListeningHistory(enabled) }
        },
        audioEffects = effects,
        visualizer = visualizer,
        audioOutputInfo = audioOutputInfo,
        audioSessionId = playbackState?.audioSessionId ?: 0,
        onSetEqualizerEnabled = { enabled -> playback?.setEqualizerEnabled(enabled) },
        onSetEqualizerPreset = { index -> playback?.setEqualizerPreset(index) },
        onSetEqualizerBandLevel = { band, level -> playback?.setEqualizerBandLevel(band, level) },
        onSetBassBoost = { strength -> playback?.setBassBoost(strength) },
        onSetVisualizerEnabled = { enabled -> playback?.setVisualizerEnabled(enabled) },
        storageSummary = storageSummary,
        onClearCache = {
            val repository = storageRepository
            if (repository != null) {
                scope.launch {
                    repository.clearCache().fold(
                        onSuccess = {
                            storageRevision += 1
                            toast("Cache cleared")
                        },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
            }
        },
        onOpenLocalMusic = onOpenLocalMusic,
        onOpenBackup = onOpenBackup,
        onClearSearchHistory = {
            val repository = libraryRepository
            if (repository != null) {
                scope.launch {
                    repository.clearSearchHistory().fold(
                        onSuccess = { toast("Search history cleared") },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
            }
        },
        onClearListeningHistory = {
            val repository = libraryRepository
            if (repository != null) {
                scope.launch {
                    repository.clearListeningHistory().fold(
                        onSuccess = { toast("Listening history cleared") },
                        onFailure = { toast(it.toUserMessage()) },
                    )
                }
            }
        },
        onOpenLicenses = onOpenLicenses,
    )
}
