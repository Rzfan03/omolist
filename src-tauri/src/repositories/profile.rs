use crate::database::db::now_ms;
use crate::domain::models::UserProfile;
use rusqlite::{params, Connection, OptionalExtension};

pub fn validate_username(username: &str) -> Result<String, String> {
    let trimmed = username.trim();
    if trimmed.len() < 3 || trimmed.len() > 24 {
        return Err("Username must be 3 to 24 characters.".into());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
    {
        return Err("Use letters, numbers, dots, underscores, or hyphens.".into());
    }
    Ok(trimmed.to_string())
}

fn row_to_profile(row: &rusqlite::Row<'_>) -> rusqlite::Result<UserProfile> {
    Ok(UserProfile {
        id: row.get(0)?,
        username: row.get(1)?,
        display_name: row.get(2)?,
        bio: row.get(3)?,
        avatar_uri: row.get(4)?,
        banner_uri: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

pub fn get_profile(conn: &Connection) -> Result<Option<UserProfile>, String> {
    conn.query_row(
        "SELECT id, username, display_name, bio, avatar_uri, banner_uri, created_at, updated_at FROM user_profiles WHERE id = 1",
        [],
        row_to_profile,
    )
    .optional()
    .map_err(|e| e.to_string())
}

pub fn create_profile(
    conn: &Connection,
    username: &str,
    display_name: Option<String>,
    bio: Option<String>,
    avatar_uri: Option<String>,
    banner_uri: Option<String>,
) -> Result<UserProfile, String> {
    let clean = validate_username(username)?;
    let existing = get_profile(conn)?;
    if existing.is_some() {
        return Err("A local profile already exists on this device.".into());
    }
    let now = now_ms();
    conn.execute(
        "INSERT INTO user_profiles(id, username, display_name, bio, avatar_uri, banner_uri, created_at, updated_at) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            clean,
            display_name.filter(|s| !s.trim().is_empty()),
            bio.filter(|s| !s.trim().is_empty()),
            avatar_uri.filter(|s| !s.trim().is_empty()),
            banner_uri.filter(|s| !s.trim().is_empty()),
            now,
            now
        ],
    )
    .map_err(|e| e.to_string())?;
    get_profile(conn)?.ok_or_else(|| "Could not load the new profile.".into())
}

pub fn update_profile(
    conn: &Connection,
    username: Option<String>,
    display_name: Option<String>,
    bio: Option<String>,
    avatar_uri: Option<String>,
    banner_uri: Option<String>,
) -> Result<UserProfile, String> {
    let current = get_profile(conn)?.ok_or_else(|| "No local profile exists.".to_string())?;
    let next_username = match username {
        Some(value) => validate_username(&value)?,
        None => current.username.clone(),
    };
    let now = now_ms();
    conn.execute(
        "UPDATE user_profiles SET username = ?1, display_name = ?2, bio = ?3, avatar_uri = ?4, banner_uri = ?5, updated_at = ?6 WHERE id = 1",
        params![
            next_username,
            display_name,
            bio,
            avatar_uri,
            banner_uri,
            now
        ],
    )
    .map_err(|e| e.to_string())?;
    get_profile(conn)?.ok_or_else(|| "Could not update the profile.".into())
}

pub fn reset_profile(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "DELETE FROM playlist_songs; DELETE FROM playlists; DELETE FROM favorites; DELETE FROM listening_history; DELETE FROM search_history; DELETE FROM queue_items; DELETE FROM queue_state; DELETE FROM lyrics; DELETE FROM cached_metadata; DELETE FROM wrapped_statistics; DELETE FROM user_profiles; DELETE FROM songs; DELETE FROM artists; DELETE FROM albums;",
    )
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn username_validation_accepts_allowed_characters() {
        assert_eq!(validate_username("  void_01.dev ").unwrap(), "void_01.dev");
        assert_eq!(validate_username("abc").unwrap(), "abc");
    }

    #[test]
    fn username_validation_rejects_short_long_and_invalid() {
        assert!(validate_username("ab").is_err());
        assert!(validate_username("this-username-is-far-too-long").is_err());
        assert!(validate_username("bad name").is_err());
        assert!(validate_username("bad@name").is_err());
    }
}
