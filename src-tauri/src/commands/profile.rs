use crate::commands::lock_db;
use crate::domain::models::{AppSettings, UserProfile};
use crate::repositories::{media, profile, settings};
use crate::AppState;

#[tauri::command]
pub fn profile_get(state: tauri::State<'_, AppState>) -> Result<Option<UserProfile>, String> {
    let conn = lock_db(&state)?;
    profile::get_profile(&conn)
}

#[tauri::command]
pub fn profile_create(
    state: tauri::State<'_, AppState>,
    username: String,
    display_name: Option<String>,
    bio: Option<String>,
    avatar_uri: Option<String>,
    banner_uri: Option<String>,
) -> Result<UserProfile, String> {
    let conn = lock_db(&state)?;
    profile::create_profile(&conn, &username, display_name, bio, avatar_uri, banner_uri)
}

#[tauri::command]
pub fn profile_update(
    state: tauri::State<'_, AppState>,
    username: Option<String>,
    display_name: Option<String>,
    bio: Option<String>,
    avatar_uri: Option<String>,
    banner_uri: Option<String>,
) -> Result<UserProfile, String> {
    let conn = lock_db(&state)?;
    let previous = profile::get_profile(&conn)?;
    let result =
        profile::update_profile(&conn, username, display_name, bio, avatar_uri, banner_uri)?;
    if let Some(old) = previous {
        if old.avatar_uri != result.avatar_uri {
            if let Some(path) = old.avatar_uri {
                media::delete_file(&path);
            }
        }
        if old.banner_uri != result.banner_uri {
            if let Some(path) = old.banner_uri {
                media::delete_file(&path);
            }
        }
    }
    Ok(result)
}

#[tauri::command]
pub fn profile_reset(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let conn = lock_db(&state)?;
    if let Some(current) = profile::get_profile(&conn)? {
        if let Some(path) = current.avatar_uri {
            media::delete_file(&path);
        }
        if let Some(path) = current.banner_uri {
            media::delete_file(&path);
        }
    }
    profile::reset_profile(&conn)
}

#[tauri::command]
pub fn save_media(
    state: tauri::State<'_, AppState>,
    kind: String,
    data_url: String,
) -> Result<String, String> {
    media::save_image(&state.data_dir, &kind, &data_url)
}

#[tauri::command]
pub fn media_read(state: tauri::State<'_, AppState>, path: String) -> Result<String, String> {
    let candidate = std::path::PathBuf::from(&path);
    let base = state.data_dir.clone();
    if !candidate.starts_with(&base) {
        return Err("That media file is outside app storage.".into());
    }
    media::read_data_url(&candidate)
}

#[tauri::command]
pub fn settings_get(state: tauri::State<'_, AppState>) -> Result<AppSettings, String> {
    let conn = lock_db(&state)?;
    settings::get_settings(&conn)
}

#[tauri::command]
pub fn settings_update(
    state: tauri::State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    let conn = lock_db(&state)?;
    settings::save_settings(&conn, settings)
}
