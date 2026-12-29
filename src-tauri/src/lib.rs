pub mod commands;
pub mod database;
pub mod domain;
pub mod media_protocol;
pub mod playback;
pub mod providers;
pub mod repositories;
pub mod services;

use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub data_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub client: reqwest::Client,
}

fn resolve_data_dir(app: &tauri::App) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("Could not resolve app data directory: {e}"))
}

fn resolve_cache_dir(app: &tauri::App) -> Result<PathBuf, String> {
    app.path()
        .app_cache_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Could not resolve cache directory: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .register_uri_scheme_protocol("omomedia", |ctx, request| {
            media_protocol::handle(ctx, request)
        })
        .setup(|app| {
            let data_dir = resolve_data_dir(app)?;
            let cache_dir = resolve_cache_dir(app)?;
            std::fs::create_dir_all(&data_dir)
                .map_err(|e| format!("Could not create app data directory: {e}"))?;
            std::fs::create_dir_all(&cache_dir)
                .map_err(|e| format!("Could not create cache directory: {e}"))?;
            let conn = database::db::init(&data_dir.join("omo.db"))
                .map_err(|e| format!("Could not open the local database: {e}"))?;
            let client = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(20))
                .connect_timeout(std::time::Duration::from_secs(10))
                .build()
                .map_err(|e| format!("Could not start the network client: {e}"))?;
            app.manage(AppState {
                db: Mutex::new(conn),
                data_dir,
                cache_dir,
                client,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::profile::profile_get,
            commands::profile::profile_create,
            commands::profile::profile_update,
            commands::profile::profile_reset,
            commands::profile::save_media,
            commands::profile::media_read,
            commands::profile::settings_get,
            commands::profile::settings_update,
            commands::library::library_snapshot,
            commands::library::library_liked,
            commands::library::library_like,
            commands::library::library_unlike,
            commands::library::library_playlists,
            commands::library::library_playlist_detail,
            commands::library::library_create_playlist,
            commands::library::library_update_playlist,
            commands::library::library_delete_playlist,
            commands::library::library_add_to_playlist,
            commands::library::library_remove_from_playlist,
            commands::library::library_reorder_playlist,
            commands::library::library_record_play,
            commands::library::library_record_play_end,
            commands::library::library_history,
            commands::library::library_clear_history,
            commands::library::library_albums,
            commands::library::library_artists,
            commands::library::library_local_songs,
            commands::library::library_local_import,
            commands::library::library_local_remove,
            commands::library::search_history_list,
            commands::library::search_history_add,
            commands::library::search_history_remove,
            commands::library::search_history_clear,
            commands::library::queue_get,
            commands::library::queue_save,
            commands::providers::provider_search,
            commands::providers::provider_suggestions,
            commands::providers::provider_album,
            commands::providers::provider_artist,
            commands::providers::provider_playlist,
            commands::providers::provider_stream,
            commands::providers::lyrics_get,
            commands::providers::lyrics_fetch,
            commands::system::app_info,
            commands::system::wrapped_compute,
            commands::system::wrapped_range_label,
            commands::system::library_local_audio,
            commands::system::backup_export,
            commands::system::backup_import,
            commands::system::backup_inspect,
            commands::system::backup_save,
            commands::system::wrapped_export_pages,
            commands::system::storage_summary,
            commands::system::cache_clear,
            commands::system::media_delete,
            playback::playback_capabilities,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OMO");
}
