use crate::commands::lock_db;
use crate::domain::models::*;
use crate::providers::{lyrics, youtube};
use crate::repositories::{library, lyrics as lyrics_repo};
use crate::AppState;

#[tauri::command]
pub async fn provider_search(
    state: tauri::State<'_, AppState>,
    query: String,
    filter: Option<String>,
) -> Result<SearchResults, String> {
    let client = state.client.clone();
    youtube::search(&client, &query, filter.as_deref()).await
}

#[tauri::command]
pub async fn provider_suggestions(
    state: tauri::State<'_, AppState>,
    query: String,
) -> Result<Vec<String>, String> {
    let client = state.client.clone();
    youtube::suggestions(&client, &query).await
}

#[tauri::command]
pub async fn provider_album(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<AlbumDetail, String> {
    let client = state.client.clone();
    youtube::album_detail(&client, &id).await
}

#[tauri::command]
pub async fn provider_artist(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<ArtistDetail, String> {
    let client = state.client.clone();
    youtube::artist_detail(&client, &id).await
}

#[tauri::command]
pub async fn provider_playlist(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<RemotePlaylistDetail, String> {
    let client = state.client.clone();
    youtube::playlist_detail(&client, &id).await
}

#[tauri::command]
fn suspicious_artist(artist: &str) -> bool {
    let lower = artist.trim().to_ascii_lowercase();
    lower.is_empty()
        || lower == "unknown artist"
        || matches!(
            lower.as_str(),
            "song" | "video" | "album" | "single" | "ep" | "playlist" | "artist" | "explicit"
        )
}

fn merge_track_metadata(existing: Option<&Song>, track: Song) -> (Song, bool) {
    let Some(existing) = existing else {
        return (track, true);
    };
    let mut merged = existing.clone();
    let mut changed = false;
    if suspicious_artist(&merged.artist) {
        merged.artist = track.artist.clone();
        merged.album = track.album.clone();
        merged.album_id = None;
        changed = true;
    } else if merged.album.is_none() && track.album.is_some() {
        merged.album = track.album.clone();
        changed = true;
    }
    if merged.duration_ms <= 0 && track.duration_ms > 0 {
        merged.duration_ms = track.duration_ms;
        changed = true;
    }
    if merged.artwork_url.is_none() && track.artwork_url.is_some() {
        merged.artwork_url = track.artwork_url.clone();
        changed = true;
    }
    if merged.title.trim().is_empty() && !track.title.trim().is_empty() {
        merged.title = track.title.clone();
        changed = true;
    }
    (merged, changed)
}

#[tauri::command]
pub async fn provider_stream(
    state: tauri::State<'_, AppState>,
    song_id: String,
    quality: Option<String>,
) -> Result<StreamInfo, String> {
    let (existing, local_path, source_id, is_local) = {
        let conn = lock_db(&state)?;
        let song = library::get_song(&conn, &song_id)?;
        match song {
            Some(song) if song.source == "local" => {
                let stored = song.local_path.clone().unwrap_or_default();
                let resolved =
                    crate::repositories::media::resolve_song_path(&state.data_dir, &stored);
                (Some(song), resolved, None, true)
            }
            Some(song) => {
                let source_id = song.source_id.clone().unwrap_or_else(|| song.id.clone());
                (Some(song), None, Some(source_id), false)
            }
            None => (None, None, Some(song_id.clone()), false),
        }
    };
    if is_local && local_path.is_none() {
        return Err("This local file is missing from OMO storage. Import it again.".into());
    }
    if let Some(path) = local_path {
        return Ok(StreamInfo {
            url: None,
            local_path: Some(path),
            mime_type: None,
            expires_at: None,
            track: None,
        });
    }
    let client = state.client.clone();
    let video_id = source_id.unwrap_or(song_id);
    if video_id.starts_with("VL") || video_id.starts_with("MPREb_") {
        return Err("Choose a song to start playback.".into());
    }
    let quality = quality.unwrap_or_else(|| "high".into());
    let mut info = youtube::resolve_stream(&client, &video_id, &quality).await?;
    let mut repaired_track = None;
    if let Some(track) = info.track.take() {
        let (merged, changed) = merge_track_metadata(existing.as_ref(), track);
        if changed {
            let conn = lock_db(&state)?;
            library::upsert_song(&conn, &merged)?;
            repaired_track = Some(merged);
        }
    }
    info.track = repaired_track;
    Ok(info)
}

#[tauri::command]
pub fn lyrics_get(
    state: tauri::State<'_, AppState>,
    song_id: String,
) -> Result<Option<LyricsData>, String> {
    let conn = lock_db(&state)?;
    lyrics_repo::get(&conn, &song_id)
}

#[tauri::command]
pub async fn lyrics_fetch(
    state: tauri::State<'_, AppState>,
    song: Song,
) -> Result<LyricsData, String> {
    {
        let conn = lock_db(&state)?;
        library::upsert_song(&conn, &song)?;
        if let Some(cached) = lyrics_repo::get(&conn, &song.id)? {
            return Ok(cached);
        }
    }
    let client = state.client.clone();
    let fetched = lyrics::fetch(&client, &song).await?;
    let conn = lock_db(&state)?;
    lyrics_repo::save(
        &conn,
        &fetched.song_id,
        &fetched.content,
        fetched.language.as_deref(),
        fetched.is_synced,
        &fetched.source,
    )
}
