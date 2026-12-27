package com.omo.music.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.designsystem.theme.GlassConfig
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.ThemeMode

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as OmoApplication).container

        setContent {
            val settings by container.settingsRepository.settings
                .collectAsStateWithLifecycle(initialValue = AppSettings())

            val glassConfig = remember(settings, container.blurSupported) {
                GlassConfig(
                    blurEnabled = settings.blurEnabled,
                    blurRadiusDp = settings.blurRadius,
                    reducedTransparency = settings.reducedTransparency,
                    reducedMotion = settings.reducedMotion,
                    dynamicArtworkBackground = settings.dynamicArtworkBackground,
                    blurSupported = container.blurSupported,
                )
            }
            val darkTheme = when (settings.themeMode) {
                ThemeMode.DARK -> true
                ThemeMode.LIGHT -> false
                ThemeMode.SYSTEM -> isSystemInDarkTheme()
            }
            SideEffect {
                WindowCompat.getInsetsController(window, window.decorView).apply {
                    isAppearanceLightStatusBars = !darkTheme
                    isAppearanceLightNavigationBars = !darkTheme
                }
            }
            OmoTheme(themeMode = settings.themeMode, glassConfig = glassConfig) {
                OmoApp(container = container)
            }
        }
    }
}
