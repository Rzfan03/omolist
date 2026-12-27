package com.omo.music.provider.youtube.innertube.pages

import com.omo.music.provider.youtube.innertube.models.YTItem

data class ArtistItemsContinuationPage(
    val items: List<YTItem>,
    val continuation: String?,
)
