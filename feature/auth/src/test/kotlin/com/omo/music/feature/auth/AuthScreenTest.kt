package com.omo.music.feature.auth

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import com.omo.music.core.designsystem.theme.OmoTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1200dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AuthScreenTest {
    @get:Rule
    val rule = createComposeRule()

    @Test
    fun showsBrandingAndExplicitNonSecureNotice() {
        rule.setContent {
            OmoTheme {
                AuthScreen(
                    state = LoginUiState(),
                    onUsernameChange = {},
                    onSubmit = {},
                )
            }
        }

        rule.onNodeWithText("Welcome to OMO").assertIsDisplayed()
        rule.onNodeWithText("Continue").assertIsDisplayed()
        rule.onNodeWithText(
            "Your profile stays on this device. A username is not a password and does not secure your data."
        ).assertIsDisplayed()
        rule.onNodeWithText("Username").assertIsDisplayed()
    }

    @Test
    fun editsAndSubmitCallCallbacks() {
        var typed = ""
        var submitted = 0
        rule.setContent {
            OmoTheme {
                AuthScreen(
                    state = LoginUiState(username = ""),
                    onUsernameChange = { typed = it },
                    onSubmit = { submitted += 1 },
                )
            }
        }

        rule.onNode(hasSetTextAction()).performTextInput("nova")
        assertEquals("nova", typed)
        rule.onNodeWithText("Continue").performClick()
        assertEquals(1, submitted)
    }

    @Test
    fun showsValidationErrorAndDisablesSubmitWhileSubmitting() {
        var submitted = 0
        rule.setContent {
            OmoTheme {
                AuthScreen(
                    state = LoginUiState(
                        username = "ab",
                        validationError = "Username must be at least 3 characters",
                        isSubmitting = true,
                    ),
                    onUsernameChange = {},
                    onSubmit = { submitted += 1 },
                )
            }
        }

        rule.onNodeWithText("Username must be at least 3 characters").assertIsDisplayed()
        assertEquals(0, submitted)
    }
}
