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
)
