package com.omo.music.core.playback

import android.media.audiofx.BassBoost
import android.media.audiofx.Equalizer

/**
 * Equalizer and bass boost attached to the live ExoPlayer audio session. Every Android audiofx
 * call is guarded because effect support depends on the device, output route and session state;
 * when effects are unavailable the controller reports that honestly instead of faking a response.
 */
class AudioEffectsController(audioSessionId: Int) {
    private var equalizer: Equalizer? = null
    private var bassBoost: BassBoost? = null
    private var bandMinLevel = Short.MIN_VALUE
    private var bandMaxLevel = Short.MAX_VALUE
    private var presetNames: List<String> = emptyList()
    private var equalizerEnabled = false

    var state: AudioEffectsState = AudioEffectsState()
        private set

    init {
        attach(audioSessionId)
    }

    private fun attach(audioSessionId: Int) {
        if (audioSessionId <= 0) {
            state = AudioEffectsState(
                supported = false,
                message = UNAVAILABLE_MESSAGE,
            )
            return
        }
        val eq = runCatching { Equalizer(0, audioSessionId) }.getOrNull()
        if (eq == null) {
            state = AudioEffectsState(supported = false, message = UNAVAILABLE_MESSAGE)
            return
        }
        equalizer = eq
        val bandCount = runCatching { eq.numberOfBands.toInt() }.getOrDefault(0)
        if (bandCount <= 0) {
            runCatching { eq.release() }
            equalizer = null
            state = AudioEffectsState(supported = false, message = UNAVAILABLE_MESSAGE)
            return
        }
        val range = runCatching { eq.bandLevelRange }.getOrNull()
        bandMinLevel = range?.getOrNull(0) ?: MIN_LEVEL
        bandMaxLevel = range?.getOrNull(1) ?: MAX_LEVEL
        val presetCount = runCatching { eq.numberOfPresets.toInt() }.getOrDefault(0)
        presetNames = (0 until presetCount).mapNotNull { index ->
            runCatching { eq.getPresetName(index.toShort()) }.getOrNull()
        }
        runCatching { eq.setEnabled(false) }
        val bass = runCatching { BassBoost(0, audioSessionId) }.getOrNull()
        val bassSupported = bass != null && runCatching { bass.strengthSupported }.getOrDefault(false)
        if (bass != null && !bassSupported) {
            runCatching { bass.release() }
        } else {
            bassBoost = bass
        }
        state = readState()
    }

    private fun readState(): AudioEffectsState {
        val eq = equalizer ?: return AudioEffectsState(supported = false, message = UNAVAILABLE_MESSAGE)
        val bandCount = runCatching { eq.numberOfBands.toInt() }.getOrDefault(0)
        val bands = (0 until bandCount).map { index ->
            val centerHz = runCatching { eq.getCenterFreq(index.toShort()) / 1000 }
                .getOrDefault(0)
            val level = runCatching { eq.getBandLevel(index.toShort()).toInt() }
                .getOrDefault(0)
            EqualizerBand(
                index = index,
                centerFrequencyHz = centerHz,
                level = level.coerceIn(bandMinLevel.toInt(), bandMaxLevel.toInt()),
                minLevel = bandMinLevel.toInt(),
                maxLevel = bandMaxLevel.toInt(),
            )
        }
        val activePreset = runCatching { eq.currentPreset.toInt() }.getOrDefault(-1)
        val bass = bassBoost
        val bassStrength = bass?.let { runCatching { it.roundedStrength.toInt() }.getOrNull() } ?: 0
        return AudioEffectsState(
            supported = true,
            enabled = eq.enabled,
            presets = presetNames,
            activePreset = activePreset,
            bands = bands,
            bassSupported = bass != null,
            bassStrength = bassStrength.coerceIn(0, MAX_BASS_STRENGTH),
        )
    }

    fun setEnabled(enabled: Boolean) {
        val eq = equalizer ?: return
        runCatching { eq.enabled = enabled }.onSuccess {
            equalizerEnabled = enabled
            runCatching { bassBoost?.enabled = enabled }
            state = readState()
        }
    }

    fun setPreset(index: Int) {
        val eq = equalizer ?: return
        if (index !in presetNames.indices) return
        runCatching { eq.usePreset(index.toShort()) }.onSuccess {
            state = readState()
        }
    }

    fun setBandLevel(bandIndex: Int, level: Int) {
        val eq = equalizer ?: return
        if (bandIndex !in state.bands.indices) return
        val clamped = level.coerceIn(bandMinLevel.toInt(), bandMaxLevel.toInt()).toShort()
        runCatching { eq.setBandLevel(bandIndex.toShort(), clamped) }.onSuccess {
            state = readState()
        }
    }

    fun setBassStrength(strength: Int) {
        val bass = bassBoost ?: return
        val clamped = strength.coerceIn(0, MAX_BASS_STRENGTH).toShort()
        runCatching { bass.setStrength(clamped) }.onSuccess {
            if (!equalizerEnabled) runCatching { bass.enabled = state.enabled }
            state = readState()
        }
    }

    fun release() {
        runCatching { equalizer?.release() }
        runCatching { bassBoost?.release() }
        equalizer = null
        bassBoost = null
        state = AudioEffectsState(supported = false, message = UNAVAILABLE_MESSAGE)
    }

    companion object {
        const val MAX_BASS_STRENGTH = 1000
        private const val MIN_LEVEL = -1500
        private const val MAX_LEVEL = 1500
        const val UNAVAILABLE_MESSAGE = "Audio effects are not available on this device or audio output."
    }
}
