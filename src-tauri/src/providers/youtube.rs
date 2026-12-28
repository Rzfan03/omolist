use crate::domain::models::{
    Album, AlbumDetail, Artist, ArtistDetail, CatalogItem, RemotePlaylist, RemotePlaylistDetail,
    SearchResults, Song, StreamInfo,
};
use reqwest::Client;
use serde_json::{json, Value};
use std::collections::HashSet;

const USER_AGENT: &str = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Mobile Safari/537.36";

fn client_version(client_name: &str) -> &'static str {
    if client_name == "ANDROID_VR" {
        "1.60.19"
    } else {
        "1.20250101.01.00"
    }
}

fn context(client_name: &str) -> Value {
    if client_name == "ANDROID_VR" {
        json!({
            "client": {
                "clientName": "ANDROID_VR",
                "clientVersion": client_version(client_name),
                "deviceMake": "Oculus",
                "deviceModel": "Quest 3",
                "androidSdkVersion": 32,
                "osName": "Android",
                "osVersion": "12",
                "hl": "en",
                "gl": "US"
            }
        })
    } else {
        json!({
            "client": {
                "clientName": "WEB_REMIX",
                "clientVersion": client_version(client_name),
                "hl": "en",
                "gl": "US"
            }
        })
    }
}

async fn post(client: &Client, url: &str, body: Value) -> Result<Value, String> {
    let response = client
        .post(url)
        .header("User-Agent", USER_AGENT)
        .header("Content-Type", "application/json")
        .header("Origin", "https://music.youtube.com")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("YouTube Music returned HTTP {status}."));
    }
    serde_json::from_str(&text)
        .map_err(|_| "YouTube Music returned an unexpected response.".to_string())
}

fn runs_text(value: &Value) -> Option<String> {
    if let Some(text) = value.get("text").and_then(|t| t.as_str()) {
        return Some(text.to_string());
    }
    if let Some(runs) = value.get("runs").and_then(|r| r.as_array()) {
        let joined: String = runs
            .iter()
            .filter_map(|run| run.get("text").and_then(|t| t.as_str()))
            .collect();
        if !joined.trim().is_empty() {
            return Some(joined.trim().to_string());
        }
    }
    if let Some(simple) = value.get("simpleText").and_then(|t| t.as_str()) {
        return Some(simple.to_string());
    }
    None
}

fn find_first_by_key<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    if let Some(obj) = value.as_object() {
        if let Some(found) = obj.get(key) {
            return Some(found);
        }
        for child in obj.values() {
            if let Some(found) = find_first_by_key(child, key) {
                return Some(found);
            }
        }
    } else if let Some(arr) = value.as_array() {
        for child in arr {
            if let Some(found) = find_first_by_key(child, key) {
                return Some(found);
            }
        }
    }
    None
}

fn walk(value: &Value, key: &str, out: &mut Vec<Value>) {
    if let Some(obj) = value.as_object() {
        if let Some(found) = obj.get(key) {
            out.push(found.clone());
        }
        for child in obj.values() {
            walk(child, key, out);
        }
    } else if let Some(arr) = value.as_array() {
        for child in arr {
            walk(child, key, out);
        }
    }
}

fn thumbnail_url(container: &Value) -> Option<String> {
    let thumbs = container
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .or_else(|| {
            container.pointer("/thumbnailRenderer/musicThumbnailRenderer/thumbnail/thumbnails")
        })
        .or_else(|| container.pointer("/thumbnail/thumbnails"))
        .and_then(|v| v.as_array())?;
    thumbs
        .iter()
        .filter_map(|t| t.get("url").and_then(|u| u.as_str()))
        .next_back()
        .map(|s| s.to_string())
}

fn parse_duration_ms(text: &str) -> Option<i64> {
    let parts: Vec<&str> = text.trim().split(':').collect();
    if parts.is_empty() || parts.len() > 3 {
        return None;
    }
    let mut seconds: i64 = 0;
    for part in parts {
        let value: i64 = part.trim().parse().ok()?;
        seconds = seconds * 60 + value;
    }
    Some(seconds * 1000)
}

fn find_duration_in_text(text: &str) -> Option<i64> {
    for token in text.split(|c: char| c == '•' || c == '·' || c == '|' || c == ' ' || c == ',') {
        let token = token.trim();
        if token.contains(':') && token.chars().all(|c| c.is_ascii_digit() || c == ':') {
            if let Some(ms) = parse_duration_ms(token) {
                return Some(ms);
            }
        }
    }
    None
}

fn endpoint_kind_and_id(
    renderer: &Value,
    title_runs: Option<&Value>,
) -> (String, Option<String>, String) {
    let mut endpoint = renderer.get("navigationEndpoint").cloned();
    if endpoint.is_none() {
        endpoint = title_runs
            .and_then(|runs| runs.get("runs"))
            .and_then(|runs| runs.as_array())
            .and_then(|runs| runs.first())
            .and_then(|run| run.get("navigationEndpoint"))
            .cloned();
    }
    let Some(endpoint) = endpoint else {
        return ("playlist".into(), None, String::new());
    };
    if let Some(video_id) = endpoint
        .pointer("/watchEndpoint/videoId")
        .and_then(|v| v.as_str())
    {
        return (
            "song".into(),
            Some(video_id.to_string()),
            video_id.to_string(),
        );
    }
    if let Some(browse) = endpoint.get("browseEndpoint") {
        let id = browse
            .get("browseId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let page_type = browse
            .pointer(
                "/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType",
            )
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let kind = if page_type.contains("ARTIST") || id.starts_with("UC") {
            "artist"
        } else if page_type.contains("ALBUM") || id.starts_with("MPREb_") {
            "album"
        } else if page_type.contains("PLAYLIST") || id.starts_with("VL") || id.starts_with("PL") {
            "playlist"
        } else {
            "album"
        };
        return (kind.to_string(), Some(id.clone()), id);
    }
    ("playlist".into(), None, String::new())
}

fn parse_item(renderer: &Value) -> Option<CatalogItem> {
    let title_container = renderer
        .pointer("/flexColumns/0/musicResponsiveListItemFlexColumnRenderer/text")
        .or_else(|| renderer.get("title"))
        .or_else(|| {
            renderer.pointer("/flexColumns/0/musicResponsiveListItemFlexColumnRenderer/text")
        })?;
    let title = runs_text(title_container)?;

    let mut subtitle_parts: Vec<String> = Vec::new();
    if let Some(flex) = renderer.get("flexColumns").and_then(|f| f.as_array()) {
        for column in flex.iter().skip(1) {
            if let Some(text) = column
                .pointer("/musicResponsiveListItemFlexColumnRenderer/text")
                .and_then(runs_text)
            {
                if !text.is_empty() {
                    subtitle_parts.push(text);
                }
            }
        }
    }
    if subtitle_parts.is_empty() {
        if let Some(sub) = renderer.get("subtitle").and_then(runs_text) {
            subtitle_parts.push(sub);
        }
    }
    let full_subtitle = subtitle_parts.join(" · ");
    let (kind, id, _) = endpoint_kind_and_id(renderer, Some(title_container));
    let id = id.filter(|s| !s.is_empty())?;

    let duration_ms = renderer
        .pointer("/fixedColumns/0/musicResponsiveListItemFixedColumnRenderer/text")
        .and_then(runs_text)
        .and_then(|t| parse_duration_ms(&t))
        .or_else(|| find_duration_in_text(&full_subtitle));

    let subtitle = if kind == "song" {
        full_subtitle
            .split('•')
            .map(|part| part.trim().to_string())
            .filter(|part| !part.is_empty() && find_duration_in_text(part).is_none())
            .collect::<Vec<_>>()
            .join(" · ")
    } else {
        full_subtitle.trim().to_string()
    };

    Some(CatalogItem {
        kind,
        id,
        title,
        subtitle,
        subtitle2: None,
        artwork_url: thumbnail_url(renderer),
        duration_ms,
    })
}

fn collect_renderers(response: &Value) -> Vec<Value> {
    let mut list_items = Vec::new();
    let mut two_row = Vec::new();
    walk(response, "musicResponsiveListItemRenderer", &mut list_items);
    walk(response, "musicTwoRowItemRenderer", &mut two_row);
    list_items.extend(two_row);
    list_items
}

fn parse_items(response: &Value) -> Vec<CatalogItem> {
    let mut seen: HashSet<(String, String)> = HashSet::new();
    let mut items = Vec::new();
    for renderer in collect_renderers(response) {
        if renderer.get("musicTwoRowItemRenderer").is_some() {
            // renderer is nested; unwrap
        }
        if let Some(item) = parse_item(&renderer) {
            if seen.insert((item.kind.clone(), item.id.clone())) {
                items.push(item);
            }
        }
    }
    items
}

pub async fn search(
    client: &Client,
    query: &str,
    filter: Option<&str>,
) -> Result<SearchResults, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(SearchResults {
            items: vec![],
            continuation: None,
        });
    }
    let body = json!({
        "context": context("WEB_REMIX"),
        "query": trimmed,
    });
    let response = post(
        client,
        "https://music.youtube.com/youtubei/v1/search?prettyPrint=false",
        body,
    )
    .await?;
    let mut items = parse_items(&response);
    if let Some(filter) = filter {
        if filter != "all" {
            let wanted = filter.trim_end_matches('s');
            items.retain(|item| item.kind == wanted);
        }
    }
    Ok(SearchResults {
        items,
        continuation: None,
    })
}

pub async fn suggestions(client: &Client, query: &str) -> Result<Vec<String>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(vec![]);
    }
    let url = format!(
        "https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q={}",
        urlencoding::encode(trimmed)
    );
    let response = client
        .get(url)
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| format!("Suggestion request failed: {e}"))?;
    if !response.status().is_success() {
        return Ok(vec![]);
    }
    let value: Value = response.json().await.map_err(|e| e.to_string())?;
    let suggestions = value
        .get(1)
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(|s| s.to_string()))
                .take(8)
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    Ok(suggestions)
}

fn header_value(response: &Value) -> Option<Value> {
    for key in [
        "musicResponsiveHeaderRenderer",
        "musicDetailHeaderRenderer",
        "musicEditablePlaylistDetailHeaderRenderer",
        "musicVisualHeaderRenderer",
    ] {
        if let Some(found) = find_first_by_key(response, key) {
            return Some(found.clone());
        }
    }
    None
}

fn header_title(header: &Value) -> String {
    header
        .get("title")
        .and_then(runs_text)
        .or_else(|| {
            header
                .pointer("/title/runs/0/text")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "Untitled".into())
}

fn header_subtitle(header: &Value) -> String {
    header
        .get("subtitle")
        .and_then(runs_text)
        .or_else(|| header.get("straplineTextOne").and_then(runs_text))
        .unwrap_or_default()
}

fn header_thumbnail(header: &Value) -> Option<String> {
    thumbnail_url(header)
}

fn song_from_item(
    item: CatalogItem,
    album: Option<&str>,
    album_id: Option<&str>,
    fallback_artwork: Option<&str>,
) -> Song {
    let mut parts: Vec<&str> = item.subtitle.split(" · ").collect();
    if parts.len() > 2 && find_duration_in_text(item.subtitle.as_str()).is_some() {
        parts = parts
            .into_iter()
            .filter(|p| find_duration_in_text(p).is_none())
            .collect();
    }
    let artist = parts
        .first()
        .copied()
        .unwrap_or("Unknown artist")
        .trim()
        .to_string();
    let album_name = album.map(|s| s.to_string()).or_else(|| {
        parts
            .get(1)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty() && s != &artist)
    });
    Song {
        id: item.id.clone(),
        title: item.title,
        artist,
        album: album_name,
        album_id: album_id.map(|s| s.to_string()),
        artwork_url: item
            .artwork_url
            .or_else(|| fallback_artwork.map(|s| s.to_string())),
        duration_ms: item.duration_ms.unwrap_or(0),
        source: "remote".into(),
        stream_url: None,
        local_path: None,
        source_id: Some(item.id),
    }
}

pub async fn album_detail(client: &Client, browse_id: &str) -> Result<AlbumDetail, String> {
    let body = json!({ "context": context("WEB_REMIX"), "browseId": browse_id });
    let response = post(
        client,
        "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false",
        body,
    )
    .await?;
    let header = header_value(&response);
    let title = header
        .as_ref()
        .map(header_title)
        .unwrap_or_else(|| "Album".into());
    let subtitle = header.as_ref().map(header_subtitle).unwrap_or_default();
    let artwork = header.as_ref().and_then(header_thumbnail);
    let artist = subtitle
        .split('·')
        .next()
        .unwrap_or("Unknown artist")
        .trim()
        .to_string();
    let items = parse_items(&response);
    let songs: Vec<Song> = items
        .into_iter()
        .filter(|item| item.kind == "song")
        .map(|item| song_from_item(item, Some(&title), Some(browse_id), artwork.as_deref()))
        .collect();
    let year = extract_year(&subtitle);
    let album = Album {
        id: browse_id.to_string(),
        title,
        artist_id: None,
        artist_name: Some(artist),
        artwork_url: artwork,
        year,
        track_count: songs.len() as i64,
        description: None,
    };
    Ok(AlbumDetail {
        album,
        songs,
        other_versions: vec![],
        description: None,
    })
}

fn extract_year(text: &str) -> Option<i32> {
    for token in text.split(|c: char| !c.is_ascii_digit()) {
        if token.len() == 4 {
            if let Ok(year) = token.parse::<i32>() {
                if (1900..=2100).contains(&year) {
                    return Some(year);
                }
            }
        }
    }
    None
}

pub async fn artist_detail(client: &Client, browse_id: &str) -> Result<ArtistDetail, String> {
    let body = json!({ "context": context("WEB_REMIX"), "browseId": browse_id });
    let response = post(
        client,
        "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false",
        body,
    )
    .await?;
    let header = header_value(&response);
    let name = header
        .as_ref()
        .map(header_title)
        .unwrap_or_else(|| "Artist".into());
    let artwork = header.as_ref().and_then(header_thumbnail);
    let description = find_first_by_key(&response, "musicDescriptionShelfRenderer")
        .and_then(|s| s.get("description").and_then(runs_text));
    let items = parse_items(&response);
    let mut top_songs = Vec::new();
    let mut albums = Vec::new();
    let mut singles = Vec::new();
    let mut playlists = Vec::new();
    for item in items {
        match item.kind.as_str() {
            "song" => top_songs.push(song_from_item(item, None, None, artwork.as_deref())),
            "album" => albums.push(Album {
                id: item.id,
                title: item.title,
                artist_id: Some(browse_id.to_string()),
                artist_name: Some(name.clone()),
                artwork_url: item.artwork_url,
                year: None,
                track_count: 0,
                description: Some(item.subtitle),
            }),
            "playlist" => playlists.push(RemotePlaylist {
                id: item.id,
                name: item.title,
                author: item.subtitle,
                artwork_url: item.artwork_url,
                track_count: None,
                description: None,
            }),
            _ => {}
        }
    }
    if albums.len() > 6 {
        singles = albums.split_off(6.min(albums.len()));
    }
    top_songs.truncate(10);
    albums.truncate(12);
    singles.truncate(12);
    playlists.truncate(12);
    let artist = Artist {
        id: browse_id.to_string(),
        name,
        artwork_url: artwork,
        description: description.clone(),
    };
    Ok(ArtistDetail {
        artist,
        description,
        top_songs,
        albums,
        singles,
        playlists,
    })
}

pub async fn playlist_detail(
    client: &Client,
    playlist_id: &str,
) -> Result<RemotePlaylistDetail, String> {
    let browse_id = if playlist_id.starts_with("VL") {
        playlist_id.to_string()
    } else {
        format!("VL{playlist_id}")
    };
    let body = json!({ "context": context("WEB_REMIX"), "browseId": browse_id });
    let response = post(
        client,
        "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false",
        body,
    )
    .await?;
    let header = header_value(&response);
    let name = header
        .as_ref()
        .map(header_title)
        .unwrap_or_else(|| "Playlist".into());
    let subtitle = header.as_ref().map(header_subtitle).unwrap_or_default();
    let artwork = header.as_ref().and_then(header_thumbnail);
    let items = parse_items(&response);
    let songs: Vec<Song> = items
        .into_iter()
        .filter(|item| item.kind == "song")
        .map(|item| song_from_item(item, None, None, artwork.as_deref()))
        .collect();
    let playlist = RemotePlaylist {
        id: playlist_id.to_string(),
        name,
        author: subtitle
            .split('·')
            .next()
            .unwrap_or("YouTube Music")
            .trim()
            .to_string(),
        artwork_url: artwork,
        track_count: Some(songs.len() as i64),
        description: None,
    };
    Ok(RemotePlaylistDetail { playlist, songs })
}

pub async fn resolve_stream(
    client: &Client,
    video_id: &str,
    quality: &str,
) -> Result<StreamInfo, String> {
    let body = json!({
        "context": context("ANDROID_VR"),
        "videoId": video_id,
        "contentCheckOk": true,
        "racyCheckOk": true,
    });
    let response = post(
        client,
        "https://music.youtube.com/youtubei/v1/player?prettyPrint=false",
        body,
    )
    .await?;
    if let Some(status) = response
        .pointer("/playabilityStatus/status")
        .and_then(|v| v.as_str())
    {
        if status != "OK" {
            let reason = response
                .pointer("/playabilityStatus/reason")
                .and_then(|v| v.as_str())
                .unwrap_or("This track is not playable right now.");
            return Err(reason.to_string());
        }
    }
    let formats = response
        .pointer("/streamingData/adaptiveFormats")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    let mut audios: Vec<&Value> = formats
        .iter()
        .filter(|f| {
            f.get("mimeType")
                .and_then(|m| m.as_str())
                .map(|m| m.starts_with("audio/"))
                .unwrap_or(false)
        })
        .collect();
    if audios.is_empty() {
        return Err("No audio stream was returned for this track.".into());
    }
    audios.sort_by_key(|f| f.get("bitrate").and_then(|b| b.as_i64()).unwrap_or(0));
    let chosen = match quality {
        "low" => audios.first().copied(),
        "normal" => audios.get(audios.len() / 2).copied(),
        _ => audios.last().copied(),
    }
    .or_else(|| audios.last().copied())
    .ok_or_else(|| "No audio stream was returned for this track.".to_string())?;
    let url = chosen
        .get("url")
        .and_then(|u| u.as_str())
        .map(|s| s.to_string());
    let Some(url) = url else {
        return Err(
            "This track uses a protected stream signature and cannot be resolved in this build."
                .into(),
        );
    };
    let expires = chosen
        .get("expiresInSeconds")
        .and_then(|v| v.as_str())
        .and_then(|s| s.parse::<i64>().ok())
        .map(|seconds| crate::database::db::now_ms() + seconds * 1000);
    Ok(StreamInfo {
        url: Some(url),
        local_path: None,
        mime_type: chosen
            .get("mimeType")
            .and_then(|m| m.as_str())
            .map(|s| s.to_string()),
        expires_at: expires,
    })
}
