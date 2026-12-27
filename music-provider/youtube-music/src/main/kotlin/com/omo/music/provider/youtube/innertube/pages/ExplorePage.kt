package com.omo.music.provider.youtube.innertube.pages

import com.omo.music.provider.youtube.innertube.models.AlbumItem

data class ExplorePage(
    val newReleaseAlbums: List<AlbumItem>,
    val moodAndGenres: List<MoodAndGenres.Item>,
)
