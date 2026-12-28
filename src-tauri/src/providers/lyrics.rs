use crate::domain::models::LyricsData;
use reqwest::Client;
use serde_json::Value;

const USER_AGENT: &str = "OMO/1.0 (https://github.com/Rzfan03/omolist)";

pub async fn fetch(
    client: &Client,
    song_id: &str,
    title: &str,
    artist: &str,
    album: Option<&str>,
    duration_ms: i64,
) -> Result<LyricsData, String> {
    let duration_secs = if duration_ms > 0 {
        (duration_ms / 1000).to_string()
    } else {
        "0".into()
    };
    let mut query: Vec<(&str, String)> = vec![
        ("track_name", title.to_string()),
        ("artist_name", artist.to_string()),
        ("duration", duration_secs),
    ];
    if let Some(album) = album.filter(|a| !a.trim().is_empty()) {
        query.push(("album_name", album.to_string()));
    }
    let response = client
        .get("https://lrclib.net/api/get")
        .header("User-Agent", USER_AGENT)
        .query(&query)
        .send()
        .await
        .map_err(|e| format!("Lyrics request failed: {e}"))?;
    let value: Value = if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())?
    } else {
        let search = client
            .get("https://lrclib.net/api/search")
            .header("User-Agent", USER_AGENT)
            .query(&[("track_name", title), ("artist_name", artist)])
            .send()
            .await
            .map_err(|e| format!("Lyrics request failed: {e}"))?;
        if !search.status().is_success() {
            return Err("Lyrics are not available for this track.".into());
        }
        let results: Value = search.json().await.map_err(|e| e.to_string())?;
        results
            .as_array()
            .and_then(|arr| arr.first())
            .cloned()
            .ok_or_else(|| "Lyrics are not available for this track.".to_string())?
    };

    let synced = value
        .get("syncedLyrics")
        .and_then(|v| v.as_str())
        .filter(|s| !s.trim().is_empty());
    let plain = value
        .get("plainLyrics")
        .and_then(|v| v.as_str())
        .filter(|s| !s.trim().is_empty());
    let (content, is_synced) = if let Some(synced) = synced {
        (synced.to_string(), true)
    } else if let Some(plain) = plain {
        (plain.to_string(), false)
    } else {
        return Err("Lyrics are not available for this track.".into());
    };
    let language = value
        .get("lang")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let now = crate::database::db::now_ms();
    Ok(LyricsData {
        song_id: song_id.to_string(),
        content,
        language,
        is_synced,
        source: "LRCLIB".into(),
        updated_at: now,
    })
}
