package com.omo.music.provider.youtube.innertube.models.body

import com.omo.music.provider.youtube.innertube.models.Context
import kotlinx.serialization.Serializable

@Serializable
data class SearchBody(
    val context: Context,
    val query: String?,
    val params: String?,
)
