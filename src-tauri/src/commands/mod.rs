pub mod library;
pub mod profile;
pub mod providers;
pub mod system;

use crate::AppState;
use std::sync::MutexGuard;

pub fn lock_db<'a>(
    state: &'a tauri::State<'a, AppState>,
) -> Result<MutexGuard<'a, rusqlite::Connection>, String> {
    state
        .db
        .lock()
        .map_err(|_| "The local database is busy. Try again.".to_string())
}
