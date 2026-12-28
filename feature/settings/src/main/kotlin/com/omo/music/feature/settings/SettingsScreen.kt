package com.omo.music.feature.settings

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.omo.music.core.common.formatBytes
import com.omo.music.core.designsystem.components.ConfirmDialog
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassPanel
import com.omo.music.core.designsystem.components.GlassSlider
import com.omo.music.core.designsystem.components.GlassSliderRow
import com.omo.music.core.designsystem.components.GlassTabBar
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.theme.GlassConfig
import com.omo.music.core.designsystem.theme.OmoSpacing
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.playback.AudioEffectsState
import com.omo.music.core.playback.VisualizerState
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.AudioQuality
import com.omo.music.domain.model.LyricsFontWeight
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.model.StorageSummary
import com.omo.music.domain.model.ThemeMode
import kotlin.math.roundToInt

@Composable
fun SettingsScreen(
    settings: AppSettings,
    blurPreviewRadius: Float,
    onBack: () -> Unit,
    onThemeModeChange: (ThemeMode) -> Unit,
    onBlurEnabledChange: (Boolean) -> Unit,
    onBlurRadiusChange: (Float) -> Unit,
    onBlurRadiusChangeFinished: () -> Unit,
    onReducedTransparencyChange: (Boolean) -> Unit,
    onReducedMotionChange: (Boolean) -> Unit,
    onDynamicArtworkChange: (Boolean) -> Unit,
    onAudioQualityChange: (AudioQuality) -> Unit,
    lyricsPreview: LyricsStyle = settings.lyricsStyle,
    onLyricsStylePreview: (LyricsStyle) -> Unit = {},
    onLyricsStyleChange: (LyricsStyle) -> Unit = {},
    modifier: Modifier = Modifier,
    appVersion: String = "1.0.0",
    onPlaybackSpeedChange: (Float) -> Unit = {},
    onGaplessChange: (Boolean) -> Unit = {},
    onCrossfadeChange: (Int) -> Unit = {},
    onQueuePersistenceChange: (Boolean) -> Unit = {},
    onKeepListeningHistoryChange: (Boolean) -> Unit = {},
    audioEffects: AudioEffectsState = AudioEffectsState(),
    visualizer: VisualizerState = VisualizerState(),
    audioOutputInfo: String = "Android system audio",
    audioSessionId: Int = 0,
    onSetEqualizerEnabled: (Boolean) -> Unit = {},
    onSetEqualizerPreset: (Int) -> Unit = {},
    onSetEqualizerBandLevel: (Int, Int) -> Unit = {},
    onSetBassBoost: (Int) -> Unit = {},
    onSetVisualizerEnabled: (Boolean) -> Unit = {},
    storageSummary: StorageSummary? = null,
    onClearCache: () -> Unit = {},
    onOpenLocalMusic: () -> Unit = {},
    onOpenBackup: () -> Unit = {},
    onClearSearchHistory: () -> Unit = {},
    onClearListeningHistory: () -> Unit = {},
    onOpenLicenses: () -> Unit = {},
) {
    val colors = OmoTheme.colors
    val glass = OmoTheme.glass
    val themeModes = ThemeMode.entries
    val qualities = AudioQuality.entries
    val weights = LyricsFontWeight.entries
    var showClearSearch by rememberSaveable { mutableStateOf(false) }
    var showClearHistory by rememberSaveable { mutableStateOf(false) }
    var speedPreview by remember(settings.playbackSpeed) { mutableFloatStateOf(settings.playbackSpeed) }
    var crossfadePreview by remember(settings.crossfadeMs) { mutableFloatStateOf(settings.crossfadeMs.toFloat()) }

    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = "Settings",
            subtitle = "Saved automatically on this device",
            onBack = onBack,
        )
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = OmoSpacing.xl, end = OmoSpacing.xl, bottom = OmoSpacing.xxxl),
            verticalArrangement = Arrangement.spacedBy(OmoSpacing.lg),
        ) {
            item(key = "appearance") {
                SettingsSection(title = "Appearance") {
                    Text(
                        text = "Theme",
                        style = OmoTheme.typography.titleSmall,
                        color = colors.primaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassTabBar(
                        tabs = themeModes.map { it.label },
                        selectedIndex = themeModes.indexOf(settings.themeMode),
                        onSelect = { index -> onThemeModeChange(themeModes[index]) },
                        scrollable = false,
                        horizontalPadding = 0.dp,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                }
            }

            item(key = "glass") {
                SettingsSection(title = "Glass and motion") {
                    SettingsToggleRow(
                        title = "Blur artwork backdrop",
                        subtitle = if (glass.useBlur) {
                            "Softens the artwork behind the full player on supported Android versions."
                        } else {
                            "Unavailable right now. Needs Android 12 or newer on a device with enough memory, and reduced transparency off."
                        },
                        checked = settings.blurEnabled,
                        onCheckedChange = onBlurEnabledChange,
                        enabled = glass.blurSupported,
                    )
                    Spacer(Modifier.height(OmoSpacing.xs))
                    val effectiveRadius = blurPreviewRadius.coerceIn(0f, GlassConfig.MAX_BLUR_DP)
                    Text(
                        text = "Blur radius: ${effectiveRadius.roundToInt()} dp",
                        style = OmoTheme.typography.titleSmall,
                        color = if (settings.blurEnabled && glass.blurSupported) colors.primaryText else colors.mutedText,
                    )
                    GlassSlider(
                        value = effectiveRadius / GlassConfig.MAX_BLUR_DP,
                        onValueChange = { fraction ->
                            onBlurRadiusChange(fraction * GlassConfig.MAX_BLUR_DP)
                        },
                        onValueChangeFinished = onBlurRadiusChangeFinished,
                        enabled = settings.blurEnabled && glass.blurSupported,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    SettingsToggleRow(
                        title = "Dynamic artwork background",
                        subtitle = "Uses the current track's artwork as the backdrop of the full player.",
                        checked = settings.dynamicArtworkBackground,
                        onCheckedChange = onDynamicArtworkChange,
                    )
                    SettingsToggleRow(
                        title = "Reduced transparency",
                        subtitle = "Replaces translucent glass with solid surfaces for stronger contrast.",
                        checked = settings.reducedTransparency,
                        onCheckedChange = onReducedTransparencyChange,
                    )
                    SettingsToggleRow(
                        title = "Reduced motion",
                        subtitle = "Turns off crossfades and animated transitions where the app controls them.",
                        checked = settings.reducedMotion,
                        onCheckedChange = onReducedMotionChange,
                    )
                }
            }

            item(key = "playback") {
                SettingsSection(title = "Playback") {
                    Text(
                        text = "Audio quality",
                        style = OmoTheme.typography.titleSmall,
                        color = colors.primaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.xs))
                    Text(
                        text = "Steers which audio stream OMO prefers when YouTube Music offers several. Higher quality uses more data.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(10.dp))
                    GlassTabBar(
                        tabs = qualities.map { it.label },
                        selectedIndex = qualities.indexOf(settings.audioQuality),
                        onSelect = { index -> onAudioQualityChange(qualities[index]) },
                        scrollable = false,
                        horizontalPadding = 0.dp,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Playback speed",
                        valueText = "${((speedPreview * 100).roundToInt() / 100f)}x",
                        value = playbackSpeedFraction(speedPreview),
                        onChange = { fraction ->
                            speedPreview = playbackSpeedValue(fraction)
                        },
                        onChangeFinished = { fraction ->
                            val value = playbackSpeedValue(fraction)
                            speedPreview = value
                            onPlaybackSpeedChange(value)
                        },
                    )
                    SettingsToggleRow(
                        title = "Gapless playback",
                        subtitle = "Removes silence between consecutive tracks when the audio stream supports it.",
                        checked = settings.gaplessEnabled,
                        onCheckedChange = onGaplessChange,
                    )
                    Spacer(Modifier.height(OmoSpacing.xs))
                    GlassSliderRow(
                        label = "Crossfade",
                        valueText = if (crossfadePreview <= 0f) {
                            "Off"
                        } else {
                            "${(crossfadePreview / 1000f).let { "%.1f".format(it) }} s"
                        },
                        value = crossfadePreview / AppSettings.MAX_CROSSFADE_MS.toFloat(),
                        onChange = { fraction ->
                            crossfadePreview = (fraction * AppSettings.MAX_CROSSFADE_MS)
                                .roundToInt()
                                .coerceIn(0, AppSettings.MAX_CROSSFADE_MS)
                                .toFloat()
                        },
                        onChangeFinished = { fraction ->
                            val value = (fraction * AppSettings.MAX_CROSSFADE_MS)
                                .roundToInt()
                                .coerceIn(0, AppSettings.MAX_CROSSFADE_MS)
                            crossfadePreview = value.toFloat()
                            onCrossfadeChange(value)
                        },
                        note = "Fades the start and end of each track. Tracks do not overlap.",
                    )
                }
            }

            item(key = "audio") {
                SettingsSection(title = "Audio") {
                    Text(
                        text = "Output",
                        style = OmoTheme.typography.titleSmall,
                        color = colors.primaryText,
                    )
                    Text(
                        text = audioOutputInfo,
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Text(
                        text = if (audioSessionId > 0) {
                            "Audio session $audioSessionId"
                        } else {
                            "No active audio session"
                        },
                        style = OmoTheme.typography.caption,
                        color = colors.mutedText,
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    SettingsToggleRow(
                        title = "Equalizer",
                        subtitle = if (audioEffects.supported) {
                            "Applies device equalizer bands to OMO playback. Settings apply to this audio session."
                        } else {
                            audioEffects.message ?: "Start a track to use the equalizer. Support depends on this device and audio output."
                        },
                        checked = audioEffects.enabled,
                        onCheckedChange = onSetEqualizerEnabled,
                        enabled = audioEffects.supported,
                    )
                    if (audioEffects.supported) {
                        if (audioEffects.presets.isNotEmpty()) {
                            Spacer(Modifier.height(OmoSpacing.xs))
                            Text(
                                text = "Presets",
                                style = OmoTheme.typography.titleSmall,
                                color = colors.primaryText,
                            )
                            Spacer(Modifier.height(OmoSpacing.sm))
                            GlassTabBar(
                                tabs = audioEffects.presets,
                                selectedIndex = audioEffects.activePreset,
                                onSelect = onSetEqualizerPreset,
                                scrollable = true,
                                horizontalPadding = 0.dp,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                        audioEffects.bands.forEach { band ->
                            val range = (band.maxLevel - band.minLevel).coerceAtLeast(1)
                            val fraction = ((band.level - band.minLevel).toFloat() / range).coerceIn(0f, 1f)
                            Spacer(Modifier.height(OmoSpacing.xs))
                            GlassSliderRow(
                                label = formatFrequency(band.centerFrequencyHz),
                                valueText = "${band.level / 100} dB",
                                value = fraction,
                                enabled = audioEffects.enabled,
                                onChange = {},
                                onChangeFinished = { value ->
                                    val level = band.minLevel + (value * range).roundToInt()
                                    onSetEqualizerBandLevel(band.index, level)
                                },
                            )
                        }
                        if (audioEffects.bassSupported) {
                            Spacer(Modifier.height(OmoSpacing.xs))
                            GlassSliderRow(
                                label = "Bass boost",
                                valueText = "${(audioEffects.bassStrength / 10)}%",
                                value = audioEffects.bassStrength / 1000f,
                                enabled = audioEffects.enabled,
                                onChange = {},
                                onChangeFinished = { value ->
                                    onSetBassBoost((value * 1000f).roundToInt())
                                },
                            )
                        }
                    }
                    Spacer(Modifier.height(OmoSpacing.xs))
                    SettingsToggleRow(
                        title = "Audio visualizer",
                        subtitle = when {
                            visualizer.message != null -> visualizer.message
                            visualizer.enabled -> "Showing live waveform data from the current audio session."
                            else -> "Shows live waveform data from the active audio session while a track plays."
                        },
                        checked = visualizer.enabled,
                        onCheckedChange = onSetVisualizerEnabled,
                    )
                    if (visualizer.enabled && visualizer.bands.isNotEmpty()) {
                        Spacer(Modifier.height(OmoSpacing.xs))
                        VisualizerBars(visualizer, modifier = Modifier.fillMaxWidth().height(56.dp))
                    }
                }
            }

            item(key = "queue") {
                SettingsSection(title = "Queue") {
                    SettingsToggleRow(
                        title = "Queue persistence",
                        subtitle = "Keeps the current queue, order, current track and position across restarts. Turning it off removes the saved queue.",
                        checked = settings.queuePersistenceEnabled,
                        onCheckedChange = onQueuePersistenceChange,
                    )
                    Spacer(Modifier.height(OmoSpacing.xs))
                    Text(
                        text = "Reorder tracks by dragging the handle in the queue sheet. Swipe a track left or use its remove button to take it out.",
                        style = OmoTheme.typography.caption,
                        color = colors.mutedText,
                    )
                }
            }

            item(key = "lyrics") {
                SettingsSection(title = "Lyrics") {
                    Text(
                        text = "Font weight",
                        style = OmoTheme.typography.titleSmall,
                        color = colors.primaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.xs))
                    Text(
                        text = "Controls how active lyric lines are emphasized in the synchronized lyrics view.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassTabBar(
                        tabs = weights.map { it.label },
                        selectedIndex = weights.indexOf(lyricsPreview.fontWeight),
                        onSelect = { index ->
                            val next = lyricsPreview.copy(fontWeight = weights[index])
                            onLyricsStylePreview(next)
                            onLyricsStyleChange(next)
                        },
                        scrollable = false,
                        horizontalPadding = 0.dp,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Font size",
                        valueText = "${lyricsPreview.fontSizeSp.roundToInt()} sp",
                        value = lyricsFraction(
                            lyricsPreview.fontSizeSp,
                            LyricsStyle.MIN_FONT_SIZE_SP,
                            LyricsStyle.MAX_FONT_SIZE_SP,
                        ),
                        onChange = { fraction ->
                            onLyricsStylePreview(
                                lyricsPreview.copy(
                                    fontSizeSp = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_FONT_SIZE_SP,
                                        LyricsStyle.MAX_FONT_SIZE_SP,
                                    ),
                                ),
                            )
                        },
                        onChangeFinished = { fraction ->
                            onLyricsStyleChange(
                                lyricsPreview.copy(
                                    fontSizeSp = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_FONT_SIZE_SP,
                                        LyricsStyle.MAX_FONT_SIZE_SP,
                                    ),
                                ),
                            )
                        },
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Line spacing",
                        valueText = "${((lyricsPreview.lineSpacing * 100).roundToInt() / 100f)}x",
                        value = lyricsFraction(
                            lyricsPreview.lineSpacing,
                            LyricsStyle.MIN_LINE_SPACING,
                            LyricsStyle.MAX_LINE_SPACING,
                        ),
                        onChange = { fraction ->
                            onLyricsStylePreview(
                                lyricsPreview.copy(
                                    lineSpacing = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_LINE_SPACING,
                                        LyricsStyle.MAX_LINE_SPACING,
                                    ),
                                ),
                            )
                        },
                        onChangeFinished = { fraction ->
                            onLyricsStyleChange(
                                lyricsPreview.copy(
                                    lineSpacing = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_LINE_SPACING,
                                        LyricsStyle.MAX_LINE_SPACING,
                                    ),
                                ),
                            )
                        },
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Inactive line opacity",
                        valueText = "${(lyricsPreview.inactiveOpacity * 100).roundToInt()}%",
                        value = lyricsFraction(
                            lyricsPreview.inactiveOpacity,
                            LyricsStyle.MIN_INACTIVE_OPACITY,
                            LyricsStyle.MAX_INACTIVE_OPACITY,
                        ),
                        onChange = { fraction ->
                            onLyricsStylePreview(
                                lyricsPreview.copy(
                                    inactiveOpacity = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_INACTIVE_OPACITY,
                                        LyricsStyle.MAX_INACTIVE_OPACITY,
                                    ),
                                ),
                            )
                        },
                        onChangeFinished = { fraction ->
                            onLyricsStyleChange(
                                lyricsPreview.copy(
                                    inactiveOpacity = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_INACTIVE_OPACITY,
                                        LyricsStyle.MAX_INACTIVE_OPACITY,
                                    ),
                                ),
                            )
                        },
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Active line position",
                        valueText = "${(lyricsPreview.activePosition * 100).roundToInt()}% from top",
                        value = lyricsFraction(
                            lyricsPreview.activePosition,
                            LyricsStyle.MIN_ACTIVE_POSITION,
                            LyricsStyle.MAX_ACTIVE_POSITION,
                        ),
                        onChange = { fraction ->
                            onLyricsStylePreview(
                                lyricsPreview.copy(
                                    activePosition = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_ACTIVE_POSITION,
                                        LyricsStyle.MAX_ACTIVE_POSITION,
                                    ),
                                ),
                            )
                        },
                        onChangeFinished = { fraction ->
                            onLyricsStyleChange(
                                lyricsPreview.copy(
                                    activePosition = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_ACTIVE_POSITION,
                                        LyricsStyle.MAX_ACTIVE_POSITION,
                                    ),
                                ),
                            )
                        },
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassSliderRow(
                        label = "Animation intensity",
                        valueText = if (settings.reducedMotion) {
                            "Off"
                        } else {
                            "${(lyricsPreview.animationIntensity * 100).roundToInt()}%"
                        },
                        value = lyricsFraction(
                            lyricsPreview.animationIntensity,
                            LyricsStyle.MIN_ANIMATION_INTENSITY,
                            LyricsStyle.MAX_ANIMATION_INTENSITY,
                        ),
                        onChange = { fraction ->
                            onLyricsStylePreview(
                                lyricsPreview.copy(
                                    animationIntensity = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_ANIMATION_INTENSITY,
                                        LyricsStyle.MAX_ANIMATION_INTENSITY,
                                    ),
                                ),
                            )
                        },
                        onChangeFinished = { fraction ->
                            onLyricsStyleChange(
                                lyricsPreview.copy(
                                    animationIntensity = lyricsValue(
                                        fraction,
                                        LyricsStyle.MIN_ANIMATION_INTENSITY,
                                        LyricsStyle.MAX_ANIMATION_INTENSITY,
                                    ),
                                ),
                            )
                        },
                        enabled = !settings.reducedMotion,
                        note = if (settings.reducedMotion) {
                            "Reduced motion is on, so lyric animation and animated scrolling are off."
                        } else {
                            null
                        },
                    )
                }
            }

            item(key = "privacy") {
                SettingsSection(title = "Privacy") {
                    SettingsToggleRow(
                        title = "Save listening history",
                        subtitle = "Records plays and listening time on this device so History and OMO Wrapped can use them. Turning this off keeps existing history until you clear it.",
                        checked = settings.keepListeningHistory,
                        onCheckedChange = onKeepListeningHistoryChange,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    Text(
                        text = "Profile, library, listening history, search history and preferences stay on this device. OMO has no account server and uploads none of this data.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassButton(
                        text = "Clear search history",
                        onClick = { showClearSearch = true },
                        style = GlassButtonStyle.Secondary,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassButton(
                        text = "Clear listening history",
                        onClick = { showClearHistory = true },
                        style = GlassButtonStyle.Secondary,
                    )
                }
            }

            item(key = "storage") {
                SettingsSection(title = "Storage") {
                    val summary = storageSummary
                    if (summary == null) {
                        Text(
                            text = "Calculating storage use...",
                            style = OmoTheme.typography.bodySmall,
                            color = colors.secondaryText,
                        )
                    } else {
                        StorageMetricRow(
                            label = "Cache",
                            value = "${formatBytes(summary.cacheBytes)} in ${summary.cacheFileCount} files",
                        )
                        StorageMetricRow(
                            label = "Cached metadata",
                            value = if (summary.cachedMetadataCount == 1) "1 entry" else "${summary.cachedMetadataCount} entries",
                        )
                        StorageMetricRow(
                            label = "Managed images",
                            value = "${formatBytes(summary.imageBytes)} in ${summary.imageCount} files",
                        )
                        StorageMetricRow(
                            label = "Database",
                            value = formatBytes(summary.databaseBytes),
                        )
                        Spacer(Modifier.height(OmoSpacing.xs))
                        Text(
                            text = "Clearing the cache removes cached metadata and temporary files. Profile, playlist, library data and managed images stay.",
                            style = OmoTheme.typography.caption,
                            color = colors.mutedText,
                        )
                    }
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassButton(
                        text = "Clear cache",
                        onClick = onClearCache,
                        style = GlassButtonStyle.Secondary,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassButton(
                        text = "Local music",
                        onClick = onOpenLocalMusic,
                        style = GlassButtonStyle.Secondary,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    GlassButton(
                        text = "Backup and restore",
                        onClick = onOpenBackup,
                        style = GlassButtonStyle.Secondary,
                    )
                }
            }

            item(key = "about") {
                SettingsSection(title = "About OMO") {
                    Text(
                        text = "Version $appVersion",
                        style = OmoTheme.typography.titleSmall,
                        color = colors.primaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    Text(
                        text = "OMO is a local-first music player. Your profile, playlists, liked songs, history and preferences stay on this device.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    Text(
                        text = "Music metadata and streams come from YouTube Music. OMO is not affiliated with YouTube or Google. The YouTube Music client is adapted from Metrolist and used under the GNU General Public License v3.0. OMO itself is released under GPL-3.0.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.sm))
                    Text(
                        text = "A username only names a local profile. It is not a password and does not protect your data.",
                        style = OmoTheme.typography.caption,
                        color = colors.mutedText,
                    )
                }
            }

            item(key = "licenses") {
                SettingsSection(title = "Open Source Licenses") {
                    Text(
                        text = "OMO is free software under GPL-3.0. It uses AndroidX, Jetpack Compose, Media3, Kotlin, Ktor, OkHttp, Coil and Brotli. The YouTube Music InnerTube client is adapted from Metrolist v11.0.0 under GPL-3.0.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                    Spacer(Modifier.height(OmoSpacing.md))
                    GlassButton(
                        text = "View licenses",
                        onClick = onOpenLicenses,
                        style = GlassButtonStyle.Secondary,
                    )
                }
            }
        }
    }

    if (showClearSearch) {
        ConfirmDialog(
            title = "Clear search history?",
            message = "This removes every saved search from this device. It cannot be undone.",
            confirmText = "Clear",
            onDismiss = { showClearSearch = false },
            onConfirm = {
                showClearSearch = false
                onClearSearchHistory()
            },
        )
    }
    if (showClearHistory) {
        ConfirmDialog(
            title = "Clear listening history?",
            message = "This removes every recorded play and resets OMO Wrapped statistics. Playlists, favorites and your profile stay. It cannot be undone.",
            confirmText = "Clear",
            onDismiss = { showClearHistory = false },
            onConfirm = {
                showClearHistory = false
                onClearListeningHistory()
            },
        )
    }
}

private fun playbackSpeedFraction(speed: Float): Float =
    ((speed - AppSettings.MIN_PLAYBACK_SPEED) / (AppSettings.MAX_PLAYBACK_SPEED - AppSettings.MIN_PLAYBACK_SPEED))
        .coerceIn(0f, 1f)

private fun playbackSpeedValue(fraction: Float): Float =
    (AppSettings.MIN_PLAYBACK_SPEED + fraction.coerceIn(0f, 1f) *
        (AppSettings.MAX_PLAYBACK_SPEED - AppSettings.MIN_PLAYBACK_SPEED))

private fun formatFrequency(hz: Int): String =
    if (hz >= 1000) "${hz / 1000} kHz" else "$hz Hz"

@Composable
private fun StorageMetricRow(label: String, value: String) {
    val colors = OmoTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = label,
            style = OmoTheme.typography.bodySmall,
            color = colors.secondaryText,
            modifier = Modifier.weight(1f),
        )
        Text(
            text = value,
            style = OmoTheme.typography.bodySmall,
            color = colors.primaryText,
        )
    }
}

@Composable
private fun VisualizerBars(state: VisualizerState, modifier: Modifier = Modifier) {
    val colors = OmoTheme.colors
    Canvas(modifier = modifier) {
        val bars = state.bands.ifEmpty { List(24) { 0f } }
        val gap = size.width * 0.01f
        val barWidth = ((size.width - gap * (bars.size - 1)) / bars.size).coerceAtLeast(1f)
        bars.forEachIndexed { index, level ->
            val height = (size.height * level.coerceIn(0.04f, 1f))
            val left = index * (barWidth + gap)
            drawRoundRect(
                color = colors.accent,
                topLeft = androidx.compose.ui.geometry.Offset(left, size.height - height),
                size = Size(barWidth, height),
                cornerRadius = CornerRadius(barWidth / 2f, barWidth / 2f),
            )
        }
    }
}

private fun lyricsFraction(value: Float, min: Float, max: Float): Float =
    if (max <= min) 0f else ((value - min) / (max - min)).coerceIn(0f, 1f)

private fun lyricsValue(fraction: Float, min: Float, max: Float): Float =
    min + fraction.coerceIn(0f, 1f) * (max - min)

@Composable
private fun SettingsSection(
    title: String,
    content: @Composable () -> Unit,
) {
    val colors = OmoTheme.colors
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = title,
            style = OmoTheme.typography.labelLarge,
            color = colors.secondaryText,
            modifier = Modifier.padding(start = OmoSpacing.xs, bottom = OmoSpacing.sm),
        )
        GlassPanel(
            modifier = Modifier.fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = OmoSpacing.lg, vertical = 14.dp),
        ) {
            content()
        }
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    enabled: Boolean = true,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .clickable(
                enabled = enabled,
                role = Role.Switch,
                onClick = { onCheckedChange(!checked) },
            )
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = OmoTheme.typography.titleSmall,
                color = if (enabled) colors.primaryText else colors.mutedText,
            )
            Text(
                text = subtitle,
                style = OmoTheme.typography.bodySmall,
                color = if (enabled) colors.secondaryText else colors.mutedText,
            )
        }
        Spacer(Modifier.width(OmoSpacing.md))
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedThumbColor = colors.onAccent,
                checkedTrackColor = colors.accent,
                checkedBorderColor = colors.accent,
                uncheckedThumbColor = colors.secondaryText,
                uncheckedTrackColor = colors.surfaceHigh,
                uncheckedBorderColor = colors.glassBorder,
                disabledCheckedThumbColor = colors.mutedText,
                disabledCheckedTrackColor = colors.divider,
                disabledUncheckedThumbColor = colors.mutedText,
                disabledUncheckedTrackColor = colors.surfaceHigh,
                disabledUncheckedBorderColor = colors.divider,
            ),
        )
    }
}
