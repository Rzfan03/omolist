package com.omo.music.core.playback

import android.annotation.SuppressLint
import android.media.audiofx.Visualizer
import kotlin.math.sqrt

/**
 * Waveform visualizer attached to the current ExoPlayer audio session. Real PCM waveform data
 * from [Visualizer] is grouped into bars. Devices or routes that block session capture report
 * that honestly instead of showing synthetic motion.
 */
class AudioVisualizerController(
    private val audioSessionId: Int,
    private val onState: (VisualizerState) -> Unit,
) {
    private var visualizer: Visualizer? = null
    private var enabledRequested = false

    @SuppressLint("MissingPermission")
    fun setEnabled(enabled: Boolean) {
        enabledRequested = enabled
        if (!enabled) {
            releaseVisualizer()
            onState(VisualizerState(enabled = false, supported = currentSupported, message = null))
            return
        }
        if (audioSessionId <= 0) {
            onState(
                VisualizerState(
                    enabled = false,
                    supported = false,
                    message = "Start a track to use the visualizer.",
                ),
            )
            return
        }
        if (visualizer == null && !attach()) return
        val active = visualizer
        if (active == null) {
            onState(
                VisualizerState(
                    enabled = false,
                    supported = false,
                    message = UNAVAILABLE_MESSAGE,
                ),
            )
            return
        }
        runCatching { active.enabled = true }.onFailure {
            releaseVisualizer()
            onState(VisualizerState(enabled = false, supported = false, message = UNAVAILABLE_MESSAGE))
            return
        }
        onState(VisualizerState(enabled = true, supported = true, bands = emptyList(), message = null))
    }

    private val currentSupported: Boolean
        get() = visualizer != null

    @SuppressLint("MissingPermission")
    private fun attach(): Boolean {
        val instance = try {
            Visualizer(audioSessionId)
        } catch (error: Throwable) {
            null
        }
        if (instance == null) {
            onState(VisualizerState(enabled = false, supported = false, message = UNAVAILABLE_MESSAGE))
            return false
        }
        val listener = object : Visualizer.OnDataCaptureListener {
            override fun onWaveFormDataCapture(
                visualizer: Visualizer?,
                waveform: ByteArray?,
                samplingRate: Int,
            ) {
                if (!enabledRequested || visualizer == null || waveform == null) return
                onState(
                    VisualizerState(
                        enabled = true,
                        supported = true,
                        bands = waveformToBands(waveform),
                        message = null,
                    ),
                )
            }

            override fun onFftDataCapture(
                visualizer: Visualizer?,
                fft: ByteArray?,
                samplingRate: Int,
            ) = Unit
        }
        runCatching {
            instance.captureSize = CAPTURE_SIZE
            instance.setDataCaptureListener(
                listener,
                Visualizer.getMaxCaptureRate() / 2,
                false,
                true,
            )
        }.onFailure {
            runCatching { instance.release() }
            onState(VisualizerState(enabled = false, supported = false, message = UNAVAILABLE_MESSAGE))
            return false
        }
        visualizer = instance
        return true
    }

    private fun releaseVisualizer() {
        visualizer?.let { active ->
            runCatching { active.enabled = false }
            runCatching { active.release() }
        }
        visualizer = null
    }

    fun release() {
        enabledRequested = false
        releaseVisualizer()
    }

    private fun waveformToBands(waveform: ByteArray): List<Float> {
        if (waveform.isEmpty()) return emptyList()
        val chunk = (waveform.size / BAND_COUNT).coerceAtLeast(1)
        return (0 until BAND_COUNT).map { band ->
            val start = band * chunk
            if (start >= waveform.size) {
                0f
            } else {
                val end = minOf(start + chunk, waveform.size)
                var sum = 0.0
                var count = 0
                for (index in start until end) {
                    val centered = (waveform[index].toInt() and 0xFF) - 128
                    sum += centered * centered
                    count += 1
                }
                val rms = if (count > 0) sqrt(sum / count) else 0.0
                (rms / 128.0).toFloat().coerceIn(0f, 1f)
            }
        }
    }

    companion object {
        const val BAND_COUNT = 24
        private const val CAPTURE_SIZE = 256
        const val UNAVAILABLE_MESSAGE =
            "Audio visualizer is not available on this device or audio output."
    }
}
