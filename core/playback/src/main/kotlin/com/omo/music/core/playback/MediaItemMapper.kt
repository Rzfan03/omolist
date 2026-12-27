package com.omo.music.core.playback

import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import com.omo.music.domain.model.Song

/**
 * Media items carry the full track metadata so the UI and notification can render a queue
 * without extra database lookups, and so a restored session never depends on a temporary
 * streaming URL. The stream URL is resolved on demand by [PlaybackService].
 */
object SongMediaItems {
    const val URI_SCHEME = "omo"
    const val URI_HOST = "track"

    private const val EXTRA_ID = "omo.song.id"
    private const val EXTRA_TITLE = "omo.song.title"
    private const val EXTRA_ARTIST = "omo.song.artist"
    private const val EXTRA_ALBUM = "omo.song.album"
    private const val EXTRA_ARTWORK = "omo.song.artwork"
    private const val EXTRA_DURATION = "omo.song.duration"
    private const val EXTRA_SOURCE = "omo.song.source"

    fun uriFor(songId: String): Uri = Uri.Builder()
        .scheme(URI_SCHEME)
        .authority(URI_HOST)
        .appendPath(songId)
        .build()

    fun songIdFrom(uri: Uri): String? =
        if (uri.scheme == URI_SCHEME && uri.authority == URI_HOST) uri.lastPathSegment else null

    fun toMediaItem(song: Song): MediaItem {
        val extras = Bundle().apply {
            putString(EXTRA_ID, song.id)
            putString(EXTRA_TITLE, song.title)
            putString(EXTRA_ARTIST, song.artist)
            putString(EXTRA_ALBUM, song.album)
            putString(EXTRA_ARTWORK, song.artworkUrl)
            putLong(EXTRA_DURATION, song.duration)
            putString(EXTRA_SOURCE, song.sourceId)
        }
        val metadata = MediaMetadata.Builder()
            .setTitle(song.title)
            .setArtist(song.artist)
            .setAlbumTitle(song.album)
            .setArtworkUri(song.artworkUrl?.takeIf { it.isNotBlank() }?.let(Uri::parse))
            .setDurationMs(song.duration)
            .setExtras(extras)
            .build()
        return MediaItem.Builder()
            .setMediaId(song.id)
            .setUri(uriFor(song.id))
            .setMediaMetadata(metadata)
            .build()
    }

    fun toSong(item: MediaItem): Song? {
        val extras = item.mediaMetadata.extras
        val id = extras?.getString(EXTRA_ID) ?: item.mediaId.takeIf { it.isNotBlank() } ?: return null
        val title = extras?.getString(EXTRA_TITLE) ?: item.mediaMetadata.title?.toString() ?: return null
        val artist = extras?.getString(EXTRA_ARTIST) ?: item.mediaMetadata.artist?.toString().orEmpty()
        return Song(
            id = id,
            title = title,
            artist = artist,
            album = extras?.getString(EXTRA_ALBUM) ?: item.mediaMetadata.albumTitle?.toString(),
            artworkUrl = extras?.getString(EXTRA_ARTWORK) ?: item.mediaMetadata.artworkUri?.toString(),
            duration = extras?.getLong(EXTRA_DURATION, 0L) ?: item.mediaMetadata.durationMs ?: 0L,
            sourceId = extras?.getString(EXTRA_SOURCE) ?: id,
        )
    }
}
