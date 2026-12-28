package com.omo.music.domain.repository

import com.omo.music.domain.model.AlbumDetail
import com.omo.music.domain.model.AppSettings
import com.omo.music.domain.model.ArtistDetail
import com.omo.music.domain.model.AudioQuality
import com.omo.music.domain.model.HomeFeed
import com.omo.music.domain.model.Lyrics
import com.omo.music.domain.model.LyricsStyle
import com.omo.music.domain.model.QueueSnapshot
import com.omo.music.domain.model.RemotePlaylistDetail
import com.omo.music.domain.model.SearchFilter
import com.omo.music.domain.model.SearchResults
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.StorageSummary
import com.omo.music.domain.model.StreamInfo
import com.omo.music.domain.model.ThemeMode
import kotlinx.coroutines.flow.Flow

/** Remote music catalog used by the app. All calls return [Result] so network failures stay recoverable. */
interface MusicRepository {
    suspend fun getHomeFeed(forceRefresh: Boolean = false): Result<HomeFeed>
    suspend fun search(query: String, filter: SearchFilter): Result<SearchResults>
    suspend fun searchContinuation(continuation: String): Result<SearchResults>
    suspend fun getSuggestions(query: String): Result<List<String>>
    suspend fun getAlbum(browseId: String): Result<AlbumDetail>
    suspend fun getArtist(browseId: String): Result<ArtistDetail>
    suspend fun getRemotePlaylist(playlistId: String): Result<RemotePlaylistDetail>
    suspend fun getLyrics(songId: String, forceRefresh: Boolean = false): Result<Lyrics?>
    suspend fun getCachedSong(songId: String): Song?
}

/** Vendor-neutral contract implemented by the YouTube Music provider module. */
interface MusicProvider {
    suspend fun home(): Result<HomeFeed>
    suspend fun search(query: String, filter: SearchFilter): Result<SearchResults>
    suspend fun searchContinuation(continuation: String): Result<SearchResults>
    suspend fun suggestions(query: String): Result<List<String>>
    suspend fun album(browseId: String): Result<AlbumDetail>
    suspend fun artist(browseId: String): Result<ArtistDetail>
    suspend fun playlist(playlistId: String): Result<RemotePlaylistDetail>
    suspend fun resolveStream(songId: String): Result<StreamInfo>
    /** Returns raw lyrics text (LRC or plain) for a track, or null when the provider has none. */
    suspend fun lyrics(songId: String): Result<String?> = Result.success(null)
}

/** Resolves a playable stream URL for a track id. Implemented by the data layer. */
interface StreamResolver {
    suspend fun resolveStream(songId: String): Result<StreamInfo>
}

interface SettingsRepository {
    val settings: Flow<AppSettings>
    suspend fun setThemeMode(mode: ThemeMode)
    suspend fun setBlurEnabled(enabled: Boolean)
    suspend fun setBlurRadius(radius: Float)
    suspend fun setReducedTransparency(enabled: Boolean)
    suspend fun setReducedMotion(enabled: Boolean)
    suspend fun setDynamicArtworkBackground(enabled: Boolean)
    suspend fun setAudioQuality(quality: AudioQuality)
    suspend fun setLyricsStyle(style: LyricsStyle)
    suspend fun setPlaybackSpeed(speed: Float)
    suspend fun setGaplessEnabled(enabled: Boolean)
    suspend fun setCrossfadeMs(durationMs: Int)
    suspend fun setQueuePersistenceEnabled(enabled: Boolean)
    suspend fun setKeepListeningHistory(enabled: Boolean)
}

/** Loads and saves the playback queue across app restarts. */
interface QueueRepository {
    suspend fun loadQueue(): QueueSnapshot?
    suspend fun saveQueue(snapshot: QueueSnapshot)
    suspend fun clearQueue()
}

/** Reports and clears OMO's local caches without touching user library data or managed images. */
interface StorageRepository {
    suspend fun summary(): StorageSummary
    suspend fun clearCache(): Result<Unit>
}
