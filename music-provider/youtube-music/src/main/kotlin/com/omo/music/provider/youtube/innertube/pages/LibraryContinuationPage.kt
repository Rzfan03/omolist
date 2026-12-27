package com.omo.music.provider.youtube.innertube.pages

import com.omo.music.provider.youtube.innertube.models.YTItem

data class LibraryContinuationPage(
    val items: List<YTItem>,
    val continuation: String?,
)
