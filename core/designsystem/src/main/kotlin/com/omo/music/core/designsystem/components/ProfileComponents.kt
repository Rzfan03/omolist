package com.omo.music.core.designsystem.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.UserProfile
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * Profile header: banner first (GIF or static image, or a branded fallback), then the overlapping
 * avatar, identity text and edit action. This is the visual centrepiece of the Profile page.
 */
@Composable
fun GlassProfileHeader(
    profile: UserProfile,
    onEditProfile: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .glass(shape = OmoShapes.extraLarge, strong = true),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(modifier = Modifier.fillMaxWidth()) {
            val bannerClip = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(192.dp)
                    .clip(bannerClip),
            ) {
                if (!profile.bannerUri.isNullOrBlank()) {
                    Artwork(
                        url = profile.bannerUri,
                        contentDescription = "Profile banner",
                        modifier = Modifier.fillMaxSize(),
                        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
                        fallbackIcon = Icons.Rounded.Image,
                    )
                } else {
                    GlassBannerPlaceholder(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(bannerClip),
                    )
                }
            }
            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .offset(y = 46.dp)
                    .size(96.dp)
                    .clip(CircleShape)
                    .background(colors.background)
                    .padding(OmoSpacing.xs)
                    .clip(CircleShape)
                    .background(colors.surfaceHigh),
                contentAlignment = Alignment.Center,
            ) {
                if (!profile.avatarUri.isNullOrBlank()) {
                    Artwork(
                        url = profile.avatarUri,
                        contentDescription = "Profile photo",
                        modifier = Modifier.fillMaxSize(),
                        shape = CircleShape,
                        fallbackIcon = Icons.Rounded.Person,
                    )
                } else {
                    Icon(
                        imageVector = Icons.Rounded.Person,
                        contentDescription = "Default profile photo",
                        tint = colors.secondaryText,
                        modifier = Modifier.size(46.dp),
                    )
                }
            }
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 54.dp)
                .padding(horizontal = OmoSpacing.xl),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val displayName = profile.displayName?.takeIf { it.isNotBlank() }
            if (displayName != null) {
                Text(
                    text = displayName,
                    style = OmoTheme.typography.headlineSmall,
                    color = colors.primaryText,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(OmoSpacing.xxs))
                Text(
                    text = "@${profile.username}",
                    style = OmoTheme.typography.bodyMedium,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            } else {
                Text(
                    text = "@${profile.username}",
                    style = OmoTheme.typography.headlineSmall,
                    color = colors.primaryText,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            val bio = profile.bio?.takeIf { it.isNotBlank() }
            if (bio != null) {
                Spacer(Modifier.height(OmoSpacing.sm))
                Text(
                    text = bio,
                    style = OmoTheme.typography.bodyMedium,
                    color = colors.secondaryText,
                    textAlign = TextAlign.Center,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(Modifier.height(OmoSpacing.lg))
            GlassButton(
                text = "Edit profile",
                onClick = onEditProfile,
                icon = Icons.Rounded.Edit,
                style = GlassButtonStyle.Secondary,
            )
            Spacer(Modifier.height(OmoSpacing.xl))
        }
    }
}

@Composable
fun GlassProfileSection(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(modifier = modifier.fillMaxWidth()) {
        OmoSectionHeader(
            title = title,
            subtitle = subtitle,
            actionLabel = actionLabel,
            onAction = onAction,
        )
        Spacer(Modifier.height(OmoSpacing.sm))
        content()
    }
}

@Composable
fun OmoSectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = OmoSpacing.xxs),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = OmoTheme.typography.titleLarge,
                color = colors.primaryText,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    style = OmoTheme.typography.bodySmall,
                    color = colors.secondaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (actionLabel != null && onAction != null) {
            TextButton(onClick = onAction) {
                Text(
                    text = actionLabel,
                    style = OmoTheme.typography.labelLarge,
                    color = colors.accent,
                )
            }
        }
    }
}
