package com.omo.music.core.playback

import com.omo.music.domain.model.Song
import kotlinx.coroutines.flow.StateFlow

enum class RepeatMode(val label: String) {
    OFF("Repeat off"),
    ALL("Repeat queue"),
    ONE("Repeat track"),
}

data class PlaybackUiState(
    val currentSong: Song? = null,
    val queue: List<Song> = emptyList(),
    val currentIndex: Int = 0,
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = false,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val shuffleEnabled: Boolean = false,
    val repeatMode: RepeatMode = RepeatMode.OFF,
    val error: String? = null,
    val playbackSpeed: Float = 1f,
    val sleepTimerEndsAtMs: Long? = null,
    val audioSessionId: Int = 0,
) {
    val hasTrack: Boolean get() = currentSong != null
    val hasNext: Boolean get() = currentIndex in 0 until queue.lastIndex
    val hasPrevious: Boolean get() = queue.isNotEmpty()
    val progress: Float
        get() = if (durationMs > 0L) (positionMs.toFloat() / durationMs).coerceIn(0f, 1f) else 0f
}

data class EqualizerBand(
    val index: Int,
    val centerFrequencyHz: Int,
    val level: Int,
    val minLevel: Int,
    val maxLevel: Int,
)

data class AudioEffectsState(
    val supported: Boolean = false,
    val enabled: Boolean = false,
    val presets: List<String> = emptyList(),
    val activePreset: Int = -1,
    val bands: List<EqualizerBand> = emptyList(),
    val bassSupported: Boolean = false,
    val bassStrength: Int = 0,
    val message: String? = null,
)

data class VisualizerState(
    val enabled: Boolean = false,
    val supported: Boolean = false,
    val bands: List<Float> = emptyList(),
    val message: String? = null,
)

/**
 * Everything the UI needs from playback. Implemented by [PlaybackConnection] on top of Media3;
 * features depend on this interface so screens and tests do not need a running service.
 */
interface PlaybackManager {
    val state: StateFlow<PlaybackUiState>
    val audioEffects: StateFlow<AudioEffectsState>
    val visualizer: StateFlow<VisualizerState>

    fun playQueue(songs: List<Song>, startIndex: Int = 0)
    fun play(song: Song) = playQueue(listOf(song), 0)
    fun playNext(song: Song)
    fun addToQueue(song: Song)
    fun playAt(index: Int)
    fun togglePlayPause()
    fun next()
    fun previous()
    fun seekTo(positionMs: Long)
    fun toggleShuffle()
    fun shuffleQueue()
    fun cycleRepeatMode()
    fun removeFromQueue(index: Int)
    fun moveInQueue(fromIndex: Int, toIndex: Int)
    fun clearQueue()
    fun clearError()
    fun setPlaybackSpeed(speed: Float)
    fun setSleepTimer(minutes: Int?)
    fun setGaplessEnabled(enabled: Boolean)
    fun setEqualizerEnabled(enabled: Boolean)
    fun setEqualizerPreset(index: Int)
    fun setEqualizerBandLevel(bandIndex: Int, level: Int)
    fun setBassBoost(strength: Int)
    fun setVisualizerEnabled(enabled: Boolean)
}
