use crate::commands::lock_db;
use crate::database::db::now_ms;
use crate::domain::models::*;
use crate::repositories::{library, media};
use crate::services::{backup, wrapped};
use crate::AppState;
use serde_json::json;
use std::fs;
use std::path::{Path, PathBuf};

fn dir_size(path: &Path) -> i64 {
    let Ok(entries) = fs::read_dir(path) else {
        return 0;
    };
    let mut total = 0i64;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            total += dir_size(&path);
        } else if let Ok(meta) = entry.metadata() {
            total += meta.len() as i64;
        }
    }
    total
}

fn runtime_dir(data_dir: &Path, name: &str) -> Result<PathBuf, String> {
    let dir = data_dir.join(name);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
pub fn app_info() -> serde_json::Value {
    json!({
        "name": "OMO",
        "version": env!("CARGO_PKG_VERSION"),
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
    })
}

#[tauri::command]
pub fn wrapped_compute(
    state: tauri::State<'_, AppState>,
    kind: String,
    start_ms: Option<i64>,
    end_ms: Option<i64>,
) -> Result<WrappedStats, String> {
    let (history, playlist_count) = {
        let conn = lock_db(&state)?;
        (
            library::history_all(&conn)?,
            library::playlists(&conn)?.len() as i64,
        )
    };
    let range = wrapped::range_for(&kind, start_ms, end_ms, now_ms());
    Ok(wrapped::compute(history, playlist_count, range))
}

#[tauri::command]
pub fn wrapped_range_label(
    kind: String,
    start_ms: Option<i64>,
    end_ms: Option<i64>,
) -> Result<String, String> {
    let range = wrapped::range_for(&kind, start_ms, end_ms, now_ms());
    Ok(wrapped::format_range_label(&range))
}

#[tauri::command]
pub fn library_local_audio(
    state: tauri::State<'_, AppState>,
    song_id: String,
) -> Result<String, String> {
    let local_path = {
        let conn = lock_db(&state)?;
        let song = library::get_song(&conn, &song_id)?
            .ok_or_else(|| "That song is not in the local library.".to_string())?;
        if song.source != "local" {
            return Err("That song is not a local file.".into());
        }
        let stored = song.local_path.unwrap_or_default();
        media::resolve_song_path(&state.data_dir, &stored).ok_or_else(|| {
            "This local file is missing from OMO storage. Import it again.".to_string()
        })?
    };
    let path = PathBuf::from(local_path);
    let base = state.data_dir.join("music");
    if !path.starts_with(&base) {
        return Err("That file is outside local music storage.".into());
    }
    let encoded = urlencoding::encode(&song_id);
    #[cfg(any(target_os = "android", target_os = "windows"))]
    let url = format!("http://omomedia.localhost/{encoded}");
    #[cfg(not(any(target_os = "android", target_os = "windows")))]
    let url = format!("omomedia://localhost/{encoded}");
    Ok(url)
}

#[tauri::command]
pub fn backup_export(state: tauri::State<'_, AppState>) -> Result<String, String> {
    let conn = lock_db(&state)?;
    backup::export(&conn, &state.data_dir)
}

#[tauri::command]
pub fn backup_import(
    state: tauri::State<'_, AppState>,
    payload: String,
    overwrite: bool,
) -> Result<ImportSummary, String> {
    let mut conn = lock_db(&state)?;
    backup::import(&mut conn, &state.data_dir, &payload, overwrite)
}

#[tauri::command]
pub fn backup_inspect(payload: String) -> Result<BackupInfo, String> {
    backup::inspect(&payload)
}

#[tauri::command]
pub fn backup_save(state: tauri::State<'_, AppState>, payload: String) -> Result<String, String> {
    let dir = runtime_dir(&state.data_dir, "backups")?;
    let path = dir.join(format!("omo-backup-{}.json", now_ms()));
    fs::write(&path, payload).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn wrapped_export_pages(
    state: tauri::State<'_, AppState>,
    pages: Vec<String>,
) -> Result<Vec<String>, String> {
    if pages.is_empty() {
        return Err("Nothing to export.".into());
    }
    if pages.len() > 16 {
        return Err("A Wrapped export can include at most 16 pages.".into());
    }
    let dir = runtime_dir(&state.data_dir, "wrapped")?;
    let stamp = now_ms();
    let mut saved = Vec::with_capacity(pages.len());
    for (index, data_url) in pages.iter().enumerate() {
        let (mime, bytes) = media::decode_data_url(data_url)?;
        let ext = match mime.as_str() {
            "image/png" => "png",
            "image/jpeg" | "image/jpg" => "jpg",
            _ => return Err("Wrapped exports must be PNG or JPEG images.".into()),
        };
        if bytes.len() > 30 * 1024 * 1024 {
            return Err("Each Wrapped image must be 30 MB or smaller.".into());
        }
        let path = dir.join(format!("omo-wrapped-{}-{:02}.{}", stamp, index + 1, ext));
        fs::write(&path, bytes).map_err(|e| e.to_string())?;
        saved.push(path.to_string_lossy().to_string());
    }
    Ok(saved)
}

#[tauri::command]
pub fn storage_summary(state: tauri::State<'_, AppState>) -> Result<StorageSummary, String> {
    let db_path = state.data_dir.join("omo.db");
    let database_bytes = fs::metadata(&db_path).map(|m| m.len() as i64).unwrap_or(0)
        + fs::metadata(state.data_dir.join("omo.db-wal"))
            .map(|m| m.len() as i64)
            .unwrap_or(0)
        + fs::metadata(state.data_dir.join("omo.db-shm"))
            .map(|m| m.len() as i64)
            .unwrap_or(0);
    let cache_bytes = dir_size(&state.cache_dir);
    let media_bytes =
        dir_size(&state.data_dir.join("media")) + dir_size(&state.data_dir.join("wrapped"));
    let music_bytes = dir_size(&state.data_dir.join("music"));
    Ok(StorageSummary {
        database_bytes,
        cache_bytes,
        media_bytes,
        music_bytes,
        total_bytes: database_bytes + cache_bytes + media_bytes + music_bytes,
    })
}

#[tauri::command]
pub fn cache_clear(state: tauri::State<'_, AppState>) -> Result<i64, String> {
    let before = dir_size(&state.cache_dir);
    if let Ok(entries) = fs::read_dir(&state.cache_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                let _ = fs::remove_dir_all(path);
            } else {
                let _ = fs::remove_file(path);
            }
        }
    }
    let conn = lock_db(&state)?;
    conn.execute("DELETE FROM cached_metadata", [])
        .map_err(|e| e.to_string())?;
    let after = dir_size(&state.cache_dir);
    Ok((before - after).max(0))
}

#[tauri::command]
pub fn media_delete(state: tauri::State<'_, AppState>, path: String) -> Result<(), String> {
    let candidate = PathBuf::from(&path);
    if !candidate.starts_with(&state.data_dir) {
        return Err("That file is outside app storage.".into());
    }
    if candidate.is_file() {
        fs::remove_file(candidate).map_err(|e| e.to_string())?;
    }
    Ok(())
}
