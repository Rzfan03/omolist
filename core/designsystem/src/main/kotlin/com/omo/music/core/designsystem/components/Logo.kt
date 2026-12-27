package com.omo.music.core.designsystem.components

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import com.omo.music.core.designsystem.theme.OmoTheme

/**
 * OMO's mark: three concentric rings like a record seen from above, with a solid spindle.
 * It reappears in the launcher icon, splash screen, login screen and top bar as the identity motif.
 */
@Composable
fun OmoLogoMark(
    modifier: Modifier = Modifier,
    tint: Color = OmoTheme.colors.primaryText,
) {
    Canvas(modifier = modifier) {
        val min = size.minDimension
        val stroke = min * 0.07f
        drawCircle(
            color = tint,
            radius = min * 0.44f - stroke / 2f,
            style = Stroke(width = stroke),
        )
        drawCircle(
            color = tint,
            radius = min * 0.27f,
            style = Stroke(width = stroke),
        )
        drawCircle(
            color = tint,
            radius = min * 0.09f,
            center = center,
        )
    }
}
