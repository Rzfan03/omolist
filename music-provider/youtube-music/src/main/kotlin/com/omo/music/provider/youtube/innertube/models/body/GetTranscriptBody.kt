package com.omo.music.provider.youtube.innertube.models.body

import com.omo.music.provider.youtube.innertube.models.Context
import kotlinx.serialization.Serializable

@Serializable
data class GetTranscriptBody(
    val context: Context,
    val params: String,
)
