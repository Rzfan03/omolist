package com.omo.music.provider.youtube.innertube.models.body

import com.omo.music.provider.youtube.innertube.models.Context
import kotlinx.serialization.Serializable

@Serializable
data class GetQueueBody(
    val context: Context,
    val videoIds: List<String>?,
    val playlistId: String?,
)
