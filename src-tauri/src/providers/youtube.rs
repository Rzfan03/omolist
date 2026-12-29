use crate::domain::models::{
    Album, AlbumDetail, Artist, ArtistDetail, CatalogItem, RemotePlaylist, RemotePlaylistDetail,
    SearchResults, Song, StreamInfo,
};
use reqwest::Client;
use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::{Mutex, OnceLock};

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

fn visitor_store() -> &'static Mutex<Option<String>> {
    static STORE: OnceLock<Mutex<Option<String>>> = OnceLock::new();
    STORE.get_or_init(|| Mutex::new(None))
}

fn remember_visitor(response: &Value) {
    if let Some(visitor) = response
        .pointer("/responseContext/visitorData")
        .and_then(|v| v.as_str())
        .filter(|v| !v.is_empty())
    {
        if let Ok(mut slot) = visitor_store().lock() {
            *slot = Some(visitor.to_string());
        }
    }
}

fn cached_visitor() -> Option<String> {
    visitor_store().lock().ok().and_then(|slot| slot.clone())
}

fn reset_visitor() {
    if let Ok(mut slot) = visitor_store().lock() {
        *slot = None;
    }
}

fn with_visitor(mut body: Value, visitor: Option<&str>) -> Value {
    let Some(visitor) = visitor else {
        return body;
    };
    if let Some(client) = body
        .get_mut("context")
        .and_then(|context| context.get_mut("client"))
        .and_then(Value::as_object_mut)
    {
        client.insert("visitorData".into(), json!(visitor));
    }
    body
}

fn visitor_request(
    request: reqwest::RequestBuilder,
    visitor: Option<&str>,
) -> reqwest::RequestBuilder {
    let Some(visitor) = visitor else {
        return request;
    };
    request
        .header("X-Goog-Visitor-Id", visitor)
        .header("Cookie", format!("VISITOR_INFO1_LIVE={visitor}"))
}

async fn fetch_visitor(client: &Client) -> Option<String> {
    let body = json!({
        "context": context("WEB_REMIX"),
        "browseId": "FEmusic_home",
    });
    let response = client
        .post("https://music.youtube.com/youtubei/v1/browse?prettyPrint=false")
        .header("User-Agent", USER_AGENT)
        .header("Content-Type", "application/json")
        .header("Origin", "https://music.youtube.com")
        .json(&body)
        .send()
        .await
        .ok()?;
    if !response.status().is_success() {
        return None;
    }
    let value: Value = response.json().await.ok()?;
    remember_visitor(&value);
    cached_visitor()
}

async fn ensure_visitor(client: &Client) -> Option<String> {
    if let Some(visitor) = cached_visitor() {
        return Some(visitor);
    }
    fetch_visitor(client).await
}

async fn post(client: &Client, url: &str, body: Value) -> Result<Value, String> {
    let mut refreshed = false;
    loop {
        let visitor = ensure_visitor(client).await;
        let request_body = with_visitor(body.clone(), visitor.as_deref());
        let request = visitor_request(
            client
                .post(url)
                .header("User-Agent", USER_AGENT)
                .header("Content-Type", "application/json")
                .header("Origin", "https://music.youtube.com"),
            visitor.as_deref(),
        )
        .json(&request_body);
        let response = request
            .send()
            .await
            .map_err(|e| format!("Network request failed: {e}"))?;
        let status = response.status();
        if status == reqwest::StatusCode::FORBIDDEN && !refreshed {
            reset_visitor();
            refreshed = true;
            continue;
        }
        let text = response.text().await.map_err(|e| e.to_string())?;
        if !status.is_success() {
            return Err(format!("YouTube Music returned HTTP {status}."));
        }
        let value: Value = serde_json::from_str(&text)
            .map_err(|_| "YouTube Music returned an unexpected response.".to_string())?;
        remember_visitor(&value);
        return Ok(value);
    }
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

fn normalize_thumbnail_url(url: &str) -> String {
    let trimmed = url.trim();
    let is_ytimg = trimmed.contains("://i.ytimg.com/")
        || trimmed.contains("://img.youtube.com/")
        || trimmed.contains("://s.ytimg.com/");
    if !is_ytimg {
        return trimmed.to_string();
    }
    let Some((base, query)) = trimmed.split_once('?') else {
        return trimmed.to_string();
    };
    let kept: Vec<&str> = query
        .split('&')
        .filter(|part| {
            let key = part.split('=').next().unwrap_or("");
            !part.is_empty() && key != "sqp" && key != "rs"
        })
        .collect();
    if kept.is_empty() {
        base.to_string()
    } else {
        format!("{base}?{}", kept.join("&"))
    }
}

fn thumbnail_url(container: &Value) -> Option<String> {
    let thumbs = container
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails")
        .or_else(|| {
            container.pointer("/thumbnailRenderer/musicThumbnailRenderer/thumbnail/thumbnails")
        })
        .or_else(|| container.pointer("/thumbnail/thumbnails"))
        .or_else(|| find_first_by_key(container, "thumbnails"))
        .and_then(|v| v.as_array())?;
    thumbs
        .iter()
        .filter_map(|t| t.get("url").and_then(|u| u.as_str()))
        .map(str::trim)
        .filter(|url| !url.is_empty())
        .map(normalize_thumbnail_url)
        .next_back()
}

fn parse_duration_ms(text: &str) -> Option<i64> {
    let parts: Vec<&str> = text.trim().split(':').collect();
    if parts.len() < 2 || parts.len() > 3 {
        return None;
    }
    let mut seconds: i64 = 0;
    for part in parts {
        let value: i64 = part.trim().parse().ok()?;
        seconds = seconds * 60 + value;
    }
    Some(seconds * 1000)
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
        let video_type = endpoint
            .pointer(
                "/watchEndpoint/watchEndpointMusicSupportedConfigs/watchEndpointMusicConfig/musicVideoType",
            )
            .and_then(|v| v.as_str());
        let kind = match video_type {
            Some(value) if value != "MUSIC_VIDEO_TYPE_ATV" => "video",
            _ => "song",
        };
        return (
            kind.into(),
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

fn is_metadata_label(text: &str) -> bool {
    matches!(
        text.trim().to_ascii_lowercase().as_str(),
        "song"
            | "video"
            | "album"
            | "single"
            | "ep"
            | "playlist"
            | "artist"
            | "profile"
            | "podcast"
            | "episode"
            | "mix"
            | "live"
            | "audiobook"
            | "podcast episode"
            | "explicit"
    )
}

fn is_metric_text(text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    let suffixes = [
        " plays",
        " play",
        " views",
        " view",
        " subscribers",
        " subscriber",
        " monthly audience",
        " listeners",
        " songs",
        " song",
        " likes",
        " episodes",
        " episode",
        " followers",
    ];
    suffixes.iter().any(|suffix| lower.ends_with(suffix))
}

fn split_metadata_segments(text: &str) -> Vec<String> {
    text.split(['•', '·', '|'])
        .map(|part| part.trim().to_string())
        .filter(|part| !part.is_empty())
        .collect()
}

fn parse_item(renderer: &Value) -> Option<CatalogItem> {
    let title_container = renderer
        .pointer("/flexColumns/0/musicResponsiveListItemFlexColumnRenderer/text")
        .or_else(|| renderer.get("title"))
        .or_else(|| {
            renderer.pointer("/flexColumns/0/musicResponsiveListItemFlexColumnRenderer/text")
        })?;
    let title = runs_text(title_container)?;

    let mut raw_segments: Vec<String> = Vec::new();
    if let Some(flex) = renderer.get("flexColumns").and_then(|f| f.as_array()) {
        for column in flex.iter().skip(1) {
            if let Some(text) = column
                .pointer("/musicResponsiveListItemFlexColumnRenderer/text")
                .and_then(runs_text)
            {
                raw_segments.extend(split_metadata_segments(&text));
            }
        }
    }
    if raw_segments.is_empty() {
        if let Some(sub) = renderer.get("subtitle").and_then(runs_text) {
            raw_segments.extend(split_metadata_segments(&sub));
        }
    }
    let (kind, id, _) = endpoint_kind_and_id(renderer, Some(title_container));
    let id = id.filter(|s| !s.is_empty())?;

    let mut duration_ms = renderer
        .pointer("/fixedColumns/0/musicResponsiveListItemFixedColumnRenderer/text")
        .and_then(runs_text)
        .and_then(|t| parse_duration_ms(&t));
    let mut metadata: Vec<String> = Vec::new();
    for segment in raw_segments {
        if is_metadata_label(&segment) || is_metric_text(&segment) {
            continue;
        }
        if segment.contains(':') {
            if let Some(ms) = parse_duration_ms(&segment) {
                if duration_ms.is_none() {
                    duration_ms = Some(ms);
                }
                continue;
            }
        }
        metadata.push(segment);
    }
    let subtitle = metadata.join(" · ");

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

fn sort_search_items(items: &mut [CatalogItem]) {
    items.sort_by_key(|item| match item.kind.as_str() {
        "song" => 0,
        "video" => 1,
        _ => 2,
    });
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
    sort_search_items(&mut items);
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
        "musicImmersiveHeaderRenderer",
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
    let mut parts = item
        .subtitle
        .split(" · ")
        .map(str::trim)
        .filter(|part| !part.is_empty() && !part.chars().all(|c| c.is_ascii_digit()));
    let artist = parts.next().unwrap_or("Unknown artist").to_string();
    let album_name = album
        .map(|s| s.to_string())
        .or_else(|| parts.next().map(|s| s.to_string()));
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
        .filter(|item| item.kind == "song" || item.kind == "video")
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

struct StreamClient {
    host: &'static str,
    version: &'static str,
    user_agent: &'static str,
    client_number: &'static str,
    context: Value,
}

fn stream_clients() -> Vec<StreamClient> {
    vec![
        StreamClient {
            host: "www.youtube.com",
            version: "0.147.945",
            user_agent: "com.google.ios.youtubeproducer/0.147.945 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
            client_number: "92",
            context: json!({
                "clientName": "IOS_PRODUCER",
                "clientVersion": "0.147.945",
                "deviceMake": "Apple",
                "deviceModel": "iPhone16,2",
                "osName": "iPhone",
                "osVersion": "18.3.2.11D5134c",
                "hl": "en",
                "gl": "US"
            }),
        },
        StreamClient {
            host: "music.youtube.com",
            version: "0.147.945",
            user_agent: "com.google.ios.youtubeproducer/0.147.945 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
            client_number: "92",
            context: json!({
                "clientName": "IOS_PRODUCER",
                "clientVersion": "0.147.945",
                "deviceMake": "Apple",
                "deviceModel": "iPhone16,2",
                "osName": "iPhone",
                "osVersion": "18.3.2.11D5134c",
                "hl": "en",
                "gl": "US"
            }),
        },
    ]
}

fn metadata_from_player(payload: &Value, video_id: &str) -> Option<Song> {
    let details = payload.get("videoDetails")?;
    let title = details
        .get("title")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|v| !v.is_empty())?;
    let duration_ms = details
        .get("lengthSeconds")
        .and_then(|v| {
            v.as_i64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
        })
        .unwrap_or(0)
        * 1000;
    let description = details
        .get("shortDescription")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let lines: Vec<&str> = description
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .collect();
    let mut artist: Option<String> = None;
    let mut album: Option<String> = None;
    let mut metadata_index: Option<usize> = None;
    for (index, line) in lines.iter().enumerate() {
        let parts: Vec<&str> = line
            .split(" · ")
            .map(str::trim)
            .filter(|part| !part.is_empty())
            .collect();
        if parts.len() >= 2 && parts[0].eq_ignore_ascii_case(title) {
            artist = Some(parts[1].to_string());
            metadata_index = Some(index);
            break;
        }
    }
    if let Some(index) = metadata_index {
        for line in lines.iter().skip(index + 1) {
            let lower = line.to_ascii_lowercase();
            if lower.starts_with("provided to")
                || lower.starts_with("auto-generated")
                || lower.starts_with("released on")
                || lower.starts_with("℗")
                || line.starts_with('℗')
                || lower.contains("http")
            {
                continue;
            }
            if line.contains(" · ") {
                continue;
            }
            album = Some(line.trim().to_string());
            break;
        }
    }
    let artist = artist
        .or_else(|| {
            details
                .get("author")
                .and_then(|v| v.as_str())
                .map(|author| {
                    author
                        .trim()
                        .strip_suffix(" - Topic")
                        .unwrap_or(author.trim())
                        .trim()
                        .to_string()
                })
                .filter(|value| !value.is_empty())
        })
        .unwrap_or_else(|| "Unknown artist".into());
    let artwork_url = details
        .pointer("/thumbnail/thumbnails")
        .and_then(|v| v.as_array())
        .and_then(|thumbs| {
            thumbs
                .iter()
                .filter_map(|thumb| thumb.get("url").and_then(|u| u.as_str()))
                .map(str::trim)
                .filter(|url| !url.is_empty())
                .next_back()
        })
        .map(str::to_string);
    Some(Song {
        id: video_id.to_string(),
        title: title.to_string(),
        artist,
        album,
        album_id: None,
        artwork_url,
        duration_ms,
        source: "remote".into(),
        stream_url: None,
        local_path: None,
        source_id: Some(video_id.to_string()),
    })
}

fn playability_message(status: &str, reason: Option<&str>) -> String {
    if status == "LOGIN_REQUIRED" {
        return "This track requires a signed-in account and cannot be played here.".into();
    }
    if let Some(reason) = reason.map(str::trim).filter(|r| !r.is_empty()) {
        let lowered = reason.to_ascii_lowercase();
        if lowered.contains("not a bot") || lowered.contains("sign in") {
            return "This track requires a signed-in account and cannot be played here.".into();
        }
        if lowered.contains("copyright") || lowered.contains("unavailable") {
            return "This track is not available right now.".into();
        }
        return reason.to_string();
    }
    "This track is not playable right now.".into()
}

fn bitrate_of(format: &Value) -> i64 {
    format
        .get("bitrate")
        .and_then(|v| {
            v.as_i64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
        })
        .or_else(|| format.get("averageBitrate").and_then(|v| v.as_i64()))
        .unwrap_or(0)
}

pub async fn resolve_stream(
    client: &Client,
    video_id: &str,
    quality: &str,
) -> Result<StreamInfo, String> {
    let visitor = ensure_visitor(client).await;
    let mut last_error: Option<String> = None;
    for spec in stream_clients() {
        let mut client_context = spec.context.clone();
        if let Some(visitor) = visitor.as_deref() {
            client_context["visitorData"] = json!(visitor);
        }
        let body = json!({
            "context": { "client": client_context },
            "videoId": video_id,
            "contentCheckOk": true,
            "racyCheckOk": true,
        });
        let url = format!("https://{}/youtubei/v1/player?prettyPrint=false", spec.host);
        let request = visitor_request(
            client
                .post(&url)
                .header("User-Agent", spec.user_agent)
                .header("Content-Type", "application/json")
                .header("Origin", "https://music.youtube.com")
                .header("Referer", "https://music.youtube.com/")
                .header("X-YouTube-Client-Name", spec.client_number)
                .header("X-YouTube-Client-Version", spec.version),
            visitor.as_deref(),
        )
        .json(&body);
        let response = match request.send().await {
            Ok(response) => response,
            Err(error) => {
                last_error = Some(format!("Network request failed: {error}"));
                continue;
            }
        };
        let status = response.status();
        let text = match response.text().await {
            Ok(text) => text,
            Err(error) => {
                last_error = Some(format!("YouTube Music response failed: {error}"));
                continue;
            }
        };
        if !status.is_success() {
            last_error = Some(format!("YouTube Music returned HTTP {status}."));
            continue;
        }
        let payload: Value = match serde_json::from_str(&text) {
            Ok(value) => value,
            Err(_) => {
                last_error = Some("YouTube Music returned an unexpected response.".into());
                continue;
            }
        };
        remember_visitor(&payload);
        let track = metadata_from_player(&payload, video_id);
        let playability = payload
            .pointer("/playabilityStatus/status")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if !playability.is_empty() && playability != "OK" {
            let reason = payload
                .pointer("/playabilityStatus/reason")
                .and_then(|v| v.as_str());
            last_error = Some(playability_message(playability, reason));
            continue;
        }
        let mut formats: Vec<&Value> = Vec::new();
        for key in ["adaptiveFormats", "formats"] {
            if let Some(list) = payload
                .pointer(&format!("/streamingData/{key}"))
                .and_then(|v| v.as_array())
            {
                for format in list {
                    let is_audio = format
                        .get("mimeType")
                        .and_then(|m| m.as_str())
                        .map(|m| m.starts_with("audio/"))
                        .unwrap_or(false);
                    if is_audio {
                        formats.push(format);
                    }
                }
            }
        }
        let mut audios: Vec<&Value> = formats
            .iter()
            .copied()
            .filter(|f| f.get("url").and_then(|u| u.as_str()).is_some())
            .collect();
        if audios.is_empty() {
            last_error = Some(
                if formats.is_empty() {
                    "No audio stream was returned for this track."
                } else {
                    "This track uses a protected stream signature and cannot be resolved in this build."
                }
                .into(),
            );
            continue;
        }
        audios.sort_by_key(|f| bitrate_of(f));
        let mp4_audios: Vec<&Value> = audios
            .iter()
            .copied()
            .filter(|f| {
                f.get("mimeType")
                    .and_then(|m| m.as_str())
                    .map(|m| m.starts_with("audio/mp4"))
                    .unwrap_or(false)
            })
            .collect();
        let pool = if mp4_audios.is_empty() {
            &audios
        } else {
            &mp4_audios
        };
        let chosen = match quality {
            "low" => pool.first().copied(),
            "normal" => pool.get(pool.len() / 2).copied(),
            _ => pool.last().copied(),
        }
        .or_else(|| pool.last().copied());
        let Some(chosen) = chosen else {
            last_error = Some("No audio stream was returned for this track.".into());
            continue;
        };
        let Some(stream_url) = chosen.get("url").and_then(|u| u.as_str()) else {
            last_error = Some(
                "This track uses a protected stream signature and cannot be resolved in this build."
                    .into(),
            );
            continue;
        };
        let expires_in = payload
            .pointer("/streamingData/expiresInSeconds")
            .and_then(|v| {
                v.as_i64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
            })
            .or_else(|| {
                chosen
                    .get("expiresInSeconds")
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<i64>().ok())
            });
        let expires_at = expires_in.map(|seconds| crate::database::db::now_ms() + seconds * 1000);
        return Ok(StreamInfo {
            url: Some(stream_url.to_string()),
            local_path: None,
            mime_type: chosen
                .get("mimeType")
                .and_then(|m| m.as_str())
                .map(|s| s.to_string()),
            expires_at,
            track,
        });
    }
    Err(last_error.unwrap_or_else(|| "This track is not playable right now.".into()))
}

fn find_lyrics_browse_id(response: &Value) -> Option<String> {
    let mut endpoints = Vec::new();
    walk(response, "browseEndpoint", &mut endpoints);
    for endpoint in endpoints {
        let page_type = endpoint
            .pointer(
                "/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType",
            )
            .and_then(|v| v.as_str());
        if page_type == Some("MUSIC_PAGE_TYPE_TRACK_LYRICS") {
            if let Some(id) = endpoint.get("browseId").and_then(|v| v.as_str()) {
                return Some(id.to_string());
            }
        }
    }
    None
}

fn extract_lyrics_text(response: &Value) -> Option<String> {
    let mut shelves = Vec::new();
    walk(response, "musicDescriptionShelfRenderer", &mut shelves);
    for shelf in shelves {
        let Some(description) = shelf.get("description") else {
            continue;
        };
        let Some(text) = runs_text(description) else {
            continue;
        };
        let trimmed = text.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    None
}

pub async fn lyrics(client: &Client, video_id: &str) -> Result<Option<String>, String> {
    let next = post(
        client,
        "https://music.youtube.com/youtubei/v1/next?prettyPrint=false",
        json!({
            "context": context("WEB_REMIX"),
            "videoId": video_id,
        }),
    )
    .await?;
    let Some(browse_id) = find_lyrics_browse_id(&next) else {
        return Ok(None);
    };
    let browse = post(
        client,
        "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false",
        json!({
            "context": context("WEB_REMIX"),
            "browseId": browse_id,
        }),
    )
    .await?;
    Ok(extract_lyrics_text(&browse))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn finds_lyrics_tab_browse_id() {
        let response = json!({
            "contents": {
                "singleColumnBrowseResultsRenderer": {
                    "tabs": [
                        {
                            "tabRenderer": {
                                "title": "Up next",
                                "endpoint": { "browseEndpoint": { "browseId": "other" } }
                            }
                        },
                        {
                            "tabRenderer": {
                                "title": "Lyrics",
                                "endpoint": {
                                    "browseEndpoint": {
                                        "browseId": "MPLYt_RC6OFalkxhO-2",
                                        "browseEndpointContextSupportedConfigs": {
                                            "browseEndpointContextMusicConfig": {
                                                "pageType": "MUSIC_PAGE_TYPE_TRACK_LYRICS"
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    ]
                }
            }
        });
        assert_eq!(
            find_lyrics_browse_id(&response).as_deref(),
            Some("MPLYt_RC6OFalkxhO-2")
        );
    }

    #[test]
    fn extracts_lyrics_shelf_text() {
        let response = json!({
            "contents": {
                "singleColumnBrowseResultsRenderer": {
                    "tabs": [{
                        "tabRenderer": {
                            "content": {
                                "sectionListRenderer": {
                                    "contents": [{
                                        "musicDescriptionShelfRenderer": {
                                            "description": {
                                                "runs": [
                                                    { "text": "  Line one\nLine two  " }
                                                ]
                                            }
                                        }
                                    }]
                                }
                            }
                        }
                    }]
                }
            }
        });
        assert_eq!(
            extract_lyrics_text(&response).as_deref(),
            Some("Line one\nLine two")
        );
    }

    #[test]
    fn returns_none_without_lyrics() {
        let response = json!({ "contents": {} });
        assert_eq!(find_lyrics_browse_id(&response), None);
        assert_eq!(extract_lyrics_text(&response), None);
    }

    fn search_renderer(id: &str, title: &str, video_type: &str) -> Value {
        json!({
            "musicResponsiveListItemRenderer": {
                "flexColumns": [{
                    "musicResponsiveListItemFlexColumnRenderer": {
                        "text": {
                            "runs": [{
                                "text": title,
                                "navigationEndpoint": {
                                    "watchEndpoint": {
                                        "videoId": id,
                                        "watchEndpointMusicSupportedConfigs": {
                                            "watchEndpointMusicConfig": {
                                                "musicVideoType": video_type
                                            }
                                        }
                                    }
                                }
                            }]
                        }
                    }
                }],
                "thumbnail": {
                    "thumbnails": [{
                        "url": format!(
                            "https://i.ytimg.com/vi/{id}/hqdefault.jpg?sqp=token"
                        )
                    }]
                }
            }
        })
    }

    #[test]
    fn classifies_videos_separately_and_sorts_songs_first() {
        let response = json!({
            "contents": [
                search_renderer("video-a", "Video A", "MUSIC_VIDEO_TYPE_UGC"),
                search_renderer("song-b", "Song B", "MUSIC_VIDEO_TYPE_ATV"),
                search_renderer("video-c", "Video C", "MUSIC_VIDEO_TYPE_OMV"),
                search_renderer("song-d", "Song D", "MUSIC_VIDEO_TYPE_ATV")
            ]
        });
        let mut items = parse_items(&response);
        assert_eq!(
            items
                .iter()
                .map(|item| item.kind.as_str())
                .collect::<Vec<_>>(),
            vec!["video", "song", "video", "song"]
        );
        assert_eq!(
            items[0].artwork_url.as_deref(),
            Some("https://i.ytimg.com/vi/video-a/hqdefault.jpg")
        );

        sort_search_items(&mut items);
        assert_eq!(
            items
                .iter()
                .map(|item| item.title.as_str())
                .collect::<Vec<_>>(),
            vec!["Song B", "Song D", "Video A", "Video C"]
        );
        assert_eq!(
            items
                .iter()
                .map(|item| item.kind.as_str())
                .collect::<Vec<_>>(),
            vec!["song", "song", "video", "video"]
        );
    }

    #[test]
    fn strips_expiring_thumbnail_signature_parameters() {
        assert_eq!(
            normalize_thumbnail_url("https://i.ytimg.com/vi/abc/hqdefault.jpg?sqp=token&rs=secret"),
            "https://i.ytimg.com/vi/abc/hqdefault.jpg"
        );
        assert_eq!(
            normalize_thumbnail_url("https://i.ytimg.com/vi/abc/hqdefault.jpg?v=123&sqp=token"),
            "https://i.ytimg.com/vi/abc/hqdefault.jpg?v=123"
        );
        assert_eq!(
            normalize_thumbnail_url("https://example.com/cover.jpg?sqp=token"),
            "https://example.com/cover.jpg?sqp=token"
        );
    }
}
