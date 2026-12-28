use crate::database::db::now_ms;
use crate::domain::models::{
    Album, Artist, LibrarySnapshot, ListeningHistoryEntry, Playlist, PlaylistDetail, Song,
};
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::HashSet;

const SONG_COLUMNS: &str = "s.id, s.title, s.artist, s.album, s.album_id, s.artwork_url, s.duration_ms, s.source, s.stream_url, s.local_path, s.source_id";

fn song_from_row(row: &rusqlite::Row<'_>, offset: usize) -> rusqlite::Result<Song> {
    Ok(Song {
        id: row.get(offset)?,
        title: row.get(offset + 1)?,
        artist: row.get(offset + 2)?,
        album: row.get(offset + 3)?,
        album_id: row.get(offset + 4)?,
        artwork_url: row.get(offset + 5)?,
        duration_ms: row.get(offset + 6)?,
        source: row.get(offset + 7)?,
        stream_url: row.get(offset + 8)?,
        local_path: row.get(offset + 9)?,
        source_id: row.get(offset + 10)?,
    })
}

pub fn upsert_song(conn: &Connection, song: &Song) -> Result<(), String> {
    let now = now_ms();
    conn.execute(
        "INSERT INTO songs(id, title, artist, album, album_id, artwork_url, duration_ms, source, stream_url, local_path, source_id, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           artist = excluded.artist,
           album = excluded.album,
           album_id = excluded.album_id,
           artwork_url = excluded.artwork_url,
           duration_ms = excluded.duration_ms,
           source = excluded.source,
           stream_url = excluded.stream_url,
           local_path = excluded.local_path,
           source_id = excluded.source_id,
           updated_at = excluded.updated_at",
        params![
            song.id,
            song.title,
            song.artist,
            song.album,
            song.album_id,
            song.artwork_url,
            song.duration_ms,
            song.source,
            song.stream_url,
            song.local_path,
            song.source_id,
            now
        ],
    )
    .map_err(|e| e.to_string())?;
    if let (Some(album), Some(album_id)) = (song.album.as_deref(), song.album_id.as_deref()) {
        conn.execute(
            "INSERT INTO albums(id, title, artist_name, artwork_url, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(id) DO UPDATE SET title = excluded.title, artist_name = excluded.artist_name, artwork_url = COALESCE(excluded.artwork_url, albums.artwork_url), updated_at = excluded.updated_at",
            params![album_id, album, song.artist, song.artwork_url, now],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn like_song(conn: &mut Connection, song: &Song) -> Result<(), String> {
    upsert_song(conn, song)?;
    conn.execute(
        "INSERT INTO favorites(song_id, added_at) VALUES (?1, ?2) ON CONFLICT(song_id) DO NOTHING",
        params![song.id, now_ms()],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn unlike_song(conn: &Connection, song_id: &str) -> Result<(), String> {
    conn.execute("DELETE FROM favorites WHERE song_id = ?1", params![song_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn liked_songs(conn: &Connection) -> Result<Vec<Song>, String> {
    let sql = format!(
        "SELECT {} FROM favorites f INNER JOIN songs s ON s.id = f.song_id ORDER BY f.added_at DESC",
        SONG_COLUMNS
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| song_from_row(row, 0))
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn local_songs(conn: &Connection) -> Result<Vec<Song>, String> {
    let sql = format!(
        "SELECT {} FROM songs s WHERE s.source = 'local' ORDER BY s.updated_at DESC",
        SONG_COLUMNS
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| song_from_row(row, 0))
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn local_remove(conn: &Connection, song_id: &str) -> Result<Option<String>, String> {
    let path: Option<String> = conn
        .query_row(
            "SELECT local_path FROM songs WHERE id = ?1 AND source = 'local'",
            params![song_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM songs WHERE id = ?1 AND source = 'local'",
        params![song_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(path)
}

pub fn albums(conn: &Connection) -> Result<Vec<Album>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT COALESCE(album_id, 'album:' || lower(album)) AS id, album,
                    MAX(artist), MAX(artwork_url), COUNT(*)
             FROM songs WHERE album IS NOT NULL AND trim(album) != ''
             GROUP BY id, album ORDER BY MAX(updated_at) DESC LIMIT 200",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(Album {
                id: row.get(0)?,
                title: row.get(1)?,
                artist_id: None,
                artist_name: Some(row.get(2)?),
                artwork_url: row.get(3)?,
                year: None,
                track_count: row.get(4)?,
                description: None,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn artists(conn: &Connection) -> Result<Vec<Artist>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT 'artist:' || lower(trim(artist)) AS id, trim(artist) AS name, MAX(artwork_url)
             FROM songs WHERE trim(artist) != ''
             GROUP BY id, name ORDER BY name COLLATE NOCASE ASC LIMIT 200",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(Artist {
                id: row.get(0)?,
                name: row.get(1)?,
                artwork_url: row.get(2)?,
                description: None,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

fn playlist_from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Playlist> {
    Ok(Playlist {
        id: row.get(0)?,
        name: row.get(1)?,
        description: row.get(2)?,
        artwork_uri: row.get(3)?,
        is_favorite: row.get::<_, i64>(4)? != 0,
        track_count: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

const PLAYLIST_SELECT: &str = "SELECT p.id, p.name, p.description, p.artwork_uri, p.is_favorite,
    (SELECT COUNT(*) FROM playlist_songs ps WHERE ps.playlist_id = p.id) AS track_count,
    p.created_at, p.updated_at FROM playlists p";

pub fn playlists(conn: &Connection) -> Result<Vec<Playlist>, String> {
    let sql = format!(
        "{} ORDER BY p.is_favorite DESC, p.updated_at DESC",
        PLAYLIST_SELECT
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], playlist_from_row)
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn playlist_detail(conn: &Connection, id: i64) -> Result<Option<PlaylistDetail>, String> {
    let sql = format!("{} WHERE p.id = ?1", PLAYLIST_SELECT);
    let playlist = conn
        .query_row(&sql, params![id], playlist_from_row)
        .optional()
        .map_err(|e| e.to_string())?;
    let Some(playlist) = playlist else {
        return Ok(None);
    };
    let song_sql = format!(
        "SELECT {} FROM playlist_songs ps INNER JOIN songs s ON s.id = ps.song_id WHERE ps.playlist_id = ?1 ORDER BY ps.position ASC",
        SONG_COLUMNS
    );
    let mut stmt = conn.prepare(&song_sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![id], |row| song_from_row(row, 0))
        .map_err(|e| e.to_string())?;
    let songs = rows
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())?;
    Ok(Some(PlaylistDetail { playlist, songs }))
}

pub fn create_playlist(
    conn: &Connection,
    name: &str,
    description: Option<String>,
) -> Result<Playlist, String> {
    let clean = name.trim();
    if clean.is_empty() {
        return Err("Playlist name is required.".into());
    }
    if clean.chars().count() > 80 {
        return Err("Playlist name must be 80 characters or fewer.".into());
    }
    let desc = description.and_then(|d| {
        let trimmed = d.trim().to_string();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        }
    });
    let now = now_ms();
    conn.execute(
        "INSERT INTO playlists(name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![clean, desc, now, now],
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    playlist_detail(conn, id)?
        .map(|detail| detail.playlist)
        .ok_or_else(|| "Could not create the playlist.".into())
}

pub fn update_playlist(
    conn: &Connection,
    id: i64,
    name: String,
    description: Option<String>,
    artwork_uri: Option<String>,
    is_favorite: bool,
) -> Result<Playlist, String> {
    let clean = name.trim();
    if clean.is_empty() {
        return Err("Playlist name is required.".into());
    }
    if clean.chars().count() > 80 {
        return Err("Playlist name must be 80 characters or fewer.".into());
    }
    let desc = description.and_then(|d| {
        let trimmed = d.trim().to_string();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        }
    });
    let changed = conn
        .execute(
            "UPDATE playlists SET name = ?1, description = ?2, artwork_uri = ?3, is_favorite = ?4, updated_at = ?5 WHERE id = ?6",
            params![clean, desc, artwork_uri, if is_favorite { 1 } else { 0 }, now_ms(), id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Playlist not found.".into());
    }
    let sql = format!("{} WHERE p.id = ?1", PLAYLIST_SELECT);
    conn.query_row(&sql, params![id], playlist_from_row)
        .map_err(|e| e.to_string())
}

pub fn delete_playlist(conn: &Connection, id: i64) -> Result<(), String> {
    conn.execute("DELETE FROM playlists WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn rewrite_playlist_songs(
    conn: &mut Connection,
    playlist_id: i64,
    song_ids: &[String],
) -> Result<(), String> {
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute(
        "DELETE FROM playlist_songs WHERE playlist_id = ?1",
        params![playlist_id],
    )
    .map_err(|e| e.to_string())?;
    let now = now_ms();
    for (index, song_id) in song_ids.iter().enumerate() {
        tx.execute(
            "INSERT INTO playlist_songs(playlist_id, song_id, position, added_at) VALUES (?1, ?2, ?3, ?4)",
            params![playlist_id, song_id, index as i64, now],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.execute(
        "UPDATE playlists SET updated_at = ?1 WHERE id = ?2",
        params![now, playlist_id],
    )
    .map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())
}

fn playlist_song_ids(conn: &Connection, playlist_id: i64) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare("SELECT song_id FROM playlist_songs WHERE playlist_id = ?1 ORDER BY position ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![playlist_id], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<String>>>()
        .map_err(|e| e.to_string())
}

pub fn add_to_playlist(conn: &mut Connection, playlist_id: i64, song: &Song) -> Result<(), String> {
    upsert_song(conn, song)?;
    let exists: Option<i64> = conn
        .query_row(
            "SELECT id FROM playlists WHERE id = ?1",
            params![playlist_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    if exists.is_none() {
        return Err("Playlist not found.".into());
    }
    let mut ids = playlist_song_ids(conn, playlist_id)?;
    ids.push(song.id.clone());
    rewrite_playlist_songs(conn, playlist_id, &ids)
}

pub fn remove_from_playlist(
    conn: &mut Connection,
    playlist_id: i64,
    position: usize,
) -> Result<(), String> {
    let mut ids = playlist_song_ids(conn, playlist_id)?;
    if position >= ids.len() {
        return Err("That song is not in the playlist.".into());
    }
    ids.remove(position);
    rewrite_playlist_songs(conn, playlist_id, &ids)
}

pub fn reorder_playlist(
    conn: &mut Connection,
    playlist_id: i64,
    from: usize,
    to: usize,
) -> Result<(), String> {
    let mut ids = playlist_song_ids(conn, playlist_id)?;
    if from >= ids.len() || to >= ids.len() || from == to {
        return Ok(());
    }
    let item = ids.remove(from);
    ids.insert(to, item);
    rewrite_playlist_songs(conn, playlist_id, &ids)
}

pub fn playlist_artwork_save(
    conn: &Connection,
    playlist_id: i64,
    artwork_uri: Option<String>,
) -> Result<Playlist, String> {
    let changed = conn
        .execute(
            "UPDATE playlists SET artwork_uri = ?1, updated_at = ?2 WHERE id = ?3",
            params![artwork_uri, now_ms(), playlist_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Playlist not found.".into());
    }
    let sql = format!("{} WHERE p.id = ?1", PLAYLIST_SELECT);
    conn.query_row(&sql, params![playlist_id], playlist_from_row)
        .map_err(|e| e.to_string())
}

pub fn history(conn: &Connection, limit: i64) -> Result<Vec<ListeningHistoryEntry>, String> {
    let sql = format!(
        "SELECT h.id, h.played_at, h.duration_played_ms, h.track_duration_ms, h.playback_completed, h.source, {} FROM listening_history h INNER JOIN songs s ON s.id = h.song_id ORDER BY h.played_at DESC LIMIT ?1",
        SONG_COLUMNS
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![limit], |row| {
            Ok(ListeningHistoryEntry {
                id: row.get(0)?,
                played_at: row.get(1)?,
                duration_played_ms: row.get(2)?,
                track_duration_ms: row.get(3)?,
                playback_completed: row.get::<_, i64>(4)? != 0,
                source: row.get(5)?,
                song: song_from_row(row, 6)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn history_all(conn: &Connection) -> Result<Vec<ListeningHistoryEntry>, String> {
    history(conn, 100_000)
}

pub fn record_play(conn: &Connection, song: &Song, source: &str) -> Result<i64, String> {
    upsert_song(conn, song)?;
    let now = now_ms();
    conn.execute(
        "INSERT INTO listening_history(song_id, played_at, duration_played_ms, track_duration_ms, playback_completed, source) VALUES (?1, ?2, 0, ?3, 0, ?4)",
        params![song.id, now, song.duration_ms, source],
    )
    .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

pub fn record_play_end(
    conn: &Connection,
    history_id: i64,
    duration_played_ms: i64,
    track_duration_ms: i64,
    completed: bool,
) -> Result<(), String> {
    conn.execute(
        "UPDATE listening_history SET duration_played_ms = ?1, track_duration_ms = ?2, playback_completed = ?3 WHERE id = ?4",
        params![duration_played_ms.max(0), track_duration_ms.max(0), if completed { 1 } else { 0 }, history_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn clear_history(conn: &Connection) -> Result<(), String> {
    conn.execute("DELETE FROM listening_history", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn get_song(conn: &Connection, id: &str) -> Result<Option<Song>, String> {
    let sql = format!("SELECT {} FROM songs s WHERE s.id = ?1", SONG_COLUMNS);
    conn.query_row(&sql, params![id], |row| song_from_row(row, 0))
        .optional()
        .map_err(|e| e.to_string())
}

pub fn snapshot(conn: &Connection) -> Result<LibrarySnapshot, String> {
    Ok(LibrarySnapshot {
        liked: liked_songs(conn)?,
        playlists: playlists(conn)?,
        albums: albums(conn)?,
        artists: artists(conn)?,
        history: history(conn, 100)?,
        local_songs: local_songs(conn)?,
    })
}

pub fn local_save(conn: &Connection, song: &Song) -> Result<Song, String> {
    if song.source != "local" {
        return Err("Local songs must use the local source.".into());
    }
    upsert_song(conn, song)?;
    get_song(conn, &song.id)?.ok_or_else(|| "Could not save the local track.".into())
}

pub fn liked_or_fallback_artists(conn: &Connection) -> Result<Vec<Artist>, String> {
    artists(conn)
}

pub fn local_path(conn: &Connection, song_id: &str) -> Result<Option<String>, String> {
    let song = get_song(conn, song_id)?;
    Ok(song.and_then(|s| s.local_path))
}

pub fn dedupe_artists(conn: &Connection) -> Result<usize, String> {
    let mut stmt = conn
        .prepare("SELECT trim(artist) FROM songs WHERE trim(artist) != ''")
        .map_err(|e| e.to_string())?;
    let names = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())?;
    let unique: HashSet<String> = names.into_iter().collect();
    Ok(unique.len())
}
