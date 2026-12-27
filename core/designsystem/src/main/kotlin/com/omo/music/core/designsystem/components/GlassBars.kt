package com.omo.music.core.designsystem.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun GlassTopBar(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    showBrandMark: Boolean = false,
    actions: @Composable RowScope.() -> Unit = {},
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .heightIn(min = 60.dp)
            .padding(horizontal = OmoSpacing.md, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            GlassIconButton(
                icon = Icons.Rounded.ArrowBack,
                contentDescription = "Back",
                onClick = onBack,
                container = false,
            )
            Spacer(Modifier.width(OmoSpacing.xs))
        } else if (showBrandMark) {
            OmoLogoMark(
                modifier = Modifier
                    .padding(start = OmoSpacing.sm)
                    .size(28.dp),
                tint = colors.primaryText,
            )
            Spacer(Modifier.width(10.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = OmoTheme.typography.titleLarge,
                color = colors.primaryText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    style = OmoTheme.typography.caption,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        actions()
    }
}

data class GlassNavItem(
    val label: String,
    val icon: ImageVector,
)

@Composable
fun GlassNavigationBar(
    items: List<GlassNavItem>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    val reducedTransparency = OmoTheme.glass.reducedTransparency
    Row(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm)
            .glass(shape = OmoShapes.extraLarge, strong = true, elevation = 12.dp)
            .padding(horizontal = OmoSpacing.sm, vertical = OmoSpacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        items.forEachIndexed { index, item ->
            val selected = index == selectedIndex
            val fill = when {
                selected && reducedTransparency -> colors.surfaceHigh
                selected -> colors.glassSurfaceStrong
                else -> Color.Transparent
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(OmoShapes.pill)
                    .background(fill, OmoShapes.pill)
                    .selectable(
                        selected = selected,
                        role = Role.Tab,
                        onClick = { onSelect(index) },
                    )
                    .padding(vertical = OmoSpacing.sm),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Icon(
                    imageVector = item.icon,
                    contentDescription = null,
                    tint = if (selected) colors.accent else colors.secondaryText,
                    modifier = Modifier.size(24.dp),
                )
                Spacer(Modifier.height(OmoSpacing.xxs))
                Text(
                    text = item.label,
                    style = OmoTheme.typography.labelMedium,
                    color = if (selected) colors.primaryText else colors.secondaryText,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
fun GlassTabBar(
    tabs: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
    scrollable: Boolean = true,
    horizontalPadding: Dp = 20.dp,
) {
    val colors = OmoTheme.colors
    val rowModifier = if (scrollable) {
        Modifier.horizontalScroll(rememberScrollState())
    } else {
        Modifier
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .then(rowModifier)
            .padding(horizontal = horizontalPadding),
        horizontalArrangement = Arrangement.spacedBy(OmoSpacing.sm),
    ) {
        tabs.forEachIndexed { index, label ->
            val selected = index == selectedIndex
            val containerModifier = if (selected) {
                Modifier.clip(OmoShapes.pill).background(colors.accent, OmoShapes.pill)
            } else {
                Modifier.glass(shape = OmoShapes.pill)
            }
            val itemModifier = if (scrollable) Modifier else Modifier.weight(1f)
            Box(
                modifier = itemModifier
                    .then(containerModifier)
                    .selectable(selected = selected, role = Role.Tab, onClick = { onSelect(index) })
                    .heightIn(min = 44.dp)
                    .padding(horizontal = OmoSpacing.md),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label,
                    style = OmoTheme.typography.labelLarge,
                    color = if (selected) colors.onAccent else colors.primaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun GlassSearchBar(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    onSearch: (() -> Unit)? = null,
    onClear: (() -> Unit)? = null,
    leadingIcon: ImageVector = Icons.Rounded.Search,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 54.dp)
            .glass(shape = OmoShapes.pill, strong = true)
            .padding(start = OmoSpacing.lg, end = OmoSpacing.xs),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = leadingIcon,
            contentDescription = null,
            tint = colors.secondaryText,
            modifier = Modifier.size(20.dp),
        )
        Spacer(Modifier.width(10.dp))
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            singleLine = true,
            textStyle = OmoTheme.typography.bodyLarge.copy(color = colors.primaryText),
            cursorBrush = SolidColor(colors.accent),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { onSearch?.invoke() }),
            modifier = Modifier.weight(1f),
            decorationBox = { innerTextField ->
                Box(contentAlignment = Alignment.CenterStart) {
                    if (value.isEmpty()) {
                        Text(
                            text = placeholder,
                            style = OmoTheme.typography.bodyLarge,
                            color = colors.mutedText,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    innerTextField()
                }
            },
        )
        if (value.isNotEmpty()) {
            IconButton(onClick = { (onClear ?: { onValueChange("") }).invoke() }) {
                Icon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = "Clear search",
                    tint = colors.secondaryText,
                    modifier = Modifier.size(20.dp),
                )
            }
        } else {
            Spacer(Modifier.width(OmoSpacing.md))
        }
    }
}

@Composable
fun GlassMiniPlayer(
    song: Song?,
    isPlaying: Boolean,
    progress: Float,
    onClick: () -> Unit,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit,
    modifier: Modifier = Modifier,
    showNext: Boolean = true,
) {
    if (song == null) return
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .glass(shape = OmoShapes.large, strong = true, elevation = 8.dp)
            .clip(OmoShapes.large)
            .clickable(role = Role.Button, onClickLabel = "Open full player", onClick = onClick),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 10.dp, end = 6.dp, top = OmoSpacing.sm, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Artwork(
                url = song.artworkUrl,
                contentDescription = null,
                modifier = Modifier.size(44.dp),
                shape = OmoShapes.small,
            )
            Spacer(Modifier.width(OmoSpacing.md))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = song.title,
                    style = OmoTheme.typography.titleSmall,
                    color = colors.primaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = song.artist,
                    style = OmoTheme.typography.bodySmall,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            GlassIconButton(
                icon = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                contentDescription = if (isPlaying) "Pause" else "Play",
                onClick = onTogglePlay,
                container = false,
            )
            if (showNext) {
                GlassIconButton(
                    icon = Icons.Rounded.SkipNext,
                    contentDescription = "Next track",
                    onClick = onNext,
                    container = false,
                )
            }
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp)
                .height(2.dp)
                .clip(OmoShapes.pill)
                .background(colors.divider),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(progress.coerceIn(0f, 1f))
                    .height(2.dp)
                    .background(colors.accent),
            )
        }
        Spacer(Modifier.height(OmoSpacing.sm))
    }
}
