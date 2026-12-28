package com.omo.music.feature.settings

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.omo.music.core.designsystem.theme.GlassConfig
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.LyricsFontWeight
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.model.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class SettingsScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private fun setSettings(
        settings: AppSettings = AppSettings(),
        glass: GlassConfig = GlassConfig(blurSupported = true),
        onBack: () -> Unit = {},
        onTheme: (ThemeMode) -> Unit = {},
        onLyricsStyle: (LyricsStyle) -> Unit = {},
        onClearHistory: () -> Unit = {},
    ) {
        rule.setContent {
            OmoTheme(themeMode = ThemeMode.DARK, glassConfig = glass) {
                SettingsScreen(
                    settings = settings,
                    blurPreviewRadius = settings.blurRadius,
                    onBack = onBack,
                    onThemeModeChange = onTheme,
                    onBlurEnabledChange = {},
                    onBlurRadiusChange = {},
                    onBlurRadiusChangeFinished = {},
                    onReducedTransparencyChange = {},
                    onReducedMotionChange = {},
                    onDynamicArtworkChange = {},
                    onAudioQualityChange = {},
                    onLyricsStyleChange = onLyricsStyle,
                    onClearListeningHistory = onClearHistory,
                )
            }
        }
    }

    @Test
    fun showsAllSectionsAndAboutAttribution() {
        setSettings()

        rule.onNodeWithText("Settings").assertIsDisplayed()
        rule.onNodeWithText("Appearance").assertIsDisplayed()
        rule.onNodeWithText("Glass and motion").assertIsDisplayed()
        rule.onNodeWithText("Blur artwork backdrop").assertIsDisplayed()
        rule.onNodeWithText("Dynamic artwork background").assertIsDisplayed()
        rule.onNodeWithText("Reduced transparency").assertIsDisplayed()
        rule.onNodeWithText("Reduced motion").assertIsDisplayed()
        rule.onNodeWithText("Playback").assertIsDisplayed()
        rule.onNodeWithText("Blur radius: 24 dp").assertIsDisplayed()

        listOf("Audio", "Queue", "Lyrics", "Privacy", "Storage", "About OMO", "Open Source Licenses").forEach { title ->
            rule.onNode(hasScrollAction()).performScrollToNode(hasText(title))
            rule.onNodeWithText(title).assertIsDisplayed()
        }
        rule.onNode(hasScrollAction()).performScrollToNode(hasText("View licenses"))
        rule.onNodeWithText("View licenses").assertIsDisplayed()
    }

    @Test
    fun clearingListeningHistoryAsksForConfirmation() {
        var cleared = 0
        setSettings(onClearHistory = { cleared += 1 })

        rule.onNode(hasScrollAction()).performScrollToNode(hasText("Clear listening history"))
        rule.onNodeWithText("Clear listening history").performClick()
        rule.onNodeWithText("Clear listening history?").assertIsDisplayed()
        assertEquals(0, cleared)
        rule.onNodeWithText("Clear").performClick()
        assertEquals(1, cleared)
    }

    @Test
    fun themeTabReportsSelectedMode() {
        var selected: ThemeMode? = null
        setSettings(onTheme = { selected = it })

        rule.onNodeWithText("Light").performClick()
        assertEquals(ThemeMode.LIGHT, selected)

        rule.onNodeWithText("System").performClick()
        assertEquals(ThemeMode.SYSTEM, selected)
    }

    @Test
    fun lyricsFontWeightTabReportsStyleChange() {
        var changed: LyricsStyle? = null
        setSettings(onLyricsStyle = { changed = it })

        rule.onNodeWithText("Bold").performClick()
        assertEquals(LyricsFontWeight.BOLD, changed?.fontWeight)
        assertEquals(AppSettings().lyricsStyle.fontSizeSp, changed?.fontSizeSp)
    }

    @Test
    fun unsupportedBlurExplainsWhyItIsUnavailable() {
        setSettings(glass = GlassConfig(blurSupported = false))
        rule.onNodeWithText(
            "Unavailable right now. Needs Android 12 or newer on a device with enough memory, and reduced transparency off."
        ).assertIsDisplayed()
    }
}
