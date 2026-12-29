use crate::domain::models::{LyricsData, Song};
use reqwest::Client;
use serde_json::Value;

const USER_AGENT: &str = "OMO/1.0 (https://github.com/Rzfan03/omolist)";

fn normalize(value: &str) -> String {
    value
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn text_matches(expected: &str, candidate: &str) -> bool {
    let expected = normalize(expected);
    let candidate = normalize(candidate);
    if expected.is_empty() || candidate.is_empty() {
        return false;
    }
    expected == candidate || candidate.contains(&expected) || expected.contains(&candidate)
}

fn candidate_score(
    candidate: &Value,
    title: &str,
    artist: &str,
    album: Option<&str>,
    duration_ms: i64,
) -> i32 {
    let candidate_title = candidate
        .get("trackName")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let candidate_artist = candidate
        .get("artistName")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    if !text_matches(title, candidate_title) || !text_matches(artist, candidate_artist) {
        return -1;
    }
    let mut score = 0;
    if normalize(title) == normalize(candidate_title) {
        score += 60;
    } else {
        score += 30;
    }
    if normalize(artist) == normalize(candidate_artist) {
        score += 40;
    } else {
        score += 20;
    }
    if let Some(album) = album.filter(|value| !value.trim().is_empty()) {
        let candidate_album = candidate
            .get("albumName")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if text_matches(album, candidate_album) {
            score += 15;
        }
    }
    let candidate_duration_ms = candidate
        .get("duration")
        .and_then(|v| {
            v.as_f64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
        })
        .map(|seconds| (seconds * 1000.0).round() as i64)
        .unwrap_or(0);
    if duration_ms > 0 && candidate_duration_ms > 0 {
        let diff = (duration_ms - candidate_duration_ms).abs();
        if diff <= 2000 {
            score += 25;
        } else if diff <= 5000 {
            score += 15;
        } else if diff <= 10000 {
            score += 5;
        } else if diff > 20000 {
            score -= 25;
        }
    }
    let has_synced = candidate
        .get("syncedLyrics")
        .and_then(|v| v.as_str())
        .map(|value| !value.trim().is_empty())
        .unwrap_or(false);
    if has_synced {
        score += 5;
    }
    score
}

fn pick_candidate(
    candidates: &[Value],
    title: &str,
    artist: &str,
    album: Option<&str>,
    duration_ms: i64,
) -> Option<Value> {
    candidates
        .iter()
        .map(|candidate| {
            (
                candidate_score(candidate, title, artist, album, duration_ms),
                candidate,
            )
        })
        .filter(|(score, _)| *score >= 70)
        .max_by_key(|(score, _)| *score)
        .map(|(_, candidate)| candidate.clone())
}

async fn search_candidates(
    client: &Client,
    title: &str,
    artist: &str,
) -> Result<Vec<Value>, String> {
    let response = client
        .get("https://lrclib.net/api/search")
        .header("User-Agent", USER_AGENT)
        .query(&[("track_name", title), ("artist_name", artist)])
        .send()
        .await
        .map_err(|e| format!("Lyrics request failed: {e}"))?;
    if !response.status().is_success() {
        return Err("Lyrics are not available for this track.".into());
    }
    let results: Value = response.json().await.map_err(|e| e.to_string())?;
    Ok(results.as_array().cloned().unwrap_or_default())
}

pub async fn fetch(client: &Client, song: &Song) -> Result<LyricsData, String> {
    match fetch_lrclib(client, song).await {
        Ok(data) => Ok(data),
        Err(lrclib_error) => {
            if !song.id.starts_with("local:") {
                if let Ok(Some(content)) = crate::providers::youtube::lyrics(client, &song.id).await
                {
                    return Ok(LyricsData {
                        song_id: song.id.clone(),
                        content,
                        language: None,
                        is_synced: false,
                        source: "YouTube Music".into(),
                        updated_at: crate::database::db::now_ms(),
                    });
                }
            }
            Err(lrclib_error)
        }
    }
}

async fn fetch_lrclib(client: &Client, song: &Song) -> Result<LyricsData, String> {
    let title = song.title.trim();
    let artist = song.artist.trim();
    let album = song
        .album
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());
    let mut picked: Option<Value> = None;

    if song.duration_ms > 0 {
        let duration_secs = ((song.duration_ms + 500) / 1000).to_string();
        let mut query: Vec<(&str, String)> = vec![
            ("track_name", title.to_string()),
            ("artist_name", artist.to_string()),
            ("duration", duration_secs),
        ];
        if let Some(album) = album {
            query.push(("album_name", album.to_string()));
        }
        let response = client
            .get("https://lrclib.net/api/get")
            .header("User-Agent", USER_AGENT)
            .query(&query)
            .send()
            .await
            .map_err(|e| format!("Lyrics request failed: {e}"))?;
        if response.status().is_success() {
            if let Ok(value) = response.json::<Value>().await {
                if candidate_score(&value, title, artist, album, song.duration_ms) >= 70 {
                    picked = Some(value);
                }
            }
        }
    }

    if picked.is_none() {
        let candidates = search_candidates(client, title, artist).await?;
        picked = pick_candidate(&candidates, title, artist, album, song.duration_ms);
    }

    let value = picked.ok_or_else(|| "Lyrics are not available for this track.".to_string())?;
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
        song_id: song.id.clone(),
        content,
        language,
        is_synced,
        source: "LRCLIB".into(),
        updated_at: now,
    })
}
