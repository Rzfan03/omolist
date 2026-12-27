package com.omo.music.feature.search

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
internal fun DetailHeader(
    title: String,
    subtitle: String?,
    artworkUrl: String?,
    modifier: Modifier = Modifier,
    shape: Shape = OmoTheme.shapes.medium,
    fallbackIcon: ImageVector,
    secondaryLine: String? = null,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Artwork(
            url = artworkUrl,
            contentDescription = title,
            modifier = Modifier.size(124.dp),
            shape = shape,
            fallbackIcon = fallbackIcon,
        )
        Spacer(Modifier.width(OmoSpacing.lg))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = OmoTheme.typography.titleLarge,
                color = colors.primaryText,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
            )
            if (!subtitle.isNullOrBlank()) {
                Spacer(Modifier.height(OmoSpacing.xs))
                Text(
                    text = subtitle,
                    style = OmoTheme.typography.bodyMedium,
                    color = colors.secondaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            if (!secondaryLine.isNullOrBlank()) {
                Spacer(Modifier.height(OmoSpacing.xxs))
                Text(
                    text = secondaryLine,
                    style = OmoTheme.typography.caption,
                    color = colors.mutedText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
internal fun DetailPlayButtons(
    onPlay: () -> Unit,
    onShuffle: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
        horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
    ) {
        GlassButton(
            text = "Play",
            onClick = onPlay,
            icon = Icons.Rounded.PlayArrow,
            enabled = enabled,
            modifier = Modifier.weight(1f),
        )
        GlassButton(
            text = "Shuffle",
            onClick = onShuffle,
            icon = Icons.Rounded.Shuffle,
            style = GlassButtonStyle.Secondary,
            enabled = enabled,
            modifier = Modifier.weight(1f),
        )
    }
}
