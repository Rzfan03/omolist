package com.omo.music.core.playback

import androidx.media3.common.PlaybackException
import com.omo.music.domain.model.Song
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SongMediaItemsTest {
    private val song = Song(
        id = "vid:abc123",
        title = "First Light",
        artist = "Nova",
        album = "Dawn",
        artworkUrl = "https://img.example/cover.jpg",
        duration = 210_000L,
        sourceId = "abc123",
    )

    @Test
    fun uriCarriesOnlyStableSongId() {
        val uri = SongMediaItems.uriFor(song.id)
        assertEquals("omo", uri.scheme)
        assertEquals("track", uri.authority)
        assertEquals(song.id, SongMediaItems.songIdFrom(uri))
        assertNull(SongMediaItems.songIdFrom(android.net.Uri.parse("https://example.com/abc")))
    }

    @Test
    fun mediaItemRoundTripPreservesMetadataAndNeverNeedsStreamUrl() {
        val item = SongMediaItems.toMediaItem(song)
        assertEquals(song.id, item.mediaId)
        val uri = item.localConfiguration!!.uri
        assertEquals("omo", uri.scheme)
        assertEquals("track", uri.authority)
        assertEquals(song.id, SongMediaItems.songIdFrom(uri))

        val restored = SongMediaItems.toSong(item)
        assertEquals(song, restored)
    }

    @Test
    fun toSongFallsBackToMediaMetadataWhenExtrasAreMissing() {
        val item = SongMediaItems.toMediaItem(song)
        val stripped = item.buildUpon()
            .setMediaMetadata(item.mediaMetadata.buildUpon().setExtras(null).build())
            .build()
        val restored = SongMediaItems.toSong(stripped)
        assertEquals(song.id, restored?.id)
        assertEquals(song.title, restored?.title)
        assertEquals(song.artist, restored?.artist)
        assertEquals(song.album, restored?.album)
        assertEquals(song.artworkUrl, restored?.artworkUrl)
        assertEquals(song.duration, restored?.duration)
        // Without extras the stable media id doubles as the source id.
        assertEquals(song.id, restored?.sourceId)
    }

    @Test
    fun playbackErrorsMapToReadableMessages() {
        val offline = PlaybackException("io", null, PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED)
        assertTrue(describePlaybackError(offline).contains("network"))
        val timeout = PlaybackException("io", null, PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT)
        assertTrue(describePlaybackError(timeout).contains("network"))
        val http = PlaybackException("io", null, PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS)
        assertTrue(describePlaybackError(http).contains("music provider"))
        val generic = PlaybackException("x", IllegalStateException("stream expired"), PlaybackException.ERROR_CODE_UNSPECIFIED)
        assertTrue(describePlaybackError(generic).contains("stream expired"))
        val bare = PlaybackException("x", null, PlaybackException.ERROR_CODE_UNSPECIFIED)
        assertTrue(describePlaybackError(bare).contains("Try again"))
    }

    @Test
    fun playbackUiStateDerivesProgressAndAvailability() {
        val empty = PlaybackUiState()
        assertEquals(0f, empty.progress)
        assertTrue(!empty.hasTrack)
        assertTrue(!empty.hasNext)
        assertTrue(!empty.hasPrevious)

        val state = PlaybackUiState(
            currentSong = song,
            queue = listOf(song, song.copy(id = "second")),
            currentIndex = 0,
            positionMs = 30_000L,
            durationMs = 120_000L,
        )
        assertEquals(0.25f, state.progress)
        assertTrue(state.hasTrack)
        assertTrue(state.hasNext)
        assertTrue(state.hasPrevious)
        assertEquals(1f, state.copy(positionMs = 500_000L).progress)
    }
}
