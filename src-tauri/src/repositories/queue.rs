use crate::database::db::now_ms;
use crate::domain::models::{QueueSnapshot, Song};
use rusqlite::{params, Connection, OptionalExtension};

pub fn save(conn: &mut Connection, snapshot: &QueueSnapshot) -> Result<(), String> {
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM queue_items", [])
        .map_err(|e| e.to_string())?;
    for (index, song) in snapshot.items.iter().enumerate() {
        let json = serde_json::to_string(song).map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO queue_items(position, song_id, song_json) VALUES (?1, ?2, ?3)",
            params![index as i64, song.id, json],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.execute(
        "INSERT INTO queue_state(id, current_index, position_ms, shuffle, repeat_mode, updated_at)
         VALUES (1, ?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET current_index = excluded.current_index, position_ms = excluded.position_ms, shuffle = excluded.shuffle, repeat_mode = excluded.repeat_mode, updated_at = excluded.updated_at",
        params![snapshot.current_index, snapshot.position_ms, if snapshot.shuffle { 1 } else { 0 }, snapshot.repeat, now_ms()],
    )
    .map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())
}

pub fn load(conn: &Connection) -> Result<Option<QueueSnapshot>, String> {
    let state: Option<(i64, i64, i64, String, i64)> = conn
        .query_row(
            "SELECT current_index, position_ms, shuffle, repeat_mode, updated_at FROM queue_state WHERE id = 1",
            [],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    let Some((current_index, position_ms, shuffle, repeat, updated_at)) = state else {
        return Ok(None);
    };
    let mut stmt = conn
        .prepare("SELECT song_json FROM queue_items ORDER BY position ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    let json_rows = rows
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())?;
    let mut items = Vec::with_capacity(json_rows.len());
    for json in json_rows {
        if let Ok(song) = serde_json::from_str::<Song>(&json) {
            items.push(song);
        }
    }
    Ok(Some(QueueSnapshot {
        items,
        current_index: current_index.clamp(0, i64::MAX),
        position_ms,
        shuffle: shuffle != 0,
        repeat,
        updated_at,
    }))
}
