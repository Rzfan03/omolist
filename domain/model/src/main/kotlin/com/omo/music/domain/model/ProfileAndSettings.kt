package com.omo.music.domain.model

data class ProfileUpdate(
    val displayName: String?,
    val bio: String?,
    val avatarChange: ImageChange = ImageChange.Keep,
    val bannerChange: ImageChange = ImageChange.Keep,
)

sealed interface ImageChange {
    data object Keep : ImageChange
    data object Remove : ImageChange
    data class Replace(val sourceUri: String) : ImageChange
}

enum class ImageKind {
    AVATAR,
    BANNER,
    PLAYLIST,
}

enum class ThemeMode(val label: String) {
    SYSTEM("System"),
    LIGHT("Light"),
    DARK("Dark"),
}

enum class AudioQuality(val label: String) {
    AUTO("Auto"),
    LOW("Low"),
    HIGH("High"),
    MAX("Max"),
}

data class AppSettings(
    val themeMode: ThemeMode = ThemeMode.DARK,
    val blurEnabled: Boolean = true,
    val blurRadius: Float = 24f,
    val reducedTransparency: Boolean = false,
    val reducedMotion: Boolean = false,
    val dynamicArtworkBackground: Boolean = true,
    val audioQuality: AudioQuality = AudioQuality.HIGH,
    val lyricsStyle: LyricsStyle = LyricsStyle(),
    val playbackSpeed: Float = 1f,
    val gaplessEnabled: Boolean = true,
    val crossfadeMs: Int = 0,
    val queuePersistenceEnabled: Boolean = true,
    val keepListeningHistory: Boolean = true,
) {
    fun sanitized(): AppSettings = copy(
        blurRadius = blurRadius.coerceIn(MIN_BLUR_RADIUS, MAX_BLUR_RADIUS),
        playbackSpeed = playbackSpeed.coerceIn(MIN_PLAYBACK_SPEED, MAX_PLAYBACK_SPEED),
        crossfadeMs = crossfadeMs.coerceIn(0, MAX_CROSSFADE_MS),
        lyricsStyle = lyricsStyle.sanitized(),
    )

    companion object {
        const val MIN_BLUR_RADIUS = 0f
        const val MAX_BLUR_RADIUS = 40f
        const val MIN_PLAYBACK_SPEED = 0.5f
        const val MAX_PLAYBACK_SPEED = 2f
        const val MAX_CROSSFADE_MS = 12_000
    }
}

enum class LyricsFontWeight(val label: String) {
    NORMAL("Regular"),
    MEDIUM("Medium"),
    SEMIBOLD("Semibold"),
    BOLD("Bold"),
}

/** User customization for the synchronized lyrics view. Values are clamped by [sanitized]. */
data class LyricsStyle(
    val fontSizeSp: Float = 20f,
    val fontWeight: LyricsFontWeight = LyricsFontWeight.SEMIBOLD,
    val lineSpacing: Float = 1.35f,
    val inactiveOpacity: Float = 0.45f,
    val activePosition: Float = 0.4f,
    val animationIntensity: Float = 1f,
) {
    fun sanitized(): LyricsStyle = copy(
        fontSizeSp = fontSizeSp.coerceIn(MIN_FONT_SIZE_SP, MAX_FONT_SIZE_SP),
        lineSpacing = lineSpacing.coerceIn(MIN_LINE_SPACING, MAX_LINE_SPACING),
        inactiveOpacity = inactiveOpacity.coerceIn(MIN_INACTIVE_OPACITY, MAX_INACTIVE_OPACITY),
        activePosition = activePosition.coerceIn(MIN_ACTIVE_POSITION, MAX_ACTIVE_POSITION),
        animationIntensity = animationIntensity.coerceIn(MIN_ANIMATION_INTENSITY, MAX_ANIMATION_INTENSITY),
    )

    companion object {
        const val MIN_FONT_SIZE_SP = 14f
        const val MAX_FONT_SIZE_SP = 32f
        const val MIN_LINE_SPACING = 1.0f
        const val MAX_LINE_SPACING = 2.0f
        const val MIN_INACTIVE_OPACITY = 0.2f
        const val MAX_INACTIVE_OPACITY = 0.8f
        const val MIN_ACTIVE_POSITION = 0.2f
        const val MAX_ACTIVE_POSITION = 0.6f
        const val MIN_ANIMATION_INTENSITY = 0f
        const val MAX_ANIMATION_INTENSITY = 1.5f
    }
}
