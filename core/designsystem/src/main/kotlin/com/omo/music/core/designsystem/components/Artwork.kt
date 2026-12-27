package com.omo.music.core.designsystem.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.matchParentSize
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme

/**
 * Artwork loader with a graceful fallback. The placeholder icon sits underneath the image, so a
 * missing, slow or broken image never leaves an empty box.
 */
@Composable
fun Artwork(
    url: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    shape: Shape = OmoShapes.medium,
    fallbackIcon: ImageVector = Icons.Rounded.MusicNote,
) {
    val colors = OmoTheme.colors
    Box(
        modifier = modifier
            .clip(shape)
            .background(colors.placeholder),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = fallbackIcon,
            contentDescription = null,
            tint = colors.secondaryText,
            modifier = Modifier.fillMaxSize(0.36f),
        )
        if (!url.isNullOrBlank()) {
            AsyncImage(
                model = ImageRequest.Builder(LocalContext.current)
                    .data(url)
                    .crossfade(180)
                    .build(),
                contentDescription = contentDescription,
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize(),
            )
        }
    }
}

/**
 * Atmospheric artwork layer behind the full player. This is the only place where a real blur
 * effect is applied, and only when the device supports it and the user has not reduced
 * transparency. Everywhere else glass surfaces stay translucent without backdrop sampling.
 */
@Composable
fun ArtworkBackdrop(
    url: String?,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    val glass = OmoTheme.glass
    val darkTheme = OmoTheme.darkTheme
    Box(
        modifier = modifier
            .fillMaxSize()
            .clipToBounds()
            .background(colors.background),
    ) {
        if (!url.isNullOrBlank() && glass.dynamicArtworkBackground) {
            val blurModifier = if (glass.useBlur) {
                Modifier.blur(
                    radius = glass.effectiveBlurDp.dp,
                    edgeTreatment = BlurredEdgeTreatment.Unbounded,
                )
            } else {
                Modifier
            }
            val imageAlpha = if (glass.reducedTransparency) 0.25f else 0.55f
            AsyncImage(
                model = ImageRequest.Builder(LocalContext.current)
                    .data(url)
                    .crossfade(220)
                    .build(),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .matchParentSize()
                    .then(blurModifier)
                    .alpha(imageAlpha),
            )
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        Brush.verticalGradient(
                            listOf(
                                colors.background.copy(alpha = if (darkTheme) 0.45f else 0.6f),
                                colors.background.copy(alpha = 0.82f),
                                colors.background,
                            )
                        )
                    ),
            )
        } else if (!url.isNullOrBlank() && !glass.dynamicArtworkBackground) {
            Box(Modifier.fillMaxSize().background(colors.background))
        }
    }
}

/** Fallback banner canvas shown when a profile has no banner image. */
@Composable
fun GlassBannerPlaceholder(modifier: Modifier = Modifier) {
    val colors = OmoTheme.colors
    Box(
        modifier = modifier.background(
            Brush.linearGradient(listOf(colors.surfaceHigh, colors.surface, colors.background))
        ),
        contentAlignment = Alignment.Center,
    ) {
        OmoLogoMark(
            modifier = Modifier.fillMaxSize(0.34f),
            tint = colors.mutedText.copy(alpha = 0.65f),
        )
    }
}
