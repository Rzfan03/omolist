use crate::database::db::now_ms;
use crate::domain::models::SearchHistoryEntry;
use rusqlite::{params, Connection};

pub fn list(conn: &Connection, limit: i64) -> Result<Vec<SearchHistoryEntry>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, query, searched_at FROM search_history ORDER BY searched_at DESC LIMIT ?1",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![limit], |row| {
            Ok(SearchHistoryEntry {
                id: row.get(0)?,
                query: row.get(1)?,
                searched_at: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn add(conn: &Connection, query: &str) -> Result<(), String> {
    let clean = query.trim();
    if clean.is_empty() {
        return Ok(());
    }
    let now = now_ms();
    conn.execute(
        "INSERT INTO search_history(query, searched_at) VALUES (?1, ?2)
         ON CONFLICT(query) DO UPDATE SET searched_at = excluded.searched_at",
        params![clean, now],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM search_history WHERE id NOT IN (SELECT id FROM search_history ORDER BY searched_at DESC LIMIT 20)",
        [],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn remove(conn: &Connection, id: i64) -> Result<(), String> {
    conn.execute("DELETE FROM search_history WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn clear(conn: &Connection) -> Result<(), String> {
    conn.execute("DELETE FROM search_history", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}
