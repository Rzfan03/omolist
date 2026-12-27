package com.omo.music.core.designsystem.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.designsystem.theme.OmoSpacing

/** Common loading / ready / error envelope for screens that depend on one source of data. */
sealed interface LoadState<out T> {
    data object Loading : LoadState<Nothing>
    data class Ready<T>(val data: T) : LoadState<T>
    data class Error(val message: String) : LoadState<Nothing>
}

@Composable
fun OmoLoadingState(
    modifier: Modifier = Modifier,
    message: String = "Loading...",
) {
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(OmoSpacing.xxxl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        CircularProgressIndicator(
            modifier = Modifier.size(32.dp),
            color = colors.accent,
            strokeWidth = 2.5.dp,
        )
        Spacer(Modifier.height(OmoSpacing.lg))
        Text(
            text = message,
            style = OmoTheme.typography.bodyMedium,
            color = colors.secondaryText,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
fun OmoErrorState(
    message: String,
    modifier: Modifier = Modifier,
    title: String = "Something went wrong",
    retryLabel: String = "Try again",
    onRetry: (() -> Unit)? = null,
) {
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(OmoSpacing.xxxl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(
            imageVector = Icons.Rounded.CloudOff,
            contentDescription = null,
            tint = colors.secondaryText,
            modifier = Modifier.size(40.dp),
        )
        Spacer(Modifier.height(14.dp))
        Text(
            text = title,
            style = OmoTheme.typography.titleMedium,
            color = colors.primaryText,
            textAlign = TextAlign.Center,
        )
        if (message.isNotBlank() && message != title) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = message,
                style = OmoTheme.typography.bodyMedium,
                color = colors.secondaryText,
                textAlign = TextAlign.Center,
            )
        }
        if (onRetry != null) {
            Spacer(Modifier.height(18.dp))
            GlassButton(
                text = retryLabel,
                onClick = onRetry,
                style = GlassButtonStyle.Secondary,
            )
        }
    }
}

@Composable
fun OmoEmptyState(
    icon: ImageVector,
    title: String,
    message: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = OmoSpacing.xxl, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = colors.mutedText,
            modifier = Modifier.size(36.dp),
        )
        Spacer(Modifier.height(OmoSpacing.md))
        Text(
            text = title,
            style = OmoTheme.typography.titleMedium,
            color = colors.primaryText,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = message,
            style = OmoTheme.typography.bodyMedium,
            color = colors.secondaryText,
            textAlign = TextAlign.Center,
        )
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(OmoSpacing.lg))
            GlassButton(
                text = actionLabel,
                onClick = onAction,
                style = GlassButtonStyle.Secondary,
            )
        }
    }
}
