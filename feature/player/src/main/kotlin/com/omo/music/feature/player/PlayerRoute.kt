package com.omo.music.feature.player

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omo.music.core.common.toUserMessage
import com.omo.music.core.playback.PlaybackManager
import com.omo.music.core.playback.describeAudioOutputs
import com.omo.music.domain.repository.LibraryRepository
import com.omo.music.domain.repository.SettingsRepository
import kotlinx.coroutines.launch

@Composable
fun PlayerRoute(
    playback: PlaybackManager,
    libraryRepository: LibraryRepository,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    onOpenLyrics: () -> Unit = {},
    settingsRepository: SettingsRepository? = null,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val state by playback.state.collectAsStateWithLifecycle()
    val audioEffects by playback.audioEffects.collectAsStateWithLifecycle()
    val visualizer by playback.visualizer.collectAsStateWithLifecycle()
    val audioOutputInfo = remember(context) { describeAudioOutputs(context) }
    val favoriteIds by libraryRepository.observeFavoriteIds()
        .collectAsStateWithLifecycle(initialValue = emptySet())
    val currentSong = state.currentSong
    val isFavorite = currentSong != null && currentSong.id in favoriteIds

    PlayerScreen(
        state = state,
        isFavorite = isFavorite,
        onBack = onBack,
        onTogglePlay = playback::togglePlayPause,
        onNext = playback::next,
        onPrevious = playback::previous,
        onSeek = playback::seekTo,
        onToggleShuffle = playback::toggleShuffle,
        onCycleRepeat = playback::cycleRepeatMode,
        onToggleFavorite = {
            if (currentSong != null) {
                val target = !isFavorite
                scope.launch {
                    libraryRepository.setFavorite(currentSong, target).fold(
                        onSuccess = {
                            Toast.makeText(
                                context,
                                if (target) "Added to liked songs" else "Removed from liked songs",
                                Toast.LENGTH_SHORT,
                            ).show()
                        },
                        onFailure = { error ->
                            Toast.makeText(context, error.toUserMessage(), Toast.LENGTH_SHORT).show()
                        },
                    )
                }
            }
        },
        onPlayAt = playback::playAt,
        onMoveInQueue = playback::moveInQueue,
        onRemoveFromQueue = playback::removeFromQueue,
        onClearQueue = playback::clearQueue,
        onDismissError = playback::clearError,
        onShuffleQueue = playback::shuffleQueue,
        modifier = modifier,
        onOpenLyrics = onOpenLyrics,
        audioEffects = audioEffects,
        visualizer = visualizer,
        audioOutputInfo = audioOutputInfo,
        onSetPlaybackSpeed = { speed ->
            playback.setPlaybackSpeed(speed)
            scope.launch { settingsRepository?.setPlaybackSpeed(speed) }
        },
        onSetSleepTimer = playback::setSleepTimer,
        onSetEqualizerEnabled = playback::setEqualizerEnabled,
        onSetEqualizerPreset = playback::setEqualizerPreset,
        onSetEqualizerBandLevel = playback::setEqualizerBandLevel,
        onSetBassBoost = playback::setBassBoost,
        onSetVisualizerEnabled = playback::setVisualizerEnabled,
    )
}
