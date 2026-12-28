package com.omo.music.core.playback

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager

/** Human readable list of audio output routes reported by Android for this device. */
fun describeAudioOutputs(context: Context): String {
    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        ?: return "Android system audio"
    val devices = runCatching { manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS) }
        .getOrDefault(emptyArray())
    val names = devices
        .filter { it.isSink }
        .map(::audioDeviceLabel)
        .filter { it.isNotBlank() }
        .distinct()
    return if (names.isEmpty()) "Android system audio" else names.joinToString(", ")
}

private fun audioDeviceLabel(device: AudioDeviceInfo): String = when (device.type) {
    AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "Phone speaker"
    AudioDeviceInfo.TYPE_BUILTIN_EARPIECE -> "Earpiece"
    AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
    AudioDeviceInfo.TYPE_WIRED_HEADSET -> "Wired headphones"
    AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
    AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "Bluetooth audio"
    AudioDeviceInfo.TYPE_USB_DEVICE,
    AudioDeviceInfo.TYPE_USB_HEADSET -> "USB audio"
    else -> device.productName?.toString()?.takeIf { it.isNotBlank() } ?: "Audio output"
}
