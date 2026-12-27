package com.omo.music.feature.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassCard
import com.omo.music.core.designsystem.components.GlassPanel
import com.omo.music.core.designsystem.components.GlassTextField
import com.omo.music.core.designsystem.components.OmoLogoMark
import com.omo.music.core.designsystem.theme.OmoTheme

data class LoginUiState(
    val username: String = "",
    val validationError: String? = null,
    val submitError: String? = null,
    val isSubmitting: Boolean = false,
)

/**
 * Username-only entry point. This creates a local profile on the device; it is deliberately
 * presented as a convenience identity, not as account security.
 */
@Composable
fun AuthScreen(
    state: LoginUiState,
    onUsernameChange: (String) -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.background),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(colors.surfaceHigh, colors.background, colors.background)
                    )
                ),
        )
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 24.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(36.dp))
            OmoLogoMark(
                modifier = Modifier.size(76.dp),
                tint = colors.primaryText,
            )
            Spacer(Modifier.height(18.dp))
            Text(
                text = "OMO",
                style = OmoTheme.typography.headlineLarge,
                color = colors.primaryText,
                letterSpacing = 6.sp,
            )
            Spacer(Modifier.height(10.dp))
            Text(
                text = "Welcome to OMO",
                style = OmoTheme.typography.titleLarge,
                color = colors.primaryText,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Choose a username for your local profile. You can start listening right after this step.",
                style = OmoTheme.typography.bodyMedium,
                color = colors.secondaryText,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(28.dp))
            GlassPanel(modifier = Modifier.fillMaxWidth()) {
                GlassTextField(
                    value = state.username,
                    onValueChange = onUsernameChange,
                    label = "Username",
                    placeholder = "e.g. night_owl",
                    singleLine = true,
                    enabled = !state.isSubmitting,
                    errorText = state.validationError ?: state.submitError,
                    helperText = if (state.validationError == null && state.submitError == null) {
                        "3 to 24 characters: letters, numbers, dots, underscores, or hyphens."
                    } else {
                        null
                    },
                    leadingIcon = Icons.Rounded.Person,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { onSubmit() }),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(18.dp))
                GlassButton(
                    text = "Continue",
                    onClick = onSubmit,
                    loading = state.isSubmitting,
                    enabled = !state.isSubmitting,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Spacer(Modifier.height(16.dp))
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = OmoTheme.shapes.medium,
                contentPadding = androidx.compose.foundation.layout.PaddingValues(14.dp),
            ) {
                Row(verticalAlignment = Alignment.Top) {
                    Icon(
                        imageVector = Icons.Rounded.Info,
                        contentDescription = null,
                        tint = colors.secondaryText,
                        modifier = Modifier
                            .padding(top = 1.dp)
                            .size(18.dp),
                    )
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = "Your profile stays on this device. A username is not a password and does not secure your data.",
                        style = OmoTheme.typography.bodySmall,
                        color = colors.secondaryText,
                    )
                }
            }
            Spacer(Modifier.height(24.dp))
            Text(
                text = "Music metadata and playback come from YouTube Music. OMO is an independent app and is not affiliated with YouTube.",
                style = OmoTheme.typography.caption,
                color = colors.secondaryText,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(16.dp))
        }
    }
}
