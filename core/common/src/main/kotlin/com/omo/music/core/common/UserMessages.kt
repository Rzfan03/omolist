package com.omo.music.core.common

import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

/**
 * Maps exceptions from repositories and providers into short messages that are safe to show in UI.
 * Technical details (HTTP codes, stack traces) stay out of user-facing copy.
 */
fun Throwable.toUserMessage(): String {
    val raw = message?.trim().orEmpty()
    return when {
        this is SocketTimeoutException -> "The request timed out. Check your connection and try again."
        this is UnknownHostException -> "No connection. Check your network and try again."
        this is IOException && raw.isEmpty() -> "No connection. Check your network and try again."
        this is IOException && raw.contains("timeout", ignoreCase = true) ->
            "The request timed out. Check your connection and try again."
        this is IOException -> "No connection. Check your network and try again."
        raw.isNotEmpty() && raw.length <= 160 && !raw.contains("Exception") && !raw.contains("http", ignoreCase = true) &&
            !raw.contains("Failed to connect") && !raw.contains("Unable to resolve host") -> raw
        else -> "Something went wrong. Check your connection and try again."
    }
}
