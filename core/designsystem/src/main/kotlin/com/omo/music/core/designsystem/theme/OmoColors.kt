package com.omo.music.core.designsystem.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * Every colour used by OMO lives here. Screens must never hardcode colours.
 */
@Immutable
data class OmoColors(
    val background: Color,
    val surface: Color,
    val surfaceHigh: Color,
    val glassSurface: Color,
    val glassSurfaceStrong: Color,
    val glassBorder: Color,
    val primaryText: Color,
    val secondaryText: Color,
    val mutedText: Color,
    val accent: Color,
    val onAccent: Color,
    val divider: Color,
    val glassFallback: Color,
    val placeholder: Color,
    val scrim: Color,
    val error: Color,
    val errorContainer: Color,
    val onErrorContainer: Color,
)

val DarkOmoColors = OmoColors(
    background = Color(0xFF090909),
    surface = Color(0xFF141414),
    surfaceHigh = Color(0xFF1C1C1C),
    glassSurface = Color(0x14FFFFFF),
    glassSurfaceStrong = Color(0x1FFFFFFF),
    glassBorder = Color(0x24FFFFFF),
    primaryText = Color(0xFFFFFFFF),
    secondaryText = Color(0xFFA3A3A3),
    mutedText = Color(0xFF737373),
    accent = Color(0xFFD4D4D4),
    onAccent = Color(0xFF090909),
    divider = Color(0x1AFFFFFF),
    glassFallback = Color(0xFF141414),
    placeholder = Color(0x29FFFFFF),
    scrim = Color(0x99000000),
    error = Color(0xFFE7B8B8),
    errorContainer = Color(0x1FE7B8B8),
    onErrorContainer = Color(0xFFF3D6D6),
)

val LightOmoColors = OmoColors(
    background = Color(0xFFF5F5F5),
    surface = Color(0xFFFFFFFF),
    surfaceHigh = Color(0xFFEDEDED),
    glassSurface = Color(0x99FFFFFF),
    glassSurfaceStrong = Color(0xB8FFFFFF),
    glassBorder = Color(0x14000000),
    primaryText = Color(0xFF111111),
    secondaryText = Color(0xFF525252),
    mutedText = Color(0xFF737373),
    accent = Color(0xFF404040),
    onAccent = Color(0xFFFFFFFF),
    divider = Color(0x1A000000),
    glassFallback = Color(0xFFFFFFFF),
    placeholder = Color(0x1F000000),
    scrim = Color(0x59000000),
    error = Color(0xFF8A2C2C),
    errorContainer = Color(0x148A2C2C),
    onErrorContainer = Color(0xFF6B1F1F),
)

fun OmoColors.toMaterialColorScheme(darkTheme: Boolean): ColorScheme {
    val base = if (darkTheme) darkColorScheme() else lightColorScheme()
    return base.copy(
        primary = accent,
        onPrimary = onAccent,
        primaryContainer = glassSurfaceStrong,
        onPrimaryContainer = primaryText,
        secondary = accent,
        onSecondary = onAccent,
        secondaryContainer = glassSurface,
        onSecondaryContainer = primaryText,
        background = background,
        onBackground = primaryText,
        surface = surface,
        onSurface = primaryText,
        surfaceVariant = surfaceHigh,
        onSurfaceVariant = secondaryText,
        outline = glassBorder,
        outlineVariant = divider,
        error = error,
        onError = onAccent,
        errorContainer = errorContainer,
        onErrorContainer = onErrorContainer,
        scrim = scrim,
    )
}

val LocalOmoColors = staticCompositionLocalOf { DarkOmoColors }
val LocalOmoDarkTheme = staticCompositionLocalOf { true }
