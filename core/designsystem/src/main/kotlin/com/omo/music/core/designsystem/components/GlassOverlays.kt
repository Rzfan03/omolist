package com.omo.music.core.designsystem.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.designsystem.theme.OmoSpacing

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlassBottomSheet(
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    scrollable: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = OmoTheme.colors
    ModalBottomSheet(
        onDismissRequest = onDismissRequest,
        modifier = modifier,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = Color.Transparent,
        contentColor = colors.primaryText,
        scrimColor = colors.scrim,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = OmoSpacing.md, bottom = OmoSpacing.sm)
                    .size(width = 40.dp, height = 4.dp)
                    .clip(OmoShapes.pill)
                    .background(colors.glassBorder),
            )
        },
    ) {
        val scrollModifier = if (scrollable) Modifier.verticalScroll(rememberScrollState()) else Modifier
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .glass(shape = OmoShapes.sheet, strong = true)
                .navigationBarsPadding()
                .then(scrollModifier)
                .padding(horizontal = OmoSpacing.xl)
                .padding(top = OmoSpacing.sm, bottom = OmoSpacing.xl),
            content = content,
        )
    }
}

@Composable
fun GlassDialog(
    title: String,
    onDismissRequest: () -> Unit,
    confirmText: String,
    onConfirm: () -> Unit,
    modifier: Modifier = Modifier,
    dismissText: String? = "Cancel",
    confirmEnabled: Boolean = true,
    confirmLoading: Boolean = false,
    content: @Composable ColumnScope.() -> Unit = {},
) {
    val colors = OmoTheme.colors
    Dialog(
        onDismissRequest = onDismissRequest,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .padding(horizontal = OmoSpacing.xxl),
            contentAlignment = Alignment.Center,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .glass(shape = OmoShapes.extraLarge, strong = true, elevation = 24.dp)
                    .padding(22.dp),
            ) {
                Text(
                    text = title,
                    style = OmoTheme.typography.titleLarge,
                    color = colors.primaryText,
                )
                Spacer(Modifier.height(OmoSpacing.md))
                content()
                Spacer(Modifier.height(OmoSpacing.xl))
                Row(modifier = Modifier.fillMaxWidth()) {
                    if (dismissText != null) {
                        GlassButton(
                            text = dismissText,
                            onClick = onDismissRequest,
                            style = GlassButtonStyle.Secondary,
                            enabled = !confirmLoading,
                            modifier = Modifier.weight(1f),
                        )
                        Spacer(Modifier.width(10.dp))
                    }
                    GlassButton(
                        text = confirmText,
                        onClick = onConfirm,
                        enabled = confirmEnabled,
                        loading = confirmLoading,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}

/** Shared row used inside the song action sheet and playlist picker. */
@Composable
fun SheetActionRow(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    tint: Color? = null,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(OmoShapes.medium)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = OmoSpacing.xs),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = tint ?: colors.secondaryText,
                modifier = Modifier.size(22.dp),
            )
            Spacer(Modifier.width(14.dp))
        }
        Text(
            text = label,
            style = OmoTheme.typography.bodyLarge,
            color = tint ?: colors.primaryText,
            modifier = Modifier.weight(1f),
        )
    }
}
