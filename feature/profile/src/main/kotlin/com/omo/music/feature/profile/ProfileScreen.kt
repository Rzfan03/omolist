package com.omo.music.feature.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassCard
import com.omo.music.core.designsystem.components.GlassPanel
import com.omo.music.core.designsystem.components.GlassProfileHeader
import com.omo.music.core.designsystem.components.GlassProfileSection
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.components.PlaylistCard
import com.omo.music.core.designsystem.components.SongRow
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing

/**
 * Profile page: banner, avatar, identity, playlists and liked music. Both content sections read
 * from the same local library as the Library tab, so changes made anywhere show up here at once.
 */
@Composable
fun ProfileScreen(
    state: ProfileUiState,
    onEditProfile: () -> Unit,
    onPlaylistClick: (Long) -> Unit,
    onOpenLibrary: () -> Unit,
    onPlaySongs: (List<Song>, Int) -> Unit,
    onSongMore: (Song) -> Unit,
    onSignOutClick: () -> Unit,
    modifier: Modifier = Modifier,
    playingSongId: String? = null,
) {
    val colors = OmoTheme.colors
    val profile = state.profile
    val error = state.error
    when {
        state.isLoading && profile == null -> OmoLoadingState(
            message = "Loading your profile...",
            modifier = modifier.padding(top = 64.dp),
        )
        error != null && profile == null -> OmoErrorState(
            title = "Could not load your profile",
            message = error,
            modifier = modifier.padding(top = OmoSpacing.huge),
        )
        profile != null -> {
            val likedSongs = state.likedSongs
            LazyColumn(
                modifier = modifier.fillMaxSize(),
                contentPadding = PaddingValues(top = OmoSpacing.sm, bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(OmoSpacing.xl),
            ) {
                item(key = "header") {
                    GlassProfileHeader(
                        profile = profile,
                        onEditProfile = onEditProfile,
                        modifier = Modifier.padding(horizontal = OmoSpacing.xl),
                    )
                }
                item(key = "playlists") {
                    GlassProfileSection(
                        title = "Playlists",
                        subtitle = if (state.playlists.isEmpty()) null else {
                            if (state.playlists.size == 1) "1 playlist" else "${state.playlists.size} playlists"
                        },
                        actionLabel = if (state.playlists.isEmpty()) null else "See all",
                        onAction = if (state.playlists.isEmpty()) null else onOpenLibrary,
                        modifier = Modifier.padding(horizontal = OmoSpacing.xl),
                    ) {
                        if (state.playlists.isEmpty()) {
                            InlineEmptyCard(
                                icon = Icons.Rounded.Info,
                                text = "No playlists yet. Create one from the Library tab or from any song's menu.",
                            )
                        } else {
                            LazyRow(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(OmoSpacing.md),
                            ) {
                                itemsIndexed(
                                    items = state.playlists,
                                    key = { _, playlist -> "profile_playlist:${playlist.id}" },
                                ) { _, playlist ->
                                    PlaylistCard(
                                        playlist = playlist,
                                        onClick = { onPlaylistClick(playlist.id) },
                                    )
                                }
                            }
                        }
                    }
                }
                item(key = "liked") {
                    GlassProfileSection(
                        title = "Liked music",
                        subtitle = if (likedSongs.isEmpty()) null else {
                            if (likedSongs.size == 1) "1 song" else "${likedSongs.size} songs"
                        },
                        actionLabel = if (likedSongs.isEmpty()) null else "See all",
                        onAction = if (likedSongs.isEmpty()) null else onOpenLibrary,
                        modifier = Modifier.padding(horizontal = OmoSpacing.xl),
                    ) {
                        if (likedSongs.isEmpty()) {
                            InlineEmptyCard(
                                icon = Icons.Rounded.FavoriteBorder,
                                text = "Songs you like will show up here. Tap the heart on any track to add it.",
                            )
                        } else {
                            GlassPanel(
                                modifier = Modifier.fillMaxWidth(),
                                contentPadding = PaddingValues(horizontal = OmoSpacing.sm, vertical = 6.dp),
                            ) {
                                likedSongs.take(5).forEachIndexed { index, song ->
                                    SongRow(
                                        song = song,
                                        onClick = { onPlaySongs(likedSongs, index) },
                                        isPlaying = song.id == playingSongId,
                                        onMore = { onSongMore(song) },
                                    )
                                }
                                if (likedSongs.size > 5) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(top = OmoSpacing.xs),
                                        horizontalArrangement = Arrangement.Center,
                                    ) {
                                        GlassButton(
                                            text = "See all ${likedSongs.size} liked songs",
                                            onClick = onOpenLibrary,
                                            style = GlassButtonStyle.Secondary,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
                item(key = "account") {
                    GlassPanel(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = OmoSpacing.xl),
                    ) {
                        Text(
                            text = "Local profile",
                            style = OmoTheme.typography.titleMedium,
                            color = colors.primaryText,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "This profile lives only on this device. A username is not a password, and it does not secure your data.",
                            style = OmoTheme.typography.bodySmall,
                            color = colors.secondaryText,
                        )
                        Spacer(Modifier.height(14.dp))
                        GlassButton(
                            text = "Sign out and reset",
                            onClick = onSignOutClick,
                            icon = Icons.Rounded.Logout,
                            style = GlassButtonStyle.Secondary,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
            }
        }
        else -> OmoEmptyState(
            icon = Icons.Rounded.Info,
            title = "No profile on this device",
            message = "Create a username to set up your local profile.",
            modifier = modifier.padding(top = OmoSpacing.huge),
        )
    }
}

@Composable
private fun InlineEmptyCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    text: String,
) {
    val colors = OmoTheme.colors
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        shape = OmoTheme.shapes.medium,
        contentPadding = PaddingValues(OmoSpacing.lg),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = colors.mutedText,
                modifier = Modifier.padding(top = OmoSpacing.xxs),
            )
            Spacer(Modifier.width(10.dp))
            Text(
                text = text,
                style = OmoTheme.typography.bodyMedium,
                color = colors.secondaryText,
            )
        }
    }
}
