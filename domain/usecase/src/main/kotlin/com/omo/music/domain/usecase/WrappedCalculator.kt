package com.omo.music.domain.usecase

import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Song

/**
 * OMO Wrapped statistics. Pure Kotlin so the calculation is unit-testable without Android.
 *
 * The rules are deliberate and stable:
 * - totalPlays counts every listening history row.
 * - top songs are the most played songs; ties break by the most recent play, then by title.
 * - year recaps group history rows by calendar year.
 */
data class TopSong(
    val id: String,
    val title: String,
    val playCount: Int,
)

data class YearRecap(
    val year: Int,
    val playCount: Int,
    val uniqueSongCount: Int,
)

data class WrappedStats(
    val totalPlays: Int,
    val uniqueSongCount: Int,
    val topSongs: List<TopSong>,
    val favoriteArtists: List<String>,
    val yearRecaps: List<YearRecap>,
)

object WrappedCalculator {
    const val TOP_SONG_LIMIT = 5

    private fun yearOf(playedAt: Long): Int =
        java.time.LocalDate.ofEpochDay(playedAt / 86_400_000L).year

    fun compute(history: List<ListeningHistoryEntry>, favorites: List<Song>): WrappedStats {
        val playCounts = history.groupingBy { it.song.id }.eachCount()
        val lastPlayedAt = history.groupBy { it.song.id }.mapValues { (_, entries) -> entries.maxOf { it.playedAt } }
        val titleById = history.associate { it.song.id to it.song.title }

        val topSongs = playCounts.entries
            .map { (id, count) ->
                TopSong(
                    id = id,
                    title = titleById[id] ?: id,
                    playCount = count,
                )
            }
            .sortedWith(
                compareByDescending<TopSong> { it.playCount }
                    .thenByDescending { lastPlayedAt[it.id] ?: 0L }
                    .thenBy { it.title },
            )
            .take(TOP_SONG_LIMIT)

        val byYear = history.groupBy { yearOf(it.playedAt) }.mapValues { (_, entries) ->
            YearRecap(
                year = yearOf(entries.first().playedAt),
                playCount = entries.size,
                uniqueSongCount = entries.map { it.song.id }.toSet().size,
            )
        }

        return WrappedStats(
            totalPlays = history.size,
            uniqueSongCount = playCounts.size,
            topSongs = topSongs,
            favoriteArtists = favorites.mapNotNull { it.artist }.toSet().sorted(),
            yearRecaps = byYear.values.sortedBy { it.year }.reversed(),
        )
    }
}
