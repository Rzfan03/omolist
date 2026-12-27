package com.omo.music.provider.youtube.innertube.pages

import com.omo.music.provider.youtube.innertube.models.SongItem

data class PlaylistContinuationPage(
    val songs: List<SongItem>,
    val continuation: String?,
)
