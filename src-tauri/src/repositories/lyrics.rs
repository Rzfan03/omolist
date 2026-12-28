use crate::database::db::now_ms;
use crate::domain::models::LyricsData;
use rusqlite::{params, Connection, OptionalExtension};

pub fn get(conn: &Connection, song_id: &str) -> Result<Option<LyricsData>, String> {
    conn.query_row(
        "SELECT song_id, content, language, is_synced, source, updated_at FROM lyrics WHERE song_id = ?1",
        params![song_id],
        |row| {
            Ok(LyricsData {
                song_id: row.get(0)?,
                content: row.get(1)?,
                language: row.get(2)?,
                is_synced: row.get::<_, i64>(3)? != 0,
                source: row.get(4)?,
                updated_at: row.get(5)?,
            })
        },
    )
    .optional()
    .map_err(|e| e.to_string())
}

pub fn save(
    conn: &Connection,
    song_id: &str,
    content: &str,
    language: Option<&str>,
    is_synced: bool,
    source: &str,
) -> Result<LyricsData, String> {
    let now = now_ms();
    conn.execute(
        "INSERT INTO lyrics(song_id, content, language, is_synced, source, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(song_id) DO UPDATE SET content = excluded.content, language = excluded.language, is_synced = excluded.is_synced, source = excluded.source, updated_at = excluded.updated_at",
        params![song_id, content, language, if is_synced { 1 } else { 0 }, source, now],
    )
    .map_err(|e| e.to_string())?;
    get(conn, song_id)?.ok_or_else(|| "Could not cache lyrics.".into())
}
