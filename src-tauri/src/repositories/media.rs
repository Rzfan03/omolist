use base64::Engine;
use std::fs;
use std::path::{Path, PathBuf};

const MAX_BYTES: usize = 25 * 1024 * 1024;

fn extension_for(mime: &str) -> Option<&'static str> {
    match mime {
        "image/jpeg" | "image/jpg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        "image/gif" => Some("gif"),
        _ => None,
    }
}

pub fn mime_for(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "flac" => "audio/flac",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        _ => "application/octet-stream",
    }
}

pub fn decode_data_url(data_url: &str) -> Result<(String, Vec<u8>), String> {
    let (header, payload) = data_url
        .split_once(',')
        .ok_or_else(|| "Image data is not a valid data URL.".to_string())?;
    if !header.starts_with("data:") || !header.ends_with(";base64") {
        return Err("Image data must be base64 encoded.".into());
    }
    let mime = header
        .trim_start_matches("data:")
        .trim_end_matches(";base64")
        .to_string();
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|_| "Image data could not be decoded.".to_string())?;
    if bytes.is_empty() {
        return Err("The selected file is empty.".into());
    }
    if bytes.len() > MAX_BYTES {
        return Err("Images must be 25 MB or smaller.".into());
    }
    Ok((mime, bytes))
}

pub fn save_image(data_dir: &Path, kind: &str, data_url: &str) -> Result<String, String> {
    let (mime, bytes) = decode_data_url(data_url)?;
    let ext = extension_for(&mime).ok_or_else(|| "Unsupported image format.".to_string())?;
    let allowed = match kind {
        "avatar" => matches!(ext, "jpg" | "png" | "webp"),
        "banner" => matches!(ext, "jpg" | "png" | "webp" | "gif"),
        "playlist" => matches!(ext, "jpg" | "png" | "webp"),
        _ => false,
    };
    if !allowed {
        return Err(match kind {
            "avatar" => "Avatars support JPEG, PNG, or WebP.".into(),
            "playlist" => "Playlist covers support JPEG, PNG, or WebP.".into(),
            _ => "Banners support GIF, JPEG, PNG, or WebP.".into(),
        });
    }
    let media_dir = data_dir.join("media");
    fs::create_dir_all(&media_dir).map_err(|e| e.to_string())?;
    let filename = format!("{}-{}.{}", kind, crate::database::db::now_ms(), ext);
    let path = media_dir.join(filename);
    fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

pub fn save_audio(data_dir: &Path, file_name: &str, data: &[u8]) -> Result<String, String> {
    if data.is_empty() {
        return Err("The audio file is empty.".into());
    }
    if data.len() > 200 * 1024 * 1024 {
        return Err("Local audio files must be 200 MB or smaller.".into());
    }
    let safe_name: String = file_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let dir = data_dir.join("music");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let stamp = crate::database::db::now_ms();
    let path = dir.join(format!(
        "{}-{}",
        stamp,
        if safe_name.is_empty() {
            "track".into()
        } else {
            safe_name
        }
    ));
    fs::write(&path, data).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

pub fn read_data_url(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|_| "File not found.".to_string())?;
    let mime = mime_for(path);
    Ok(format!(
        "data:{};base64,{}",
        mime,
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

pub fn delete_file(path: &str) {
    if !path.is_empty() {
        let _ = fs::remove_file(path);
    }
}

pub fn resolve_song_path(data_dir: &Path, stored: &str) -> Option<String> {
    let stored_path = PathBuf::from(stored);
    let base = data_dir.join("music");
    if stored_path.is_file() && stored_path.starts_with(&base) {
        return Some(stored_path.to_string_lossy().to_string());
    }
    let candidate = base.join(stored);
    if candidate.is_file() {
        return Some(candidate.to_string_lossy().to_string());
    }
    None
}
