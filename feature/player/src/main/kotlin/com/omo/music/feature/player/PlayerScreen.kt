package com.omo.music.feature.player

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.DragHandle
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.MusicOff
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Subtitles
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.omo.music.core.common.formatDurationMs
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.ArtworkBackdrop
import com.omo.music.core.designsystem.components.GlassBottomSheet
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassCard
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.GlassSlider
import com.omo.music.core.designsystem.components.GlassSliderRow
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.glass
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.core.playback.AudioEffectsState
import com.omo.music.core.playback.PlaybackUiState
import com.omo.music.core.playback.RepeatMode
import com.omo.music.core.playback.VisualizerState
import com.omo.music.domain.model.Song
import com.omo.music.core.designsystem.theme.OmoSpacing
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Full player. Artwork supplies the atmosphere through a single blurred backdrop layer; every
 * control sits in a frosted glass card so the text stays readable over any cover.
 */
@Composable
fun PlayerScreen(
    state: PlaybackUiState,
    isFavorite: Boolean,
    onBack: () -> Unit,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onSeek: (Long) -> Unit,
    onToggleShuffle: () -> Unit,
    onCycleRepeat: () -> Unit,
    onToggleFavorite: () -> Unit,
    onPlayAt: (Int) -> Unit,
    onMoveInQueue: (Int, Int) -> Unit,
    onRemoveFromQueue: (Int) -> Unit,
    onClearQueue: () -> Unit,
    onDismissError: () -> Unit,
    onShuffleQueue: () -> Unit = {},
    modifier: Modifier = Modifier,
    onOpenLyrics: () -> Unit = {},
    audioEffects: AudioEffectsState = AudioEffectsState(),
    visualizer: VisualizerState = VisualizerState(),
    audioOutputInfo: String = "Android system audio",
    onSetPlaybackSpeed: (Float) -> Unit = {},
    onSetSleepTimer: (Int?) -> Unit = {},
    onSetEqualizerEnabled: (Boolean) -> Unit = {},
    onSetEqualizerPreset: (Int) -> Unit = {},
    onSetEqualizerBandLevel: (Int, Int) -> Unit = {},
    onSetBassBoost: (Int) -> Unit = {},
    onSetVisualizerEnabled: (Boolean) -> Unit = {},
) {
    val colors = OmoTheme.colors
    val song = state.currentSong
    var showQueue by rememberSaveable { mutableStateOf(false) }
    var showAudio by rememberSaveable { mutableStateOf(false) }

    Box(modifier = modifier.fillMaxSize()) {
        ArtworkBackdrop(url = song?.artworkUrl)
        Column(
            modifier = Modifier
                .fillMaxSize()
                .navigationBarsPadding(),
        ) {
            GlassTopBar(
                title = "Now playing",
                subtitle = song?.album,
                onBack = onBack,
                actions = {
                    if (song != null) {
                        GlassIconButton(
                            icon = Icons.Rounded.Tune,
                            contentDescription = "Audio controls",
                            onClick = { showAudio = true },
                            container = false,
                        )
                        GlassIconButton(
                            icon = Icons.Rounded.Subtitles,
                            contentDescription = "Show lyrics",
                            onClick = onOpenLyrics,
                            container = false,
                        )
                    }
                    if (state.queue.isNotEmpty()) {
                        GlassIconButton(
                            icon = Icons.Rounded.QueueMusic,
                            contentDescription = "Open queue",
                            onClick = { showQueue = true },
                            container = false,
                        )
                    }
                },
            )
            if (song == null) {
                OmoEmptyState(
                    icon = Icons.Rounded.MusicOff,
                    title = "Nothing playing",
                    message = "Pick a song from Home, Search, or your Library and it will start playing here.",
                    modifier = Modifier.fillMaxWidth().padding(top = 72.dp),
                )
                return@Column
            }
            BoxWithConstraints(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center,
            ) {
                val artSize = minOf(maxWidth * 0.74f, maxHeight * 0.94f)
                Artwork(
                    url = song.artworkUrl,
                    contentDescription = "Artwork for ${song.title}",
                    modifier = Modifier.size(artSize),
                    shape = OmoShapes.extraLarge,
                )
            }
            PlayerControlsCard(
                state = state,
                song = song,
                isFavorite = isFavorite,
                onTogglePlay = onTogglePlay,
                onNext = onNext,
                onPrevious = onPrevious,
                onSeek = onSeek,
                onToggleShuffle = onToggleShuffle,
                onCycleRepeat = onCycleRepeat,
                onToggleFavorite = onToggleFavorite,
                onDismissError = onDismissError,
            )
        }
    }

    if (showQueue) {
        QueueSheet(
            queue = state.queue,
            currentIndex = state.currentIndex,
            onDismiss = { showQueue = false },
            onPlayAt = { index ->
                onPlayAt(index)
                showQueue = false
            },
            onMoveInQueue = onMoveInQueue,
            onRemoveFromQueue = onRemoveFromQueue,
            onShuffleQueue = onShuffleQueue,
            onClearQueue = {
                onClearQueue()
                showQueue = false
            },
        )
    }

    if (showAudio) {
        PlayerAudioSheet(
            state = state,
            audioEffects = audioEffects,
            visualizer = visualizer,
            audioOutputInfo = audioOutputInfo,
            onDismiss = { showAudio = false },
            onSetPlaybackSpeed = onSetPlaybackSpeed,
            onSetSleepTimer = onSetSleepTimer,
            onSetEqualizerEnabled = onSetEqualizerEnabled,
            onSetEqualizerPreset = onSetEqualizerPreset,
            onSetEqualizerBandLevel = onSetEqualizerBandLevel,
            onSetBassBoost = onSetBassBoost,
            onSetVisualizerEnabled = onSetVisualizerEnabled,
        )
    }
}

@Composable
private fun PlayerControlsCard(
    state: PlaybackUiState,
    song: Song,
    isFavorite: Boolean,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onSeek: (Long) -> Unit,
    onToggleShuffle: () -> Unit,
    onCycleRepeat: () -> Unit,
    onToggleFavorite: () -> Unit,
    onDismissError: () -> Unit,
) {
    val colors = OmoTheme.colors
    var scrub by remember(song.id) { mutableStateOf<Float?>(null) }
    val progress = scrub ?: state.progress
    val duration = state.durationMs
    val elapsedLabel = formatDurationMs(((progress * duration).toLong()).coerceAtLeast(0L))
    val totalLabel = if (duration > 0L) formatDurationMs(duration) else "--:--"

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .glass(shape = OmoShapes.extraLarge, strong = true)
            .padding(horizontal = OmoSpacing.lg, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = song.title,
                    style = OmoTheme.typography.titleLarge,
                    color = colors.primaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = song.artist,
                    style = OmoTheme.typography.bodyMedium,
                    color = colors.secondaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            GlassIconButton(
                icon = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                contentDescription = if (isFavorite) "Remove from favorites" else "Add to favorites",
                onClick = onToggleFavorite,
                selected = isFavorite,
                tint = if (isFavorite) colors.accent else colors.primaryText,
            )
        }
        Spacer(Modifier.height(OmoSpacing.xxs))
        GlassSlider(
            value = progress,
            onValueChange = { scrub = it },
            onValueChangeFinished = {
                val target = scrub
                if (target != null && duration > 0L) {
                    onSeek((target * duration).toLong().coerceIn(0L, duration))
                }
                scrub = null
            },
            enabled = duration > 0L,
            modifier = Modifier.fillMaxWidth(),
        )
        Row(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = elapsedLabel,
                style = OmoTheme.typography.caption,
                color = colors.secondaryText,
            )
            Spacer(Modifier.weight(1f))
            Text(
                text = totalLabel,
                style = OmoTheme.typography.caption,
                color = colors.secondaryText,
            )
        }
        val error = state.error
        if (error != null) {
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = OmoShapes.medium,
                strong = true,
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = error,
                        style = OmoTheme.typography.bodySmall,
                        color = colors.error,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(Modifier.width(OmoSpacing.sm))
                    GlassButton(
                        text = "Dismiss",
                        onClick = onDismissError,
                        style = GlassButtonStyle.Secondary,
                    )
                }
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = OmoSpacing.xs),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            GlassIconButton(
                icon = Icons.Rounded.Shuffle,
                contentDescription = if (state.shuffleEnabled) "Shuffle on" else "Shuffle off",
                onClick = onToggleShuffle,
                selected = state.shuffleEnabled,
                container = false,
            )
            GlassIconButton(
                icon = Icons.Rounded.SkipPrevious,
                contentDescription = "Previous track",
                onClick = onPrevious,
                container = false,
                enabled = state.hasPrevious,
                size = 48.dp,
            )
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(CircleShape)
                    .background(colors.accent, CircleShape)
                    .clickable(role = Role.Button, onClick = onTogglePlay),
                contentAlignment = Alignment.Center,
            ) {
                if (state.isBuffering) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(28.dp),
                        color = colors.onAccent,
                        strokeWidth = 2.5.dp,
                    )
                } else {
                    Icon(
                        imageVector = if (state.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (state.isPlaying) "Pause" else "Play",
                        tint = colors.onAccent,
                        modifier = Modifier.size(38.dp),
                    )
                }
            }
            GlassIconButton(
                icon = Icons.Rounded.SkipNext,
                contentDescription = "Next track",
                onClick = onNext,
                container = false,
                size = 48.dp,
            )
            val repeatIcon = if (state.repeatMode == RepeatMode.ONE) Icons.Rounded.RepeatOne else Icons.Rounded.Repeat
            GlassIconButton(
                icon = repeatIcon,
                contentDescription = state.repeatMode.label,
                onClick = onCycleRepeat,
                selected = state.repeatMode != RepeatMode.OFF,
                tint = if (state.repeatMode != RepeatMode.OFF) colors.accent else colors.primaryText,
                container = false,
            )
        }
    }
}

@Composable
private fun QueueSheet(
    queue: List<Song>,
    currentIndex: Int,
    onDismiss: () -> Unit,
    onPlayAt: (Int) -> Unit,
    onMoveInQueue: (Int, Int) -> Unit,
    onRemoveFromQueue: (Int) -> Unit,
    onShuffleQueue: () -> Unit,
    onClearQueue: () -> Unit,
) {
    val colors = OmoTheme.colors
    val density = LocalDensity.current
    val rowHeight = 64.dp
    val rowHeightPx = with(density) { rowHeight.toPx() }
    val swipeThresholdPx = with(density) { 72.dp.toPx() }
    val maxSwipePx = with(density) { 112.dp.toPx() }
    val queueKeys = remember(queue) {
        val counts = mutableMapOf<String, Int>()
        queue.map { song ->
            val occurrence = counts.getOrDefault(song.id, 0)
            counts[song.id] = occurrence + 1
            "${song.id}#$occurrence"
        }
    }
    var draggingKey by remember { mutableStateOf<String?>(null) }
    var dragOffset by remember { mutableStateOf(0f) }
    val latestKeys = rememberUpdatedState(queueKeys)
    val latestMove = rememberUpdatedState(onMoveInQueue)
    val listState = rememberLazyListState()
    LaunchedEffect(Unit) {
        if (queue.isNotEmpty()) {
            listState.scrollToItem(currentIndex.coerceIn(0, queue.lastIndex))
        }
    }

    GlassBottomSheet(onDismissRequest = onDismiss) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = OmoSpacing.xs, bottom = OmoSpacing.sm),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Queue",
                    style = OmoTheme.typography.titleLarge,
                    color = colors.primaryText,
                )
                Text(
                    text = if (queue.size == 1) "1 track" else "${queue.size} tracks",
                    style = OmoTheme.typography.caption,
                    color = colors.secondaryText,
                )
            }
        }
        if (queue.isEmpty()) {
            Text(
                text = "The queue is empty. Play a song or use a track menu to add songs to the queue.",
                style = OmoTheme.typography.bodyMedium,
                color = colors.secondaryText,
                modifier = Modifier.padding(vertical = OmoSpacing.md),
            )
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = OmoSpacing.sm),
                horizontalArrangement = Arrangement.spacedBy(OmoSpacing.sm),
            ) {
                GlassButton(
                    text = "Shuffle queue",
                    onClick = onShuffleQueue,
                    style = GlassButtonStyle.Secondary,
                    modifier = Modifier.weight(1f),
                )
                GlassButton(
                    text = "Clear queue",
                    onClick = onClearQueue,
                    style = GlassButtonStyle.Secondary,
                    modifier = Modifier.weight(1f),
                )
            }
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 420.dp),
                contentPadding = PaddingValues(bottom = OmoSpacing.sm),
            ) {
                itemsIndexed(
                    items = queue,
                    key = { index, _ -> queueKeys.getOrElse(index) { "queue:$index" } },
                ) { index, song ->
                    val itemKey = queueKeys.getOrElse(index) { "queue:$index" }
                    val isCurrent = index == currentIndex
                    val isDragging = itemKey == draggingKey
                    var swipeOffset by remember(itemKey) { mutableFloatStateOf(0f) }
                    var swipeDragging by remember(itemKey) { mutableStateOf(false) }
                    val settledSwipe by animateFloatAsState(
                        targetValue = swipeOffset,
                        animationSpec = if (swipeDragging) snap() else tween(durationMillis = 180),
                        label = "queueSwipeOffset",
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(rowHeight)
                            .animateItem()
                            .zIndex(if (isDragging) 1f else 0f)
                            .graphicsLayer {
                                translationY = if (isDragging) dragOffset else 0f
                            },
                    ) {
                        if (settledSwipe < -1f) {
                            Row(
                                modifier = Modifier
                                    .matchParentSize()
                                    .padding(horizontal = OmoSpacing.md),
                                horizontalArrangement = Arrangement.End,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Delete,
                                    contentDescription = null,
                                    tint = colors.error,
                                    modifier = Modifier.size(20.dp),
                                )
                                Spacer(Modifier.width(OmoSpacing.xs))
                                Text(
                                    text = "Remove",
                                    style = OmoTheme.typography.caption,
                                    color = colors.error,
                                )
                            }
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxSize()
                                .graphicsLayer { translationX = settledSwipe }
                                .padding(vertical = OmoSpacing.xxs),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(OmoShapes.medium)
                                    .pointerInput(itemKey) {
                                        detectHorizontalDragGestures(
                                            onDragStart = { swipeDragging = true },
                                            onDragCancel = {
                                                swipeDragging = false
                                                swipeOffset = 0f
                                            },
                                            onDragEnd = {
                                                swipeDragging = false
                                                if (swipeOffset <= -swipeThresholdPx) {
                                                    onRemoveFromQueue(index)
                                                } else {
                                                    swipeOffset = 0f
                                                }
                                            },
                                            onHorizontalDrag = { change, dragAmount ->
                                                change.consume()
                                                swipeOffset = (swipeOffset + dragAmount)
                                                    .coerceIn(-maxSwipePx, 0f)
                                            },
                                        )
                                    }
                                    .clickable(role = Role.Button) { onPlayAt(index) }
                                    .padding(vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = "${index + 1}",
                                    style = OmoTheme.typography.caption,
                                    color = colors.mutedText,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.width(22.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Artwork(
                                    url = song.artworkUrl,
                                    contentDescription = null,
                                    modifier = Modifier.size(42.dp),
                                    shape = OmoShapes.small,
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = song.title,
                                        style = OmoTheme.typography.titleSmall,
                                        color = if (isCurrent) colors.accent else colors.primaryText,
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
                            }
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .pointerInput(itemKey) {
                                        var dragIndex = -1
                                        detectDragGestures(
                                            onDragStart = {
                                                dragIndex = latestKeys.value.indexOf(itemKey)
                                                draggingKey = itemKey
                                                dragOffset = 0f
                                            },
                                            onDragEnd = {
                                                dragIndex = -1
                                                draggingKey = null
                                                dragOffset = 0f
                                            },
                                            onDragCancel = {
                                                dragIndex = -1
                                                draggingKey = null
                                                dragOffset = 0f
                                            },
                                            onDrag = { change, dragAmount ->
                                                change.consume()
                                                dragOffset += dragAmount.y
                                                val keys = latestKeys.value
                                                val from = if (dragIndex in keys.indices) dragIndex else keys.indexOf(itemKey)
                                                if (from >= 0) {
                                                    if (dragOffset > rowHeightPx * 0.5f && from < keys.lastIndex) {
                                                        latestMove.value(from, from + 1)
                                                        dragIndex = from + 1
                                                        dragOffset -= rowHeightPx
                                                    } else if (dragOffset < -rowHeightPx * 0.5f && from > 0) {
                                                        latestMove.value(from, from - 1)
                                                        dragIndex = from - 1
                                                        dragOffset += rowHeightPx
                                                    }
                                                }
                                            },
                                        )
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.DragHandle,
                                    contentDescription = "Drag ${song.title} to reorder the queue",
                                    tint = if (isDragging) colors.accent else colors.secondaryText,
                                    modifier = Modifier.size(22.dp),
                                )
                            }
                            GlassIconButton(
                                icon = Icons.Rounded.Close,
                                contentDescription = "Remove ${song.title} from queue",
                                onClick = { onRemoveFromQueue(index) },
                                container = false,
                                size = 44.dp,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PlayerAudioSheet(
    state: PlaybackUiState,
    audioEffects: AudioEffectsState,
    visualizer: VisualizerState,
    audioOutputInfo: String,
    onDismiss: () -> Unit,
    onSetPlaybackSpeed: (Float) -> Unit,
    onSetSleepTimer: (Int?) -> Unit,
    onSetEqualizerEnabled: (Boolean) -> Unit,
    onSetEqualizerPreset: (Int) -> Unit,
    onSetEqualizerBandLevel: (Int, Int) -> Unit,
    onSetBassBoost: (Int) -> Unit,
    onSetVisualizerEnabled: (Boolean) -> Unit,
) {
    val colors = OmoTheme.colors
    val speedOptions = listOf(0.75f, 1f, 1.25f, 1.5f, 2f)
    val speedLabels = speedOptions.map { option ->
        if (option == option.toInt().toFloat()) "${option.toInt()}x" else "${option}x"
    }
    val selectedSpeed = speedOptions.indexOfFirst { abs(it - state.playbackSpeed) < 0.01f }
    val sleepTabs = listOf("Off", "15 min", "30 min", "60 min")
    val endsAt = state.sleepTimerEndsAtMs
    val endLabel = endsAt?.let { SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(it)) }

    GlassBottomSheet(onDismissRequest = onDismiss, scrollable = true) {
        Text(
            text = "Audio",
            style = OmoTheme.typography.titleLarge,
            color = colors.primaryText,
        )
        Text(
            text = "Playback and device audio",
            style = OmoTheme.typography.caption,
            color = colors.secondaryText,
            modifier = Modifier.padding(bottom = OmoSpacing.md),
        )

        Text(
            text = "Playback speed",
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
        )
        Spacer(Modifier.height(OmoSpacing.xs))
        GlassTabBar(
            tabs = speedLabels,
            selectedIndex = selectedSpeed,
            onSelect = { index -> onSetPlaybackSpeed(speedOptions[index]) },
            scrollable = true,
            horizontalPadding = 0.dp,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(OmoSpacing.md))
        Text(
            text = "Sleep timer",
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
        )
        Text(
            text = if (endLabel != null) "Playback stops at $endLabel" else "Sleep timer is off",
            style = OmoTheme.typography.bodySmall,
            color = colors.secondaryText,
        )
        Spacer(Modifier.height(OmoSpacing.xs))
        GlassTabBar(
            tabs = sleepTabs,
            selectedIndex = if (endsAt == null) 0 else -1,
            onSelect = { index ->
                onSetSleepTimer(
                    when (index) {
                        1 -> 15
                        2 -> 30
                        3 -> 60
                        else -> null
                    },
                )
            },
            scrollable = true,
            horizontalPadding = 0.dp,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(OmoSpacing.md))
        AudioToggleRow(
            title = "Equalizer",
            subtitle = if (audioEffects.supported) {
                "Applies device equalizer bands to this audio session."
            } else {
                audioEffects.message ?: "Start a track to use the equalizer."
            },
            checked = audioEffects.enabled,
            onCheckedChange = onSetEqualizerEnabled,
            enabled = audioEffects.supported,
        )
        if (audioEffects.supported) {
            if (audioEffects.presets.isNotEmpty()) {
                Spacer(Modifier.height(OmoSpacing.xs))
                GlassTabBar(
                    tabs = audioEffects.presets,
                    selectedIndex = audioEffects.activePreset,
                    onSelect = onSetEqualizerPreset,
                    scrollable = true,
                    horizontalPadding = 0.dp,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            audioEffects.bands.forEach { band ->
                val range = (band.maxLevel - band.minLevel).coerceAtLeast(1)
                val fraction = ((band.level - band.minLevel).toFloat() / range).coerceIn(0f, 1f)
                Spacer(Modifier.height(OmoSpacing.xs))
                GlassSliderRow(
                    label = if (band.centerFrequencyHz >= 1000) {
                        "${band.centerFrequencyHz / 1000} kHz"
                    } else {
                        "${band.centerFrequencyHz} Hz"
                    },
                    valueText = "${band.level / 100} dB",
                    value = fraction,
                    enabled = audioEffects.enabled,
                    onChange = {},
                    onChangeFinished = { value ->
                        onSetEqualizerBandLevel(
                            band.index,
                            band.minLevel + (value * range).roundToInt(),
                        )
                    },
                )
            }
            if (audioEffects.bassSupported) {
                Spacer(Modifier.height(OmoSpacing.xs))
                GlassSliderRow(
                    label = "Bass boost",
                    valueText = "${audioEffects.bassStrength / 10}%",
                    value = audioEffects.bassStrength / 1000f,
                    enabled = audioEffects.enabled,
                    onChange = {},
                    onChangeFinished = { value -> onSetBassBoost((value * 1000f).roundToInt()) },
                )
            }
        }

        Spacer(Modifier.height(OmoSpacing.xs))
        AudioToggleRow(
            title = "Audio visualizer",
            subtitle = visualizer.message
                ?: if (visualizer.enabled) {
                    "Live waveform from the current audio session."
                } else {
                    "Shows live waveform data while a track plays."
                },
            checked = visualizer.enabled,
            onCheckedChange = onSetVisualizerEnabled,
        )
        if (visualizer.enabled && visualizer.bands.isNotEmpty()) {
            Spacer(Modifier.height(OmoSpacing.xs))
            PlayerVisualizerBars(
                bands = visualizer.bands,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
            )
        }

        Spacer(Modifier.height(OmoSpacing.md))
        Text(
            text = "Audio output",
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
        )
        Text(
            text = audioOutputInfo,
            style = OmoTheme.typography.bodySmall,
            color = colors.secondaryText,
        )
        Text(
            text = if (state.audioSessionId > 0) {
                "Audio session ${state.audioSessionId}"
            } else {
                "No active audio session"
            },
            style = OmoTheme.typography.caption,
            color = colors.mutedText,
        )
    }
}

@Composable
private fun AudioToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    enabled: Boolean = true,
) {
    val colors = OmoTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clickable(
                enabled = enabled,
                role = Role.Switch,
                onClick = { onCheckedChange(!checked) },
            )
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = OmoTheme.typography.titleSmall,
                color = if (enabled) colors.primaryText else colors.mutedText,
            )
            Text(
                text = subtitle,
                style = OmoTheme.typography.bodySmall,
                color = if (enabled) colors.secondaryText else colors.mutedText,
            )
        }
        Spacer(Modifier.width(OmoSpacing.sm))
        androidx.compose.material3.Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = androidx.compose.material3.SwitchDefaults.colors(
                checkedThumbColor = colors.onAccent,
                checkedTrackColor = colors.accent,
                checkedBorderColor = colors.accent,
                uncheckedThumbColor = colors.secondaryText,
                uncheckedTrackColor = colors.surfaceHigh,
                uncheckedBorderColor = colors.glassBorder,
                disabledCheckedThumbColor = colors.mutedText,
                disabledCheckedTrackColor = colors.divider,
                disabledUncheckedThumbColor = colors.mutedText,
                disabledUncheckedTrackColor = colors.surfaceHigh,
                disabledUncheckedBorderColor = colors.divider,
            ),
        )
    }
}

@Composable
private fun PlayerVisualizerBars(
    bands: List<Float>,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    Canvas(modifier = modifier) {
        if (bands.isEmpty()) return@Canvas
        val gap = size.width * 0.01f
        val barWidth = ((size.width - gap * (bands.size - 1)) / bands.size).coerceAtLeast(1f)
        bands.forEachIndexed { index, level ->
            val height = size.height * level.coerceIn(0.04f, 1f)
            val left = index * (barWidth + gap)
            drawRoundRect(
                color = colors.accent,
                topLeft = Offset(left, size.height - height),
                size = Size(barWidth, height),
                cornerRadius = CornerRadius(barWidth / 2f, barWidth / 2f),
            )
        }
    }
}
