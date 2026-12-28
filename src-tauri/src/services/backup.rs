use crate::database::db::now_ms;
use crate::domain::models::*;
use crate::repositories::{library, media, profile, queue, search_history, settings};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const BACKUP_SCHEMA_VERSION: i64 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackupPlaylist {
    name: String,
    description: Option<String>,
    artwork_uri: Option<String>,
    is_favorite: bool,
    created_at: i64,
    updated_at: i64,
    songs: Vec<Song>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackupMedia {
    avatar: Option<String>,
    banner: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackupData {
    schema_version: i64,
    exported_at: i64,
    profile: Option<UserProfile>,
    playlists: Vec<BackupPlaylist>,
    favorites: Vec<Song>,
    history: Vec<ListeningHistoryEntry>,
    settings: AppSettings,
    queue: Option<QueueSnapshot>,
    search_history: Vec<SearchHistoryEntry>,
    media: BackupMedia,
}

fn read_media_if_exists(path: Option<&String>, data_dir: &Path) -> Option<String> {
    let path = path?;
    let candidate = std::path::PathBuf::from(path);
    if !candidate.starts_with(data_dir) {
        return None;
    }
    media::read_data_url(&candidate).ok()
}

pub fn inspect(payload: &str) -> Result<BackupInfo, String> {
    let value: serde_json::Value = serde_json::from_str(payload)
        .map_err(|_| "This file is not valid JSON and cannot be restored.".to_string())?;
    let schema_version = value
        .get("schemaVersion")
        .and_then(|v| v.as_i64())
        .ok_or_else(|| "This file is not an OMO backup.".to_string())?;
    if schema_version <= 0 || schema_version > BACKUP_SCHEMA_VERSION {
        return Err(format!(
            "Backup schema version {} is not supported by this build (supported: {}).",
            schema_version, BACKUP_SCHEMA_VERSION
        ));
    }
    let exported_at = value
        .get("exportedAt")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    Ok(BackupInfo {
        schema_version,
        exported_at,
    })
}

pub fn export(conn: &Connection, data_dir: &Path) -> Result<String, String> {
    let user_profile = profile::get_profile(conn)?;
    let mut playlists = Vec::new();
    for playlist in library::playlists(conn)? {
        let songs = library::playlist_detail(conn, playlist.id)?
            .map(|detail| detail.songs)
            .unwrap_or_default();
        playlists.push(BackupPlaylist {
            name: playlist.name,
            description: playlist.description,
            artwork_uri: playlist.artwork_uri,
            is_favorite: playlist.is_favorite,
            created_at: playlist.created_at,
            updated_at: playlist.updated_at,
            songs,
        });
    }
    let data = BackupData {
        schema_version: BACKUP_SCHEMA_VERSION,
        exported_at: now_ms(),
        media: BackupMedia {
            avatar: read_media_if_exists(
                user_profile.as_ref().and_then(|p| p.avatar_uri.as_ref()),
                data_dir,
            ),
            banner: read_media_if_exists(
                user_profile.as_ref().and_then(|p| p.banner_uri.as_ref()),
                data_dir,
            ),
        },
        profile: user_profile,
        playlists,
        favorites: library::liked_songs(conn)?,
        history: library::history_all(conn)?,
        settings: settings::get_settings(conn)?,
        queue: queue::load(conn)?,
        search_history: search_history::list(conn, 200)?,
        ..Default::default()
    };
    serde_json::to_string_pretty(&data).map_err(|e| e.to_string())
}

impl Default for BackupMedia {
    fn default() -> Self {
        Self {
            avatar: None,
            banner: None,
        }
    }
}

impl Default for BackupData {
    fn default() -> Self {
        Self {
            schema_version: BACKUP_SCHEMA_VERSION,
            exported_at: now_ms(),
            profile: None,
            playlists: vec![],
            favorites: vec![],
            history: vec![],
            settings: AppSettings::default(),
            queue: None,
            search_history: vec![],
            media: BackupMedia::default(),
        }
    }
}

pub fn import(
    conn: &mut Connection,
    data_dir: &Path,
    payload: &str,
    overwrite: bool,
) -> Result<ImportSummary, String> {
    let data: BackupData = serde_json::from_str(payload)
        .map_err(|_| "This file is not a valid OMO backup.".to_string())?;
    if data.schema_version <= 0 || data.schema_version > BACKUP_SCHEMA_VERSION {
        return Err(format!(
            "Backup schema version {} is not supported by this build (supported: {}).",
            data.schema_version, BACKUP_SCHEMA_VERSION
        ));
    }
    if let Some(user_profile) = &data.profile {
        profile::validate_username(&user_profile.username)?;
    }
    let has_existing = profile::get_profile(conn)?.is_some()
        || !library::playlists(conn)?.is_empty()
        || !library::liked_songs(conn)?.is_empty()
        || !library::history(conn, 1)?.is_empty();
    if has_existing && !overwrite {
        return Err(
            "Local data already exists. Confirm overwrite before restoring this backup.".into(),
        );
    }

    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute_batch(
        "DELETE FROM playlist_songs; DELETE FROM playlists; DELETE FROM favorites; DELETE FROM listening_history; DELETE FROM search_history; DELETE FROM queue_items; DELETE FROM queue_state; DELETE FROM lyrics; DELETE FROM cached_metadata; DELETE FROM wrapped_statistics; DELETE FROM user_profiles; DELETE FROM songs; DELETE FROM artists; DELETE FROM albums;",
    )
    .map_err(|e| e.to_string())?;

    let avatar_path = match &data.media.avatar {
        Some(value) => Some(media::save_image(data_dir, "avatar", value)?),
        None => None,
    };
    let banner_path = match &data.media.banner {
        Some(value) => Some(media::save_image(data_dir, "banner", value)?),
        None => None,
    };

    if let Some(user_profile) = &data.profile {
        let avatar_uri = avatar_path.or_else(|| user_profile.avatar_uri.clone());
        let banner_uri = banner_path.or_else(|| user_profile.banner_uri.clone());
        tx.execute(
            "INSERT INTO user_profiles(id, username, display_name, bio, avatar_uri, banner_uri, created_at, updated_at) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                user_profile.username,
                user_profile.display_name,
                user_profile.bio,
                avatar_uri,
                banner_uri,
                user_profile.created_at,
                now_ms()
            ],
        )
        .map_err(|e| e.to_string())?;
    }

    for song in &data.favorites {
        library::upsert_song(&tx, song)?;
        tx.execute(
            "INSERT INTO favorites(song_id, added_at) VALUES (?1, ?2) ON CONFLICT(song_id) DO NOTHING",
            params![song.id, now_ms()],
        )
        .map_err(|e| e.to_string())?;
    }

    for playlist in &data.playlists {
        tx.execute(
            "INSERT INTO playlists(name, description, artwork_uri, is_favorite, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                playlist.name,
                playlist.description,
                playlist.artwork_uri,
                if playlist.is_favorite { 1 } else { 0 },
                playlist.created_at,
                playlist.updated_at
            ],
        )
        .map_err(|e| e.to_string())?;
        let playlist_id = tx.last_insert_rowid();
        for (index, song) in playlist.songs.iter().enumerate() {
            library::upsert_song(&tx, song)?;
            tx.execute(
                "INSERT INTO playlist_songs(playlist_id, song_id, position, added_at) VALUES (?1, ?2, ?3, ?4)",
                params![playlist_id, song.id, index as i64, now_ms()],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    for entry in &data.history {
        library::upsert_song(&tx, &entry.song)?;
        tx.execute(
            "INSERT INTO listening_history(song_id, played_at, duration_played_ms, track_duration_ms, playback_completed, source) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                entry.song.id,
                entry.played_at,
                entry.duration_played_ms,
                entry.track_duration_ms,
                if entry.playback_completed { 1 } else { 0 },
                entry.source
            ],
        )
        .map_err(|e| e.to_string())?;
    }

    for entry in &data.search_history {
        tx.execute(
            "INSERT INTO search_history(query, searched_at) VALUES (?1, ?2) ON CONFLICT(query) DO UPDATE SET searched_at = excluded.searched_at",
            params![entry.query, entry.searched_at],
        )
        .map_err(|e| e.to_string())?;
    }

    if let Some(snapshot) = &data.queue {
        for (index, song) in snapshot.items.iter().enumerate() {
            let json = serde_json::to_string(song).map_err(|e| e.to_string())?;
            tx.execute(
                "INSERT INTO queue_items(position, song_id, song_json) VALUES (?1, ?2, ?3)",
                params![index as i64, song.id, json],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.execute(
            "INSERT INTO queue_state(id, current_index, position_ms, shuffle, repeat_mode, updated_at) VALUES (1, ?1, ?2, ?3, ?4, ?5)",
            params![
                snapshot.current_index,
                snapshot.position_ms,
                if snapshot.shuffle { 1 } else { 0 },
                snapshot.repeat,
                now_ms()
            ],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    settings::save_settings(conn, data.settings)?;

    Ok(ImportSummary {
        profile_restored: data.profile.is_some(),
        playlists_restored: data.playlists.len() as i64,
        favorites_restored: data.favorites.len() as i64,
        history_restored: data.history.len() as i64,
    })
}
