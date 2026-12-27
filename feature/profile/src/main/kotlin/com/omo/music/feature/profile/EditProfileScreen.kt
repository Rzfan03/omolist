package com.omo.music.feature.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.background
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.GlassBannerPlaceholder
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassCard
import com.omo.music.core.designsystem.components.GlassPanel
import com.omo.music.core.designsystem.components.GlassTextField
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * Edit profile screen. Image picks are only staged in memory here; nothing touches managed storage
 * until Save, and [EditProfileViewModel] commits new files before deleting the old ones.
 */
@Composable
fun EditProfileScreen(
    state: EditProfileUiState,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onDisplayNameChange: (String) -> Unit,
    onBioChange: (String) -> Unit,
    onUsernameChange: (String) -> Unit,
    onPickAvatar: () -> Unit,
    onRemoveAvatar: () -> Unit,
    onPickBanner: () -> Unit,
    onRemoveBanner: () -> Unit,
    onSave: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = "Edit profile",
            subtitle = "Changes stay on this device",
            onBack = onBack,
        )
        when {
            state.isLoading -> OmoLoadingState(
                message = "Loading your profile...",
                modifier = Modifier.padding(top = OmoSpacing.huge),
            )
            state.profile == null -> OmoErrorState(
                title = "Could not load your profile",
                message = state.error ?: "No local profile found.",
                onRetry = onRetry,
                modifier = Modifier.padding(top = OmoSpacing.xxl),
            )
            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(bottom = OmoSpacing.xxxl),
                verticalArrangement = Arrangement.spacedBy(OmoSpacing.lg),
            ) {
                item(key = "images") {
                    GlassPanel(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = OmoSpacing.xl),
                        contentPadding = PaddingValues(OmoSpacing.lg),
                    ) {
                        Box(modifier = Modifier.fillMaxWidth()) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 44.dp)
                                    .height(168.dp)
                                    .clip(OmoShapes.large),
                            ) {
                                if (state.bannerPreview != null) {
                                    Artwork(
                                        url = state.bannerPreview,
                                        contentDescription = "Banner preview",
                                        modifier = Modifier.fillMaxSize(),
                                        shape = OmoShapes.large,
                                        fallbackIcon = Icons.Rounded.Image,
                                    )
                                } else {
                                    GlassBannerPlaceholder(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .clip(OmoShapes.large),
                                    )
                                }
                            }
                            Box(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(start = OmoSpacing.lg)
                                    .size(88.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (state.avatarPreview != null) {
                                    Artwork(
                                        url = state.avatarPreview,
                                        contentDescription = "Profile photo preview",
                                        modifier = Modifier.fillMaxSize(),
                                        shape = CircleShape,
                                        fallbackIcon = Icons.Rounded.Person,
                                    )
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(colors.placeholder, CircleShape),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Person,
                                            contentDescription = "Default profile photo",
                                            tint = colors.secondaryText,
                                            modifier = Modifier.size(40.dp),
                                        )
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(OmoSpacing.md))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(OmoSpacing.sm),
                        ) {
                            GlassButton(
                                text = "Change banner",
                                onClick = onPickBanner,
                                style = GlassButtonStyle.Secondary,
                                enabled = !state.isSaving,
                                modifier = Modifier.weight(1f),
                            )
                            GlassButton(
                                text = "Remove",
                                onClick = onRemoveBanner,
                                style = GlassButtonStyle.Secondary,
                                enabled = !state.isSaving && state.bannerPreview != null,
                                modifier = Modifier.weight(0.6f),
                            )
                        }
                        Spacer(Modifier.height(OmoSpacing.sm))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(OmoSpacing.sm),
                        ) {
                            GlassButton(
                                text = "Change photo",
                                onClick = onPickAvatar,
                                style = GlassButtonStyle.Secondary,
                                enabled = !state.isSaving,
                                modifier = Modifier.weight(1f),
                            )
                            GlassButton(
                                text = "Remove",
                                onClick = onRemoveAvatar,
                                style = GlassButtonStyle.Secondary,
                                enabled = !state.isSaving && state.avatarPreview != null,
                                modifier = Modifier.weight(0.6f),
                            )
                        }
                        Spacer(Modifier.height(OmoSpacing.md))
                        Text(
                            text = "Banner supports animated GIF, JPEG, PNG, or WebP up to 25 MB. Profile photo supports JPEG, PNG, or WebP up to 25 MB. Images are copied into the app's private storage.",
                            style = OmoTheme.typography.caption,
                            color = colors.mutedText,
                        )
                    }
                }
                if (state.error != null) {
                    item(key = "error") {
                        GlassCard(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = OmoSpacing.xl),
                            shape = OmoShapes.medium,
                            strong = true,
                            contentPadding = PaddingValues(14.dp),
                        ) {
                            Text(
                                text = state.error,
                                style = OmoTheme.typography.bodyMedium,
                                color = colors.error,
                            )
                        }
                    }
                }
                item(key = "details") {
                    GlassPanel(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = OmoSpacing.xl),
                    ) {
                        Text(
                            text = "Profile details",
                            style = OmoTheme.typography.titleMedium,
                            color = colors.primaryText,
                        )
                        Spacer(Modifier.height(OmoSpacing.md))
                        GlassTextField(
                            value = state.displayName,
                            onValueChange = onDisplayNameChange,
                            label = "Display name",
                            placeholder = "Optional",
                            helperText = "Shown on your profile instead of your username. Up to 40 characters.",
                            singleLine = true,
                            enabled = !state.isSaving,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Spacer(Modifier.height(14.dp))
                        GlassTextField(
                            value = state.bio,
                            onValueChange = onBioChange,
                            label = "Bio",
                            placeholder = "A line about your taste in music",
                            helperText = "${state.bio.length}/${OmoConstants.MAX_BIO_LENGTH} characters",
                            singleLine = false,
                            maxLines = 4,
                            enabled = !state.isSaving,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
                item(key = "username") {
                    GlassPanel(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = OmoSpacing.xl),
                    ) {
                        Text(
                            text = "Username",
                            style = OmoTheme.typography.titleMedium,
                            color = colors.primaryText,
                        )
                        Spacer(Modifier.height(OmoSpacing.xs))
                        Text(
                            text = "Changing your username is separate from other edits. Uniqueness is checked on save.",
                            style = OmoTheme.typography.bodySmall,
                            color = colors.secondaryText,
                        )
                        Spacer(Modifier.height(OmoSpacing.md))
                        GlassTextField(
                            value = state.username,
                            onValueChange = onUsernameChange,
                            label = "Username",
                            errorText = state.usernameError,
                            helperText = "3 to 24 characters: letters, numbers, dots, underscores, or hyphens.",
                            singleLine = true,
                            enabled = !state.isSaving,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
                item(key = "actions") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = OmoSpacing.xl),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        GlassButton(
                            text = "Cancel",
                            onClick = onBack,
                            style = GlassButtonStyle.Secondary,
                            enabled = !state.isSaving,
                            modifier = Modifier.weight(1f),
                        )
                        GlassButton(
                            text = "Save changes",
                            onClick = onSave,
                            enabled = state.hasChanges && !state.isSaving,
                            loading = state.isSaving,
                            modifier = Modifier.weight(1.4f),
                        )
                    }
                }
            }
        }
    }
}
