package com.omo.music.core.database

import com.omo.music.domain.model.Album
import com.omo.music.domain.model.Artist
import com.omo.music.domain.model.ListeningHistoryEntry
import com.omo.music.domain.model.Playlist
import com.omo.music.domain.model.SearchHistoryEntry
import com.omo.music.domain.model.Song
import com.omo.music.domain.model.UserProfile

fun UserProfileEntity.toDomain() = UserProfile(
    id = id,
    username = username,
    displayName = displayName,
    bio = bio,
    avatarUri = avatarUri,
    bannerUri = bannerUri,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

fun UserProfile.toEntity() = UserProfileEntity(
    id = id,
    username = username,
    displayName = displayName,
    bio = bio,
    avatarUri = avatarUri,
    bannerUri = bannerUri,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

fun SongEntity.toDomain() = Song(
    id = id,
    title = title,
    artist = artist,
    album = album,
    artworkUrl = artworkUrl,
    duration = duration,
    sourceId = sourceId,
)

fun Song.toEntity() = SongEntity(
    id = id,
    title = title,
    artist = artist,
    album = album,
    artworkUrl = artworkUrl,
    duration = duration,
    sourceId = sourceId,
)

fun ArtistEntity.toDomain() = Artist(id = id, name = name, artworkUrl = artworkUrl)

fun Artist.toEntity() = ArtistEntity(id = id, name = name, artworkUrl = artworkUrl)

fun AlbumEntity.toDomain(artistName: String? = null) = Album(
    id = id,
    title = title,
    artistId = artistId,
    artistName = artistName,
    artworkUrl = artworkUrl,
)

fun Album.toEntity() = AlbumEntity(
    id = id,
    title = title,
    artistId = artistId,
    artworkUrl = artworkUrl,
)

fun AlbumWithArtistName.toDomain() = album.toDomain(artistName)

fun PlaylistWithCount.toDomain() = Playlist(
    id = playlist.id,
    name = playlist.name,
    description = playlist.description,
    artworkUri = playlist.artworkUri,
    isFavorite = playlist.isFavorite,
    createdAt = playlist.createdAt,
    updatedAt = playlist.updatedAt,
    trackCount = trackCount,
)

fun HistoryRow.toDomain() = ListeningHistoryEntry(
    id = id,
    song = song.toDomain(),
    playedAt = playedAt,
    durationPlayedMs = durationPlayed,
    trackDurationMs = trackDuration,
    playbackCompleted = playbackCompleted,
    source = source,
)

fun SearchHistoryEntity.toDomain() = SearchHistoryEntry(id = id, query = query, searchedAt = searchedAt)
