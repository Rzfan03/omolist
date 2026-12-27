package com.omo.music.feature.player

import androidx.compose.animation.core.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Subtitles
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omo.music.core.designsystem.components.ArtworkBackdrop
import com.omo.music.core.designsystem.components.GlassBottomSheet
import com.omo.music.core.designsystem.components.GlassButton
import com.omo.music.core.designsystem.components.GlassButtonStyle
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.GlassSlider
import com.omo.music.core.designsystem.components.GlassTabBar
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.designsystem.components.OmoEmptyState
import com.omo.music.core.designsystem.components.OmoErrorState
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.theme.OmoColors
import com.omo.music.core.designsystem.theme.OmoSpacing
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.LyricLine
import com.omo.music.domain.model.Lyrics
import com.omo.music.domain.model.LyricsFontWeight
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.model.Song
import kotlin.math.roundToInt

/**
 * Full synchronized lyrics view. The playback position comes from Media3 through
 * [PlaybackUiState.positionMs]; between ticks the active line is interpolated from the frame clock
 * so word highlighting stays smooth without polling the player. Tapping a timestamped line seeks.
 */
@Composable
fun LyricsScreen(
    state: LoadState<Lyrics?>,
    song: Song?,
    positionMs: Long,
    isPlaying: Boolean,
    durationMs: Long,
    style: LyricsStyle,
    reducedMotion: Boolean,
    onBack: () -> Unit,
    onSeek: (Long) -> Unit,
    onRetry: () -> Unit,
    onStyleChange: (LyricsStyle) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    var previewStyle by remember(style) { mutableStateOf(style) }
    var showCustomization by rememberSaveable { mutableStateOf(false) }
    val effectiveStyle = previewStyle

    Box(modifier = modifier.fillMaxSize()) {
        ArtworkBackdrop(url = song?.artworkUrl)
        Column(modifier = Modifier.fillMaxSize()) {
            GlassTopBar(
                title = "Lyrics",
                subtitle = song?.let { "${it.title} · ${it.artist}" } ?: "Nothing playing",
                onBack = onBack,
                actions = {
                    if (song != null) {
                        GlassIconButton(
                            icon = Icons.Rounded.Tune,
                            contentDescription = if (showCustomization) "Hide lyrics customization" else "Customize lyrics",
                            onClick = { showCustomization = !showCustomization },
                            selected = showCustomization,
                            container = false,
                        )
                    }
                },
            )
            when (val current = state) {
                LoadState.Loading -> OmoLoadingState(
                    message = "Loading lyrics...",
                    modifier = Modifier.fillMaxWidth().padding(top = OmoSpacing.xxxl),
                )
                is LoadState.Error -> OmoErrorState(
                    title = "Could not load lyrics",
                    message = current.message,
                    onRetry = onRetry,
                    modifier = Modifier.fillMaxWidth().padding(top = OmoSpacing.xxl),
                )
                is LoadState.Ready -> {
                    val lyrics = current.data
                    if (lyrics == null) {
                        OmoEmptyState(
                            icon = Icons.Rounded.Subtitles,
                            title = if (song == null) "Nothing playing" else "No lyrics for this track",
                            message = if (song == null) {
                                "Play a track and its lyrics will appear here."
                            } else {
                                "Lyrics are not available from YouTube Music for this song."
                            },
                            modifier = Modifier.fillMaxWidth().padding(top = OmoSpacing.xxl),
                        )
                    } else {
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth(),
                        ) {
                            LyricsContent(
                                lyrics = lyrics,
                                positionMs = positionMs,
                                isPlaying = isPlaying,
                                durationMs = durationMs,
                                style = effectiveStyle,
                                reducedMotion = reducedMotion,
                                onSeek = onSeek,
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxWidth(),
                            )
                            Text(
                                text = "Lyrics provided by ${lyrics.source}",
                                style = OmoTheme.typography.caption,
                                color = colors.mutedText,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
                            )
                        }
                    }
                }
            }
        }
    }

    if (showCustomization) {
        LyricsCustomizationSheet(
            style = effectiveStyle,
            reducedMotion = reducedMotion,
            onPreview = { previewStyle = it },
            onPersist = onStyleChange,
            onDismiss = { showCustomization = false },
        )
    }
}

@Composable
private fun LyricsContent(
    lyrics: Lyrics,
    positionMs: Long,
    isPlaying: Boolean,
    durationMs: Long,
    style: LyricsStyle,
    reducedMotion: Boolean,
    onSeek: (Long) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    if (!lyrics.isSynced) {
        LazyColumn(
            modifier = modifier,
            contentPadding = PaddingValues(horizontal = OmoSpacing.xl, vertical = OmoSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(OmoSpacing.md),
        ) {
            item(key = "unsynced_label") {
                Text(
                    text = "Unsynced lyrics",
                    style = OmoTheme.typography.labelMedium,
                    color = colors.secondaryText,
                )
            }
            itemsIndexed(
                items = lyrics.lines,
                key = { index, line -> "plain_${line.startMs}_$index" },
            ) { _, line ->
                Text(
                    text = line.text,
                    style = lyricTextStyle(style, FontWeight.Normal),
                    color = colors.primaryText,
                )
            }
        }
        return
    }

    var framePosition by remember { mutableLongStateOf(positionMs) }
    // The Media3 ticker refreshes positionMs every 500 ms while playing. Between ticks the frame
    // clock interpolates the position locally; no extra player polling is performed.
    LaunchedEffect(positionMs, isPlaying, durationMs, reducedMotion, lyrics) {
        framePosition = positionMs
        if (!isPlaying || reducedMotion || lyrics.lines.isEmpty()) return@LaunchedEffect
        val basePosition = positionMs
        val startNanos = withFrameNanos { it }
        while (true) {
            withFrameNanos { frameNanos ->
                val elapsedMs = (frameNanos - startNanos) / 1_000_000L
                val next = (basePosition + elapsedMs).coerceAtLeast(0L)
                framePosition = if (durationMs > 0L) next.coerceAtMost(durationMs) else next
            }
        }
    }

    val activeIndex by remember(lyrics) {
        derivedStateOf { activeLyricIndex(lyrics.lines, framePosition) }
    }
    val listState = rememberLazyListState()
    val positionProvider = remember { { framePosition } }

    BoxWithConstraints(modifier = modifier) {
        val density = LocalDensity.current
        val activeFraction = style.activePosition.coerceIn(
            LyricsStyle.MIN_ACTIVE_POSITION,
            LyricsStyle.MAX_ACTIVE_POSITION,
        )
        val focusOffsetPx = with(density) { (maxHeight * activeFraction).roundToPx() }.coerceAtLeast(0)
        val bottomPaddingPx = (constraints.maxHeight - focusOffsetPx).coerceAtLeast(0)

        LaunchedEffect(activeIndex, focusOffsetPx, reducedMotion, lyrics) {
            if (activeIndex >= 0) {
                if (reducedMotion) {
                    listState.scrollToItem(activeIndex, scrollOffset = -focusOffsetPx)
                } else {
                    listState.animateScrollToItem(activeIndex, scrollOffset = -focusOffsetPx)
                }
            }
        }

        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(
                start = OmoSpacing.xl,
                end = OmoSpacing.xl,
                top = with(density) { focusOffsetPx.toDp() },
                bottom = with(density) { bottomPaddingPx.toDp() },
            ),
        ) {
            itemsIndexed(
                items = lyrics.lines,
                key = { index, line -> "line_${line.startMs}_$index" },
            ) { index, line ->
                LyricLineRow(
                    line = line,
                    isActive = index == activeIndex,
                    style = style,
                    reducedMotion = reducedMotion,
                    positionProvider = positionProvider,
                    onClick = { onSeek(line.startMs) },
                )
            }
        }
    }
}

@Composable
private fun LyricLineRow(
    line: LyricLine,
    isActive: Boolean,
    style: LyricsStyle,
    reducedMotion: Boolean,
    positionProvider: () -> Long,
    onClick: () -> Unit,
) {
    val colors = OmoTheme.colors
    val transitionMs = if (reducedMotion) 0 else 280
    val intensity = if (reducedMotion) {
        0f
    } else {
        style.animationIntensity.coerceIn(
            LyricsStyle.MIN_ANIMATION_INTENSITY,
            LyricsStyle.MAX_ANIMATION_INTENSITY,
        )
    }
    val lineAlpha by animateFloatAsState(
        targetValue = if (isActive) 1f else style.inactiveOpacity,
        animationSpec = tween(durationMillis = transitionMs),
        label = "lyricLineAlpha",
    )
    val lineScale by animateFloatAsState(
        targetValue = if (isActive) 1f + 0.04f * intensity else 1f,
        animationSpec = tween(durationMillis = transitionMs),
        label = "lyricLineScale",
    )
    val highlightColor by animateColorAsState(
        targetValue = if (isActive) colors.accent else colors.primaryText,
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else 300),
        label = "lyricHighlight",
    )
    val weight = if (isActive) style.fontWeight.toFontWeight() else FontWeight.Normal
    val textStyle = lyricTextStyle(style, weight)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 44.dp)
            .graphicsLayer {
                scaleX = lineScale
                scaleY = lineScale
                transformOrigin = TransformOrigin(0f, 0.5f)
            }
            .alpha(lineAlpha)
            .clickable(
                role = Role.Button,
                onClickLabel = "Seek to ${line.startMs / 1000} seconds",
                onClick = onClick,
            )
            .padding(vertical = OmoSpacing.sm),
        contentAlignment = Alignment.CenterStart,
    ) {
        if (isActive && line.words.isNotEmpty()) {
            Text(
                text = buildKaraokeText(line, positionProvider(), colors, style.inactiveOpacity),
                style = textStyle,
            )
        } else {
            Text(
                text = line.text,
                style = textStyle,
                color = highlightColor,
            )
        }
    }
}

private fun buildKaraokeText(
    line: LyricLine,
    positionMs: Long,
    colors: OmoColors,
    inactiveOpacity: Float,
): AnnotatedString {
    val from = colors.secondaryText.copy(
        alpha = inactiveOpacity.coerceIn(
            LyricsStyle.MIN_INACTIVE_OPACITY,
            LyricsStyle.MAX_INACTIVE_OPACITY,
        ),
    )
    val to = colors.accent
    return buildAnnotatedString {
        line.words.forEach { word ->
            val progress = wordHighlightProgress(word, positionMs)
            val color = lerp(from, to, progress)
            withStyle(SpanStyle(color = color)) {
                append(word.text)
            }
        }
    }
}

private fun lyricTextStyle(style: LyricsStyle, weight: FontWeight): TextStyle {
    val sizeSp = style.fontSizeSp.coerceIn(
        LyricsStyle.MIN_FONT_SIZE_SP,
        LyricsStyle.MAX_FONT_SIZE_SP,
    )
    val spacing = style.lineSpacing.coerceIn(
        LyricsStyle.MIN_LINE_SPACING,
        LyricsStyle.MAX_LINE_SPACING,
    )
    return OmoTheme.typography.headlineSmall.copy(
        fontSize = sizeSp.sp,
        lineHeight = (sizeSp * spacing).sp,
        fontWeight = weight,
    )
}

private fun LyricsFontWeight.toFontWeight(): FontWeight = when (this) {
    LyricsFontWeight.NORMAL -> FontWeight.Normal
    LyricsFontWeight.MEDIUM -> FontWeight.Medium
    LyricsFontWeight.SEMIBOLD -> FontWeight.SemiBold
    LyricsFontWeight.BOLD -> FontWeight.Bold
}

@Composable
private fun LyricsCustomizationSheet(
    style: LyricsStyle,
    reducedMotion: Boolean,
    onPreview: (LyricsStyle) -> Unit,
    onPersist: (LyricsStyle) -> Unit,
    onDismiss: () -> Unit,
) {
    val colors = OmoTheme.colors
    val latestStyle by rememberUpdatedState(style)
    val weights = LyricsFontWeight.entries

    GlassBottomSheet(onDismissRequest = onDismiss, scrollable = true) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Lyrics appearance",
                    style = OmoTheme.typography.titleLarge,
                    color = colors.primaryText,
                )
                Text(
                    text = "Changes are saved on this device.",
                    style = OmoTheme.typography.caption,
                    color = colors.secondaryText,
                )
            }
            Spacer(Modifier.width(OmoSpacing.sm))
            GlassButton(
                text = "Done",
                onClick = onDismiss,
                style = GlassButtonStyle.Secondary,
            )
        }
        Spacer(Modifier.height(OmoSpacing.lg))
        Text(
            text = "Font weight",
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
        )
        Spacer(Modifier.height(OmoSpacing.sm))
        GlassTabBar(
            tabs = weights.map { it.label },
            selectedIndex = weights.indexOf(style.fontWeight),
            onSelect = { index ->
                val next = latestStyle.copy(fontWeight = weights[index])
                onPreview(next)
                onPersist(next)
            },
            scrollable = false,
            horizontalPadding = 0.dp,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(OmoSpacing.lg))
        LyricsSliderRow(
            label = "Font size",
            valueText = "${style.fontSizeSp.roundToInt()} sp",
            value = normalize(style.fontSizeSp, LyricsStyle.MIN_FONT_SIZE_SP, LyricsStyle.MAX_FONT_SIZE_SP),
            onChange = { fraction ->
                onPreview(
                    latestStyle.copy(
                        fontSizeSp = denormalize(
                            fraction,
                            LyricsStyle.MIN_FONT_SIZE_SP,
                            LyricsStyle.MAX_FONT_SIZE_SP,
                        ),
                    ),
                )
            },
            onFinished = { fraction ->
                onPersist(
                    latestStyle.copy(
                        fontSizeSp = denormalize(
                            fraction,
                            LyricsStyle.MIN_FONT_SIZE_SP,
                            LyricsStyle.MAX_FONT_SIZE_SP,
                        ),
                    ),
                )
            },
        )
        Spacer(Modifier.height(OmoSpacing.md))
        LyricsSliderRow(
            label = "Line spacing",
            valueText = "${(style.lineSpacing * 100).roundToInt() / 100f}x",
            value = normalize(style.lineSpacing, LyricsStyle.MIN_LINE_SPACING, LyricsStyle.MAX_LINE_SPACING),
            onChange = { fraction ->
                onPreview(
                    latestStyle.copy(
                        lineSpacing = denormalize(
                            fraction,
                            LyricsStyle.MIN_LINE_SPACING,
                            LyricsStyle.MAX_LINE_SPACING,
                        ),
                    ),
                )
            },
            onFinished = { fraction ->
                onPersist(
                    latestStyle.copy(
                        lineSpacing = denormalize(
                            fraction,
                            LyricsStyle.MIN_LINE_SPACING,
                            LyricsStyle.MAX_LINE_SPACING,
                        ),
                    ),
                )
            },
        )
        Spacer(Modifier.height(OmoSpacing.md))
        LyricsSliderRow(
            label = "Inactive line opacity",
            valueText = "${(style.inactiveOpacity * 100).roundToInt()}%",
            value = normalize(
                style.inactiveOpacity,
                LyricsStyle.MIN_INACTIVE_OPACITY,
                LyricsStyle.MAX_INACTIVE_OPACITY,
            ),
            onChange = { fraction ->
                onPreview(
                    latestStyle.copy(
                        inactiveOpacity = denormalize(
                            fraction,
                            LyricsStyle.MIN_INACTIVE_OPACITY,
                            LyricsStyle.MAX_INACTIVE_OPACITY,
                        ),
                    ),
                )
            },
            onFinished = { fraction ->
                onPersist(
                    latestStyle.copy(
                        inactiveOpacity = denormalize(
                            fraction,
                            LyricsStyle.MIN_INACTIVE_OPACITY,
                            LyricsStyle.MAX_INACTIVE_OPACITY,
                        ),
                    ),
                )
            },
        )
        Spacer(Modifier.height(OmoSpacing.md))
        LyricsSliderRow(
            label = "Active line position",
            valueText = "${(style.activePosition * 100).roundToInt()}% from top",
            value = normalize(
                style.activePosition,
                LyricsStyle.MIN_ACTIVE_POSITION,
                LyricsStyle.MAX_ACTIVE_POSITION,
            ),
            onChange = { fraction ->
                onPreview(
                    latestStyle.copy(
                        activePosition = denormalize(
                            fraction,
                            LyricsStyle.MIN_ACTIVE_POSITION,
                            LyricsStyle.MAX_ACTIVE_POSITION,
                        ),
                    ),
                )
            },
            onFinished = { fraction ->
                onPersist(
                    latestStyle.copy(
                        activePosition = denormalize(
                            fraction,
                            LyricsStyle.MIN_ACTIVE_POSITION,
                            LyricsStyle.MAX_ACTIVE_POSITION,
                        ),
                    ),
                )
            },
        )
        Spacer(Modifier.height(OmoSpacing.md))
        LyricsSliderRow(
            label = "Animation intensity",
            valueText = if (reducedMotion) {
                "Off"
            } else {
                "${(style.animationIntensity * 100).roundToInt()}%"
            },
            value = normalize(
                style.animationIntensity,
                LyricsStyle.MIN_ANIMATION_INTENSITY,
                LyricsStyle.MAX_ANIMATION_INTENSITY,
            ),
            enabled = !reducedMotion,
            note = if (reducedMotion) {
                "Reduced motion is on, so lyric animation and animated scrolling are off."
            } else {
                null
            },
            onChange = { fraction ->
                onPreview(
                    latestStyle.copy(
                        animationIntensity = denormalize(
                            fraction,
                            LyricsStyle.MIN_ANIMATION_INTENSITY,
                            LyricsStyle.MAX_ANIMATION_INTENSITY,
                        ),
                    ),
                )
            },
            onFinished = { fraction ->
                onPersist(
                    latestStyle.copy(
                        animationIntensity = denormalize(
                            fraction,
                            LyricsStyle.MIN_ANIMATION_INTENSITY,
                            LyricsStyle.MAX_ANIMATION_INTENSITY,
                        ),
                    ),
                )
            },
        )
        Spacer(Modifier.height(OmoSpacing.xs))
    }
}

@Composable
private fun LyricsSliderRow(
    label: String,
    valueText: String,
    value: Float,
    onChange: (Float) -> Unit,
    onFinished: (Float) -> Unit,
    enabled: Boolean = true,
    note: String? = null,
) {
    val colors = OmoTheme.colors
    var lastFraction by remember { mutableFloatStateOf(value) }
    LaunchedEffect(value) { lastFraction = value }
    Column(modifier = Modifier.fillMaxWidth()) {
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
            onValueChangeFinished = { onFinished(lastFraction) },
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

private fun normalize(value: Float, min: Float, max: Float): Float =
    if (max <= min) 0f else ((value - min) / (max - min)).coerceIn(0f, 1f)

private fun denormalize(fraction: Float, min: Float, max: Float): Float =
    min + fraction.coerceIn(0f, 1f) * (max - min)
