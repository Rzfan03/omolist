package com.omo.music.feature.profile

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.UserProfile
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1600dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class EditProfileScreenTest {
    @get:Rule
    val rule = createComposeRule()

    private val profile = UserProfile(username = "nova", displayName = "Nova", bio = "Ambient jazz")

    private fun setState(state: EditProfileUiState) {
        rule.setContent {
            OmoTheme {
                EditProfileScreen(
                    state = state,
                    onBack = {},
                    onRetry = {},
                    onDisplayNameChange = {},
                    onBioChange = {},
                    onUsernameChange = {},
                    onPickAvatar = {},
                    onRemoveAvatar = {},
                    onPickBanner = {},
                    onRemoveBanner = {},
                    onSave = {},
                )
            }
        }
    }

    @Test
    fun loadingShowsSpinner() {
        setState(EditProfileUiState(isLoading = true))
        rule.onNodeWithText("Loading your profile...").assertIsDisplayed()
    }

    @Test
    fun loadedProfileShowsAllEditorsAndLimits() {
        setState(
            state = EditProfileUiState(
                isLoading = false,
                profile = profile,
                displayName = "Nova",
                bio = "Ambient jazz",
                username = "nova",
            ),
        )

        rule.onNodeWithText("Edit profile").assertIsDisplayed()
        rule.onNodeWithText("Display name").assertIsDisplayed()
        rule.onNodeWithText("Bio").assertIsDisplayed()
        rule.onNodeWithText("Change banner").assertIsDisplayed()
        rule.onNodeWithText("Change photo").assertIsDisplayed()
        rule.onNodeWithText("Cancel").assertIsDisplayed()
        rule.onNodeWithText("Save changes").assertIsDisplayed()
        rule.onNodeWithText(
            "Banner supports animated GIF, JPEG, PNG, or WebP up to 25 MB. Profile photo supports JPEG, PNG, or WebP up to 25 MB. Images are copied into the app's private storage."
        ).assertIsDisplayed()
    }
}
