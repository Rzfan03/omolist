use crate::repositories::{library, media};
use crate::AppState;
use std::borrow::Cow;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use tauri::http::{header, Method, Request, Response, StatusCode};
use tauri::{Manager, UriSchemeContext, Wry};

fn text_response(status: StatusCode, message: &str) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "text/plain; charset=utf-8")
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(Cow::Owned(message.as_bytes().to_vec()))
        .unwrap_or_else(|_| Response::new(Cow::Owned(Vec::new())))
}

fn parse_range(value: &str, total: u64) -> Result<(u64, u64), ()> {
    if total == 0 {
        return Err(());
    }
    let spec = value.trim().strip_prefix("bytes=").ok_or(())?;
    let first = spec.split(',').next().ok_or(())?.trim();
    let (start_text, end_text) = first.split_once('-').ok_or(())?;
    if start_text.is_empty() {
        let suffix: u64 = end_text.parse().map_err(|_| ())?;
        if suffix == 0 {
            return Err(());
        }
        let length = suffix.min(total);
        return Ok((total - length, total - 1));
    }
    let start: u64 = start_text.parse().map_err(|_| ())?;
    if start >= total {
        return Err(());
    }
    let end = if end_text.is_empty() {
        total - 1
    } else {
        let parsed: u64 = end_text.parse().map_err(|_| ())?;
        parsed.min(total - 1)
    };
    if end < start {
        return Err(());
    }
    Ok((start, end))
}

fn resolve_song(state: &AppState, song_id: &str) -> Result<PathBuf, Response<Cow<'static, [u8]>>> {
    let conn = state.db.lock().map_err(|_| {
        text_response(
            StatusCode::SERVICE_UNAVAILABLE,
            "The local database is busy.",
        )
    })?;
    let song = library::get_song(&conn, song_id)
        .map_err(|_| {
            text_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Could not read the local song.",
            )
        })?
        .ok_or_else(|| text_response(StatusCode::NOT_FOUND, "That local song was not found."))?;
    if song.source != "local" {
        return Err(text_response(
            StatusCode::FORBIDDEN,
            "That song is not a local file.",
        ));
    }
    let stored = song.local_path.unwrap_or_default();
    let resolved = media::resolve_song_path(&state.data_dir, &stored)
        .ok_or_else(|| text_response(StatusCode::NOT_FOUND, "This local file is missing."))?;
    let path = PathBuf::from(resolved);
    if !path.starts_with(state.data_dir.join("music")) {
        return Err(text_response(
            StatusCode::FORBIDDEN,
            "That file is outside local music storage.",
        ));
    }
    Ok(path)
}

pub fn handle(
    ctx: UriSchemeContext<'_, Wry>,
    request: Request<Vec<u8>>,
) -> Response<Cow<'static, [u8]>> {
    let raw_id = request.uri().path().trim_start_matches('/');
    let song_id = match urlencoding::decode(raw_id) {
        Ok(value) => value.into_owned(),
        Err(_) => return text_response(StatusCode::BAD_REQUEST, "Invalid song reference."),
    };
    if song_id.is_empty() {
        return text_response(StatusCode::BAD_REQUEST, "Missing song reference.");
    }
    let state = ctx.app_handle().state::<AppState>();
    let path = match resolve_song(&state, &song_id) {
        Ok(path) => path,
        Err(response) => return response,
    };
    let metadata = match std::fs::metadata(&path) {
        Ok(metadata) => metadata,
        Err(_) => return text_response(StatusCode::NOT_FOUND, "This local file is missing."),
    };
    let total = metadata.len();
    if total == 0 {
        return text_response(StatusCode::OK, "");
    }
    let range_header = request
        .headers()
        .get(header::RANGE)
        .and_then(|value| value.to_str().ok());
    let (start, end, status) = match range_header {
        Some(value) => match parse_range(value, total) {
            Ok((start, end)) => (start, end, StatusCode::PARTIAL_CONTENT),
            Err(()) => {
                let mut response = text_response(StatusCode::RANGE_NOT_SATISFIABLE, "");
                response.headers_mut().insert(
                    header::CONTENT_RANGE,
                    format!("bytes */{total}")
                        .parse()
                        .unwrap_or_else(|_| "bytes */0".parse().expect("valid header")),
                );
                return response;
            }
        },
        None => (0, total - 1, StatusCode::OK),
    };
    let length = end - start + 1;
    let mut data = Vec::new();
    if request.method() != Method::HEAD {
        let mut file = match File::open(&path) {
            Ok(file) => file,
            Err(_) => return text_response(StatusCode::NOT_FOUND, "This local file is missing."),
        };
        if file.seek(SeekFrom::Start(start)).is_err() {
            return text_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Could not read this file.",
            );
        }
        if file.take(length).read_to_end(&mut data).is_err() {
            return text_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Could not read this file.",
            );
        }
    }
    let mut builder = Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, media::mime_for(&path))
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CONTENT_LENGTH, length.to_string())
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::CACHE_CONTROL, "no-store");
    if status == StatusCode::PARTIAL_CONTENT {
        builder = builder.header(
            header::CONTENT_RANGE,
            format!("bytes {start}-{end}/{total}"),
        );
    }
    builder.body(Cow::Owned(data)).unwrap_or_else(|_| {
        text_response(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Could not build response.",
        )
    })
}
