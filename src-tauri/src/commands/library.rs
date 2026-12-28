use crate::commands::lock_db;
use crate::domain::models::*;
use crate::repositories::{library, media, queue, search_history, settings};
use crate::AppState;
use base64::Engine;

#[tauri::command]
pub fn library_snapshot(state: tauri::State<'_, AppState>) -> Result<LibrarySnapshot, String> {
    let conn = lock_db(&state)?;
    library::snapshot(&conn)
}

#[tauri::command]
pub fn library_liked(state: tauri::State<'_, AppState>) -> Result<Vec<Song>, String> {
    let conn = lock_db(&state)?;
    library::liked_songs(&conn)
}

#[tauri::command]
pub fn library_like(state: tauri::State<'_, AppState>, song: Song) -> Result<(), String> {
    let mut conn = lock_db(&state)?;
    library::like_song(&mut conn, &song)
}

#[tauri::command]
pub fn library_unlike(state: tauri::State<'_, AppState>, song_id: String) -> Result<(), String> {
    let conn = lock_db(&state)?;
    library::unlike_song(&conn, &song_id)
}

#[tauri::command]
pub fn library_playlists(state: tauri::State<'_, AppState>) -> Result<Vec<Playlist>, String> {
    let conn = lock_db(&state)?;
    library::playlists(&conn)
}

#[tauri::command]
pub fn library_playlist_detail(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
) -> Result<Option<PlaylistDetail>, String> {
    let conn = lock_db(&state)?;
    library::playlist_detail(&conn, playlist_id)
}

#[tauri::command]
pub fn library_create_playlist(
    state: tauri::State<'_, AppState>,
    name: String,
    description: Option<String>,
) -> Result<Playlist, String> {
    let conn = lock_db(&state)?;
    library::create_playlist(&conn, &name, description)
}

#[tauri::command]
pub fn library_update_playlist(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
    name: String,
    description: Option<String>,
    artwork_uri: Option<String>,
    is_favorite: bool,
) -> Result<Playlist, String> {
    let conn = lock_db(&state)?;
    let previous = library::playlist_detail(&conn, playlist_id)?.map(|d| d.playlist);
    let updated = library::update_playlist(
        &conn,
        playlist_id,
        name,
        description,
        artwork_uri.clone(),
        is_favorite,
    )?;
    if let Some(old) = previous {
        if old.artwork_uri != artwork_uri {
            if let Some(path) = old.artwork_uri {
                media::delete_file(&path);
            }
        }
    }
    Ok(updated)
}

#[tauri::command]
pub fn library_delete_playlist(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
) -> Result<(), String> {
    let conn = lock_db(&state)?;
    let existing = library::playlist_detail(&conn, playlist_id)?.map(|d| d.playlist);
    if let Some(playlist) = existing {
        if let Some(path) = playlist.artwork_uri {
            media::delete_file(&path);
        }
    }
    library::delete_playlist(&conn, playlist_id)
}

#[tauri::command]
pub fn library_add_to_playlist(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
    song: Song,
) -> Result<(), String> {
    let mut conn = lock_db(&state)?;
    library::add_to_playlist(&mut conn, playlist_id, &song)
}

#[tauri::command]
pub fn library_remove_from_playlist(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
    position: i64,
) -> Result<(), String> {
    let mut conn = lock_db(&state)?;
    library::remove_from_playlist(&mut conn, playlist_id, position.max(0) as usize)
}

#[tauri::command]
pub fn library_reorder_playlist(
    state: tauri::State<'_, AppState>,
    playlist_id: i64,
    from: i64,
    to: i64,
) -> Result<(), String> {
    let mut conn = lock_db(&state)?;
    library::reorder_playlist(
        &mut conn,
        playlist_id,
        from.max(0) as usize,
        to.max(0) as usize,
    )
}

#[tauri::command]
pub fn library_record_play(
    state: tauri::State<'_, AppState>,
    song: Song,
    source: Option<String>,
) -> Result<i64, String> {
    let conn = lock_db(&state)?;
    let app_settings = settings::get_settings(&conn)?;
    if !app_settings.keep_listening_history {
        return Ok(0);
    }
    library::record_play(&conn, &song, source.as_deref().unwrap_or("player"))
}

#[tauri::command]
pub fn library_record_play_end(
    state: tauri::State<'_, AppState>,
    history_id: i64,
    duration_played_ms: i64,
    track_duration_ms: i64,
    completed: bool,
) -> Result<(), String> {
    if history_id <= 0 {
        return Ok(());
    }
    let conn = lock_db(&state)?;
    library::record_play_end(
        &conn,
        history_id,
        duration_played_ms,
        track_duration_ms,
        completed,
    )
}

#[tauri::command]
pub fn library_history(
    state: tauri::State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<ListeningHistoryEntry>, String> {
    let conn = lock_db(&state)?;
    library::history(&conn, limit.unwrap_or(100).clamp(1, 100_000))
}

#[tauri::command]
pub fn library_clear_history(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let conn = lock_db(&state)?;
    library::clear_history(&conn)
}

#[tauri::command]
pub fn library_albums(state: tauri::State<'_, AppState>) -> Result<Vec<Album>, String> {
    let conn = lock_db(&state)?;
    library::albums(&conn)
}

#[tauri::command]
pub fn library_artists(state: tauri::State<'_, AppState>) -> Result<Vec<Artist>, String> {
    let conn = lock_db(&state)?;
    library::artists(&conn)
}

#[tauri::command]
pub fn library_local_songs(state: tauri::State<'_, AppState>) -> Result<Vec<Song>, String> {
    let conn = lock_db(&state)?;
    library::local_songs(&conn)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn library_local_import(
    state: tauri::State<'_, AppState>,
    file_name: String,
    data_url: String,
    title: String,
    artist: String,
    album: Option<String>,
    duration_ms: i64,
    artwork_url: Option<String>,
) -> Result<Song, String> {
    let (_, payload) = data_url
        .split_once(',')
        .ok_or_else(|| "Audio data is not valid.".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|_| "Audio data could not be decoded.".to_string())?;
    let path = media::save_audio(&state.data_dir, &file_name, &bytes)?;
    let now = crate::database::db::now_ms();
    let song = Song {
        id: format!("local:{}:{}", now, file_name),
        title: if title.trim().is_empty() {
            file_name.clone()
        } else {
            title.trim().to_string()
        },
        artist: if artist.trim().is_empty() {
            "Unknown artist".into()
        } else {
            artist.trim().to_string()
        },
        album: album.filter(|a| !a.trim().is_empty()),
        album_id: None,
        artwork_url,
        duration_ms: duration_ms.max(0),
        source: "local".into(),
        stream_url: None,
        local_path: Some(path),
        source_id: None,
    };
    let conn = lock_db(&state)?;
    library::local_save(&conn, &song)
}

#[tauri::command]
pub fn library_local_remove(
    state: tauri::State<'_, AppState>,
    song_id: String,
) -> Result<(), String> {
    let conn = lock_db(&state)?;
    if let Some(path) = library::local_remove(&conn, &song_id)? {
        media::delete_file(&path);
    }
    Ok(())
}

#[tauri::command]
pub fn search_history_list(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<SearchHistoryEntry>, String> {
    let conn = lock_db(&state)?;
    search_history::list(&conn, 20)
}

#[tauri::command]
pub fn search_history_add(state: tauri::State<'_, AppState>, query: String) -> Result<(), String> {
    let conn = lock_db(&state)?;
    search_history::add(&conn, &query)
}

#[tauri::command]
pub fn search_history_remove(state: tauri::State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = lock_db(&state)?;
    search_history::remove(&conn, id)
}

#[tauri::command]
pub fn search_history_clear(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let conn = lock_db(&state)?;
    search_history::clear(&conn)
}

#[tauri::command]
pub fn queue_get(state: tauri::State<'_, AppState>) -> Result<Option<QueueSnapshot>, String> {
    let conn = lock_db(&state)?;
    queue::load(&conn)
}

#[tauri::command]
pub fn queue_save(
    state: tauri::State<'_, AppState>,
    snapshot: QueueSnapshot,
) -> Result<(), String> {
    let mut conn = lock_db(&state)?;
    queue::save(&mut conn, &snapshot)
}
