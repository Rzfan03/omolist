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
pub async fn provider_stream(
    state: tauri::State<'_, AppState>,
    song_id: String,
    quality: Option<String>,
) -> Result<StreamInfo, String> {
    let (local_path, source_id, is_local) = {
        let conn = lock_db(&state)?;
        let song = library::get_song(&conn, &song_id)?;
        match song {
            Some(song) if song.source == "local" => {
                let stored = song.local_path.unwrap_or_default();
                let resolved =
                    crate::repositories::media::resolve_song_path(&state.data_dir, &stored);
                (resolved, None, true)
            }
            Some(song) => (None, Some(song.source_id.unwrap_or(song.id)), false),
            None => (None, Some(song_id.clone()), false),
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
        });
    }
    let client = state.client.clone();
    let video_id = source_id.unwrap_or(song_id);
    if video_id.starts_with("VL") || video_id.starts_with("MPREb_") {
        return Err("Choose a song to start playback.".into());
    }
    let quality = quality.unwrap_or_else(|| "high".into());
    youtube::resolve_stream(&client, &video_id, &quality).await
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
    let fetched = lyrics::fetch(
        &client,
        &song.id,
        &song.title,
        &song.artist,
        song.album.as_deref(),
        song.duration_ms,
    )
    .await?;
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
