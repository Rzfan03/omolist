package com.omo.music.core.designsystem.components

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import com.omo.music.core.designsystem.theme.OmoTheme
import androidx.compose.foundation.layout.fillMaxWidth

/** Single-field dialog used for creating and renaming playlists. */
@Composable
fun TextInputDialog(
    title: String,
    label: String,
    confirmText: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit,
    modifier: Modifier = Modifier,
    initialValue: String = "",
    placeholder: String? = null,
    helperText: String? = null,
    maxLength: Int = 60,
    confirmLoading: Boolean = false,
) {
    var value by rememberSaveable { mutableStateOf(initialValue) }
    GlassDialog(
        title = title,
        onDismissRequest = { if (!confirmLoading) onDismiss() },
        confirmText = confirmText,
        onConfirm = { onConfirm(value.trim()) },
        confirmEnabled = value.isNotBlank(),
        confirmLoading = confirmLoading,
        modifier = modifier,
    ) {
        GlassTextField(
            value = value,
            onValueChange = { value = it.replace("\n", " ").take(maxLength) },
            label = label,
            placeholder = placeholder,
            helperText = helperText,
            singleLine = true,
            enabled = !confirmLoading,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

/** Two-button confirmation used for destructive or irreversible actions. */
@Composable
fun ConfirmDialog(
    title: String,
    message: String,
    confirmText: String,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
    modifier: Modifier = Modifier,
    confirmLoading: Boolean = false,
    messageStyle: TextStyle = OmoTheme.typography.bodyMedium,
) {
    GlassDialog(
        title = title,
        onDismissRequest = { if (!confirmLoading) onDismiss() },
        confirmText = confirmText,
        onConfirm = onConfirm,
        confirmEnabled = !confirmLoading,
        confirmLoading = confirmLoading,
        modifier = modifier,
    ) {
        Text(
            text = message,
            style = messageStyle,
            color = OmoTheme.colors.secondaryText,
        )
    }
}
