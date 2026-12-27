package com.omo.music.feature.player

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.designsystem.components.LoadState
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.Lyrics
import com.omo.music.domain.repository.MusicRepository
import com.omo.music.domain.repository.SettingsRepository
import kotlinx.coroutines.launch

@Composable
fun LyricsRoute(
    playback: PlaybackManager,
    musicRepository: MusicRepository,
    settingsRepository: SettingsRepository,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val playbackState by playback.state.collectAsStateWithLifecycle()
    val settings by settingsRepository.settings
        .collectAsStateWithLifecycle(initialValue = AppSettings())
    val scope = rememberCoroutineScope()
    val song = playbackState.currentSong
    val songId = song?.id
    var retryKey by remember { mutableIntStateOf(0) }
    val lyricsState by produceState<LoadState<Lyrics?>>(
        initialValue = LoadState.Loading,
        key1 = songId,
        key2 = retryKey,
    ) {
        if (songId == null) {
            value = LoadState.Ready(null)
            return@produceState
        }
        value = LoadState.Loading
        musicRepository.getLyrics(songId).fold(
            onSuccess = { value = LoadState.Ready(it) },
            onFailure = { error -> value = LoadState.Error(error.toUserMessage()) },
        )
    }

    LyricsScreen(
        state = lyricsState,
        song = song,
        positionMs = playbackState.positionMs,
        isPlaying = playbackState.isPlaying,
        durationMs = playbackState.durationMs,
        style = settings.lyricsStyle,
        reducedMotion = settings.reducedMotion,
        onBack = onBack,
        onSeek = playback::seekTo,
        onRetry = { retryKey += 1 },
        onStyleChange = { style ->
            scope.launch { settingsRepository.setLyricsStyle(style) }
        },
        modifier = modifier,
    )
}
