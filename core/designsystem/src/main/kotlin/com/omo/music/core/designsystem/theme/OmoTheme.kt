package com.omo.music.core.designsystem.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import com.omo.music.domain.model.ThemeMode

/**
 * Rendering knobs for the glass language.
 *
 * Real backdrop blur is only applied to the atmospheric artwork layers (never to every element),
 * and only on API 31+ where RenderEffect blur is cheap enough. Weaker devices, or users who enable
 * reduced transparency, automatically get opaque fallback surfaces from the same colour tokens.
 */
@Immutable
data class GlassConfig(
    val blurEnabled: Boolean = true,
    val blurRadiusDp: Float = 24f,
    val reducedTransparency: Boolean = false,
    val reducedMotion: Boolean = false,
    val dynamicArtworkBackground: Boolean = true,
    /** RenderEffect blur needs Android 12 (API 31) or newer; the app also clears it on low-RAM devices. */
    val blurSupported: Boolean = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S,
) {
    val useBlur: Boolean
        get() = blurEnabled && !reducedTransparency && blurSupported

    val effectiveBlurDp: Float
        get() = if (useBlur) blurRadiusDp.coerceIn(0f, MAX_BLUR_DP) else 0f

    val motionEnabled: Boolean
        get() = !reducedMotion

    companion object {
        const val MAX_BLUR_DP = 40f
    }
}

val LocalGlassConfig = staticCompositionLocalOf { GlassConfig() }

object OmoTheme {
    val colors: OmoColors
        @Composable @ReadOnlyComposable get() = LocalOmoColors.current
    val glass: GlassConfig
        @Composable @ReadOnlyComposable get() = LocalGlassConfig.current
    val darkTheme: Boolean
        @Composable @ReadOnlyComposable get() = LocalOmoDarkTheme.current
    val typography get() = OmoType
    val shapes get() = OmoShapes
    val spacing get() = OmoSpacing
}

@Composable
fun OmoTheme(
    themeMode: ThemeMode = ThemeMode.DARK,
    glassConfig: GlassConfig = GlassConfig(),
    content: @Composable () -> Unit,
) {
    val darkTheme = when (themeMode) {
        ThemeMode.DARK -> true
        ThemeMode.LIGHT -> false
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
    }
    val colors = if (darkTheme) DarkOmoColors else LightOmoColors
    CompositionLocalProvider(
        LocalOmoColors provides colors,
        LocalOmoDarkTheme provides darkTheme,
        LocalGlassConfig provides glassConfig,
    ) {
        MaterialTheme(
            colorScheme = colors.toMaterialColorScheme(darkTheme),
            typography = OmoType.toMaterialTypography(),
            shapes = OmoShapes.toMaterialShapes(),
            content = content,
        )
    }
}
