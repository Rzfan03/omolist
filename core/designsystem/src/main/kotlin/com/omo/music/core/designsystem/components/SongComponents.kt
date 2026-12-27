package com.omo.music.core.designsystem.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Album
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.omo.music.core.common.formatDurationMs
import com.omo.music.core.common.trackCountLabel
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Album
import com.omo.music.domain.model.CatalogItem
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing

@Composable
fun SongRow(
    song: Song,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    isPlaying: Boolean = false,
    onMore: (() -> Unit)? = null,
    trailingText: String? = null,
    leadingText: String? = null,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(OmoShapes.medium)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = OmoSpacing.xs, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leadingText != null) {
            Text(
                text = leadingText,
                style = OmoTheme.typography.caption,
                color = colors.mutedText,
                textAlign = TextAlign.Center,
                modifier = Modifier.width(24.dp),
            )
            Spacer(Modifier.width(6.dp))
        }
        Box(
            modifier = Modifier.size(48.dp),
            contentAlignment = Alignment.Center,
        ) {
            Artwork(
                url = song.artworkUrl,
                contentDescription = null,
                modifier = Modifier.fillMaxSize(),
                shape = OmoShapes.small,
            )
            if (isPlaying) {
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .clip(OmoShapes.small)
                        .background(colors.scrim.copy(alpha = 0.55f)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.GraphicEq,
                        contentDescription = "Now playing",
                        tint = colors.primaryText,
                        modifier = Modifier.size(22.dp),
                    )
                }
            }
        }
        Spacer(Modifier.width(OmoSpacing.md))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = song.title,
                style = OmoTheme.typography.titleSmall,
                color = if (isPlaying) colors.accent else colors.primaryText,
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
        val trailing = trailingText ?: formatDurationMs(song.duration).takeIf { it != "--:--" }
        if (trailing != null) {
            Spacer(Modifier.width(OmoSpacing.sm))
            Text(
                text = trailing,
                style = OmoTheme.typography.caption,
                color = colors.mutedText,
            )
        }
        if (onMore != null) {
            GlassIconButton(
                icon = Icons.Rounded.MoreVert,
                contentDescription = "More options for ${song.title}",
                onClick = onMore,
                container = false,
            )
        }
    }
}

private data class CatalogCardVisuals(
    val title: String,
    val subtitle: String,
    val artworkUrl: String?,
    val shape: androidx.compose.ui.graphics.Shape,
    val fallbackIcon: androidx.compose.ui.graphics.vector.ImageVector,
)

private fun CatalogItem.visuals(): CatalogCardVisuals = when (this) {
    is CatalogItem.SongItem -> CatalogCardVisuals(
        title = song.title,
        subtitle = song.artist,
        artworkUrl = song.artworkUrl,
        shape = OmoShapes.large,
        fallbackIcon = Icons.Rounded.QueueMusic,
    )
    is CatalogItem.AlbumItem -> CatalogCardVisuals(
        title = album.title,
        subtitle = album.artistName ?: "Album",
        artworkUrl = album.artworkUrl,
        shape = OmoShapes.large,
        fallbackIcon = Icons.Rounded.Album,
    )
    is CatalogItem.ArtistItem -> CatalogCardVisuals(
        title = artist.name,
        subtitle = "Artist",
        artworkUrl = artist.artworkUrl,
        shape = CircleShape,
        fallbackIcon = Icons.Rounded.Person,
    )
    is CatalogItem.PlaylistItem -> CatalogCardVisuals(
        title = playlist.name,
        subtitle = playlist.author ?: "Playlist",
        artworkUrl = playlist.artworkUrl,
        shape = OmoShapes.large,
        fallbackIcon = Icons.Rounded.QueueMusic,
    )
}

@Composable
fun CatalogCard(
    item: CatalogItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    width: Dp = 148.dp,
) {
    val colors = OmoTheme.colors
    val visuals = item.visuals()
    Column(
        modifier = modifier
            .width(width)
            .clip(OmoShapes.large)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(bottom = OmoSpacing.xs),
    ) {
        Artwork(
            url = visuals.artworkUrl,
            contentDescription = visuals.title,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1f),
            shape = visuals.shape,
            fallbackIcon = visuals.fallbackIcon,
        )
        Spacer(Modifier.height(OmoSpacing.sm))
        Text(
            text = visuals.title,
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = visuals.subtitle,
            style = OmoTheme.typography.bodySmall,
            color = colors.secondaryText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun CatalogListRow(
    item: CatalogItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    val visuals = item.visuals()
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(OmoShapes.medium)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = OmoSpacing.xs, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Artwork(
            url = visuals.artworkUrl,
            contentDescription = visuals.title,
            modifier = Modifier.size(52.dp),
            shape = if (item is CatalogItem.ArtistItem) CircleShape else OmoShapes.small,
            fallbackIcon = visuals.fallbackIcon,
        )
        Spacer(Modifier.width(OmoSpacing.md))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = visuals.title,
                style = OmoTheme.typography.titleSmall,
                color = colors.primaryText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = visuals.subtitle,
                style = OmoTheme.typography.bodySmall,
                color = colors.secondaryText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = colors.mutedText,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
fun PlaylistCard(
    playlist: Playlist,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    width: Dp = 152.dp,
) {
    val colors = OmoTheme.colors
    Column(
        modifier = modifier
            .width(width)
            .clip(OmoShapes.large)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(bottom = OmoSpacing.xs),
    ) {
        Artwork(
            url = playlist.artworkUri,
            contentDescription = playlist.name,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1f),
            shape = OmoShapes.large,
            fallbackIcon = Icons.Rounded.QueueMusic,
        )
        Spacer(Modifier.height(OmoSpacing.sm))
        Text(
            text = playlist.name,
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = trackCountLabel(playlist.trackCount),
            style = OmoTheme.typography.bodySmall,
            color = colors.secondaryText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/** Compact row used in library tabs for albums and artists. */
@Composable
fun AlbumRow(
    album: Album,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    CatalogListRow(item = CatalogItem.AlbumItem(album), onClick = onClick, modifier = modifier)
}
