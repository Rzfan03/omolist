package com.omo.music.provider.youtube.innertube.models.body

import com.omo.music.provider.youtube.innertube.models.Context
import kotlinx.serialization.Serializable

@Serializable
data class BrowseBody(
    val context: Context,
    val browseId: String?,
    val params: String?,
)
