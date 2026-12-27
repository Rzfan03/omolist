package com.omo.music.core.designsystem.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * The single glass surface treatment used across OMO.
 *
 * Glass panels are translucent fills with a hairline border, sitting over atmospheric artwork
 * layers. Backdrop blur in Compose is only used on those background layers (see ArtworkBackdrop);
 * panel fills stay cheap. When reduced transparency is on, or the device is low on memory, the same
 * signature falls back to opaque tokens so contrast never depends on what is behind the panel.
 */
@Composable
fun Modifier.glass(
    shape: Shape = OmoShapes.large,
    strong: Boolean = false,
    elevation: Dp = 0.dp,
): Modifier {
    val colors = OmoTheme.colors
    val config = OmoTheme.glass
    val fill = when {
        config.reducedTransparency -> if (strong) colors.surfaceHigh else colors.surface
        strong -> colors.glassSurfaceStrong
        else -> colors.glassSurface
    }
    val stroke = if (config.reducedTransparency) colors.divider else colors.glassBorder
    val base = if (elevation > 0.dp) {
        shadow(
            elevation = elevation,
            shape = shape,
            clip = false,
            ambientColor = Color.Black.copy(alpha = 0.22f),
            spotColor = Color.Black.copy(alpha = 0.28f),
        )
    } else {
        this
    }
    return base
        .clip(shape)
        .background(fill, shape)
        .border(width = 1.dp, color = stroke, shape = shape)
}

/** Frosted card for grouped content. Uses a medium-to-large radius so cards never look like pills. */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    shape: Shape = OmoShapes.large,
    strong: Boolean = false,
    onClick: (() -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(OmoSpacing.lg),
    content: @Composable ColumnScope.() -> Unit,
) {
    val clickModifier = if (onClick != null) {
        Modifier.clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }
    Column(
        modifier = modifier
            .glass(shape = shape, strong = strong)
            .then(clickModifier)
            .padding(contentPadding),
        content = content,
    )
}

/** Larger frosted container for a full section or form. */
@Composable
fun GlassPanel(
    modifier: Modifier = Modifier,
    shape: Shape = OmoShapes.extraLarge,
    contentPadding: PaddingValues = PaddingValues(OmoSpacing.xl),
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .glass(shape = shape, strong = true)
            .padding(contentPadding),
        content = content,
    )
}

enum class GlassButtonStyle { Primary, Secondary }

@Composable
fun GlassButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
    style: GlassButtonStyle = GlassButtonStyle.Primary,
) {
    val colors = OmoTheme.colors
    val shape = OmoShapes.pill
    val interactive = enabled && !loading
    val contentColor = if (style == GlassButtonStyle.Primary) colors.onAccent else colors.primaryText
    val containerModifier = if (style == GlassButtonStyle.Primary) {
        val fill = if (enabled) colors.accent else colors.accent.copy(alpha = 0.4f)
        Modifier.clip(shape).background(fill, shape)
    } else {
        Modifier.glass(shape = shape, strong = true)
    }
    Row(
        modifier = modifier
            .heightIn(min = 52.dp)
            .alpha(if (enabled) 1f else 0.55f)
            .then(containerModifier)
            .clickable(
                enabled = interactive,
                role = Role.Button,
                onClick = onClick,
            )
            .padding(horizontal = 22.dp, vertical = OmoSpacing.md),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = contentColor,
                strokeWidth = 2.dp,
                strokeCap = StrokeCap.Round,
            )
            Spacer(Modifier.width(10.dp))
        } else if (icon != null) {
            Icon(imageVector = icon, contentDescription = null, tint = contentColor, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(OmoSpacing.sm))
        }
        Text(
            text = text,
            style = OmoTheme.typography.labelLarge,
            color = contentColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun GlassIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    selected: Boolean = false,
    tint: Color? = null,
    container: Boolean = true,
    size: Dp = 44.dp,
) {
    val colors = OmoTheme.colors
    val iconTint = tint ?: if (selected) colors.accent else colors.primaryText
    val containerModifier = if (container) Modifier.glass(shape = CircleShape, strong = selected) else Modifier
    Box(
        modifier = modifier
            .size(size)
            .alpha(if (enabled) 1f else 0.4f)
            .then(containerModifier)
            .clip(CircleShape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = iconTint,
            modifier = Modifier.size(size * 0.5f),
        )
    }
}

@Composable
fun GlassTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    errorText: String? = null,
    helperText: String? = null,
    singleLine: Boolean = true,
    enabled: Boolean = true,
    maxLines: Int = if (singleLine) 1 else 4,
    keyboardOptions: KeyboardOptions = if (singleLine) KeyboardOptions(keyboardType = KeyboardType.Text) else KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    leadingIcon: ImageVector? = null,
) {
    val colors = OmoTheme.colors
    val shape = OmoShapes.medium
    val borderModifier = if (errorText != null) {
        Modifier.border(1.dp, colors.error, shape)
    } else {
        Modifier
    }
    Column(modifier = modifier.alpha(if (enabled) 1f else 0.6f)) {
        Text(
            text = label,
            style = OmoTheme.typography.labelLarge,
            color = colors.secondaryText,
            modifier = Modifier.padding(start = OmoSpacing.xs, bottom = 6.dp),
        )
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = singleLine,
            maxLines = maxLines,
            textStyle = OmoTheme.typography.bodyLarge.copy(color = colors.primaryText),
            cursorBrush = SolidColor(colors.accent),
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { innerTextField ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .glass(shape = shape)
                        .then(borderModifier)
                        .padding(horizontal = OmoSpacing.lg, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (leadingIcon != null) {
                        Icon(
                            imageVector = leadingIcon,
                            contentDescription = null,
                            tint = colors.secondaryText,
                            modifier = Modifier.size(20.dp),
                        )
                        Spacer(Modifier.width(10.dp))
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        if (value.isEmpty() && placeholder != null) {
                            Text(
                                text = placeholder,
                                style = OmoTheme.typography.bodyLarge,
                                color = colors.mutedText,
                                maxLines = if (singleLine) 1 else maxLines,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        innerTextField()
                    }
                }
            },
        )
        val support = errorText ?: helperText
        if (support != null) {
            Text(
                text = support,
                style = OmoTheme.typography.bodySmall,
                color = if (errorText != null) colors.error else colors.mutedText,
                modifier = Modifier.padding(start = OmoSpacing.xs, top = 6.dp),
            )
        }
    }
}

@Composable
fun GlassSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onValueChangeFinished: (() -> Unit)? = null,
) {
    val colors = OmoTheme.colors
    Slider(
        value = value.coerceIn(0f, 1f),
        onValueChange = onValueChange,
        modifier = modifier.defaultMinSize(minHeight = 44.dp),
        enabled = enabled,
        onValueChangeFinished = onValueChangeFinished,
        colors = SliderDefaults.colors(
            thumbColor = colors.accent,
            activeTrackColor = colors.accent,
            inactiveTrackColor = colors.divider,
            activeTickColor = Color.Transparent,
            inactiveTickColor = Color.Transparent,
            disabledThumbColor = colors.mutedText,
            disabledActiveTrackColor = colors.mutedText,
            disabledInactiveTrackColor = colors.divider,
        ),
    )
}

/**
 * Labelled slider with a live value label. [onChange] fires while dragging for previews and
 * [onChangeFinished] fires once on release so callers can persist a single write.
 */
@Composable
fun GlassSliderRow(
    label: String,
    valueText: String,
    value: Float,
    onChange: (Float) -> Unit,
    onChangeFinished: (Float) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    note: String? = null,
) {
    val colors = OmoTheme.colors
    var lastFraction by remember { mutableFloatStateOf(value) }
    LaunchedEffect(value) { lastFraction = value }
    Column(modifier = modifier.fillMaxWidth()) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = label,
                style = OmoTheme.typography.titleSmall,
                color = if (enabled) colors.primaryText else colors.mutedText,
                modifier = Modifier.weight(1f),
            )
            Text(
                text = valueText,
                style = OmoTheme.typography.bodySmall,
                color = if (enabled) colors.secondaryText else colors.mutedText,
            )
        }
        GlassSlider(
            value = value,
            onValueChange = { fraction ->
                lastFraction = fraction
                onChange(fraction)
            },
            onValueChangeFinished = { onChangeFinished(lastFraction) },
            enabled = enabled,
            modifier = Modifier.fillMaxWidth(),
        )
        if (note != null) {
            Text(
                text = note,
                style = OmoTheme.typography.caption,
                color = colors.mutedText,
            )
        }
    }
}
