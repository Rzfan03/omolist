use crate::domain::models::AppSettings;
use rusqlite::{params, Connection, OptionalExtension};

const KEY: &str = "app_settings";

pub fn get_settings(conn: &Connection) -> Result<AppSettings, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = ?1",
            params![KEY],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    match raw {
        Some(json) => Ok(serde_json::from_str::<AppSettings>(&json)
            .unwrap_or_default()
            .sanitized()),
        None => Ok(AppSettings::default()),
    }
}

pub fn save_settings(conn: &Connection, settings: AppSettings) -> Result<AppSettings, String> {
    let clean = settings.sanitized();
    let json = serde_json::to_string(&clean).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings(key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![KEY, json],
    )
    .map_err(|e| e.to_string())?;
    Ok(clean)
}
