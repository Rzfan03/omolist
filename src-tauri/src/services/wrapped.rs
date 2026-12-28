use crate::domain::models::*;
use chrono::{Datelike, Duration, Local, NaiveDate, TimeZone, Timelike};
use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap};

const TOP_LIMIT: usize = 10;
const MIN_PERSONALITY_PLAYS: i64 = 5;

type AlbumAggregate = (
    String,
    HashMap<String, i64>,
    Option<String>,
    i64,
    i64,
    i64,
);

fn start_of_day(date: NaiveDate) -> i64 {
    let naive = date.and_hms_opt(0, 0, 0).unwrap_or_default();
    Local
        .from_local_datetime(&naive)
        .single()
        .map(|dt| dt.timestamp_millis())
        .unwrap_or_else(|| naive.and_utc().timestamp_millis())
}

pub fn range_for(
    kind: &str,
    start_ms: Option<i64>,
    end_ms: Option<i64>,
    now_ms: i64,
) -> WrappedRange {
    let now_date = Local
        .timestamp_millis_opt(now_ms)
        .single()
        .map(|dt| dt.date_naive())
        .unwrap_or_else(|| Local::now().date_naive());
    let start_date = match kind {
        "weekly" => now_date - Duration::days(now_date.weekday().num_days_from_monday() as i64),
        "monthly" => {
            NaiveDate::from_ymd_opt(now_date.year(), now_date.month(), 1).unwrap_or(now_date)
        }
        "yearly" => NaiveDate::from_ymd_opt(now_date.year(), 1, 1).unwrap_or(now_date),
        "custom" => start_ms
            .and_then(|ms| {
                Local
                    .timestamp_millis_opt(ms)
                    .single()
                    .map(|dt| dt.date_naive())
            })
            .unwrap_or_else(|| now_date - Duration::days(30)),
        _ => now_date - Duration::days(30),
    };
    let end_date = match kind {
        "custom" => end_ms
            .and_then(|ms| {
                Local
                    .timestamp_millis_opt(ms)
                    .single()
                    .map(|dt| dt.date_naive())
            })
            .map(|d| if d < start_date { start_date } else { d })
            .unwrap_or(now_date),
        _ => now_date,
    };
    WrappedRange {
        start_ms: start_of_day(start_date),
        end_ms: start_of_day(end_date + Duration::days(1)),
    }
}

fn format_range(range: &WrappedRange) -> String {
    let start = Local
        .timestamp_millis_opt(range.start_ms)
        .single()
        .map(|d| d.date_naive());
    let end = Local
        .timestamp_millis_opt((range.end_ms - 1).max(range.start_ms))
        .single()
        .map(|d| d.date_naive());
    match (start, end) {
        (Some(s), Some(e)) if s == e => s.format("%b %d, %Y").to_string(),
        (Some(s), Some(e)) => format!("{} - {}", s.format("%b %d, %Y"), e.format("%b %d, %Y")),
        _ => String::new(),
    }
}

fn percent_delta(current: i64, previous: i64) -> Option<i64> {
    if previous <= 0 {
        return None;
    }
    Some((((current - previous) as f64 / previous as f64) * 100.0).round() as i64)
}

fn trim_label(text: &str) -> String {
    text.trim().to_string()
}

pub fn compute(
    history: Vec<ListeningHistoryEntry>,
    playlist_count: i64,
    range: WrappedRange,
) -> WrappedStats {
    let all_history = history;
    let history: Vec<ListeningHistoryEntry> = all_history
        .iter()
        .filter(|entry| entry.played_at >= range.start_ms && entry.played_at < range.end_ms)
        .cloned()
        .collect();
    let total_listens = history.len() as i64;
    let total_listening_ms: i64 = history.iter().map(|e| e.duration_played_ms.max(0)).sum();
    let unique_songs = history
        .iter()
        .map(|e| e.song.id.clone())
        .collect::<std::collections::HashSet<_>>()
        .len() as i64;
    let unique_artists = history
        .iter()
        .map(|e| trim_label(&e.song.artist))
        .filter(|a| !a.is_empty())
        .collect::<std::collections::HashSet<_>>()
        .len() as i64;
    let unique_albums = history
        .iter()
        .filter_map(|e| e.song.album.as_ref().map(|a| trim_label(a)))
        .filter(|a| !a.is_empty())
        .collect::<std::collections::HashSet<_>>()
        .len() as i64;
    let average_listening_ms = if total_listens > 0 {
        total_listening_ms / total_listens
    } else {
        0
    };

    #[derive(Default)]
    struct SongAgg {
        title: String,
        artist: String,
        artwork: Option<String>,
        count: i64,
        listening_ms: i64,
        latest_played_at: i64,
    }
    let mut song_map: HashMap<String, SongAgg> = HashMap::new();
    for entry in &history {
        let agg = song_map
            .entry(entry.song.id.clone())
            .or_insert_with(|| SongAgg {
                title: entry.song.title.clone(),
                artist: entry.song.artist.clone(),
                artwork: entry.song.artwork_url.clone(),
                ..Default::default()
            });
        agg.count += 1;
        agg.listening_ms += entry.duration_played_ms.max(0);
        if entry.played_at >= agg.latest_played_at {
            agg.latest_played_at = entry.played_at;
            agg.title = entry.song.title.clone();
            agg.artist = entry.song.artist.clone();
            agg.artwork = entry.song.artwork_url.clone();
        }
    }
    let mut top_songs: Vec<(WrappedTopItem, i64)> = song_map
        .into_iter()
        .map(|(id, agg)| {
            (
                WrappedTopItem {
                    id,
                    title: agg.title,
                    subtitle: Some(agg.artist),
                    artwork_url: agg.artwork,
                    play_count: agg.count,
                    listening_ms: agg.listening_ms,
                },
                agg.latest_played_at,
            )
        })
        .collect();
    top_songs.sort_by(|a, b| {
        b.0.play_count
            .cmp(&a.0.play_count)
            .then(b.0.listening_ms.cmp(&a.0.listening_ms))
            .then(b.1.cmp(&a.1))
            .then(a.0.title.cmp(&b.0.title))
    });
    let top_songs: Vec<WrappedTopItem> = top_songs
        .into_iter()
        .map(|(i, _)| i)
        .take(TOP_LIMIT)
        .collect();

    let mut artist_map: HashMap<String, (String, Option<String>, i64, i64, i64)> = HashMap::new();
    for entry in &history {
        let artist = trim_label(&entry.song.artist);
        let artist = if artist.is_empty() {
            "Unknown artist".to_string()
        } else {
            artist
        };
        let agg = artist_map.entry(artist.to_lowercase()).or_insert_with(|| {
            (
                artist.clone(),
                entry.song.artwork_url.clone(),
                0,
                0,
                entry.played_at,
            )
        });
        agg.2 += 1;
        agg.3 += entry.duration_played_ms.max(0);
        if entry.played_at >= agg.4 {
            agg.4 = entry.played_at;
            agg.0 = artist;
            if entry.song.artwork_url.is_some() {
                agg.1 = entry.song.artwork_url.clone();
            }
        }
    }
    let mut top_artists: Vec<WrappedTopItem> = artist_map
        .into_iter()
        .map(
            |(key, (name, artwork, count, listening_ms, _))| WrappedTopItem {
                id: format!("artist:{key}"),
                title: name,
                subtitle: None,
                artwork_url: artwork,
                play_count: count,
                listening_ms,
            },
        )
        .collect();
    top_artists.sort_by(|a, b| {
        b.play_count
            .cmp(&a.play_count)
            .then(b.listening_ms.cmp(&a.listening_ms))
            .then(a.title.cmp(&b.title))
    });
    top_artists.truncate(TOP_LIMIT);

    let mut album_map: HashMap<String, AlbumAggregate> = HashMap::new();
    for entry in &history {
        let Some(album) = entry
            .song
            .album
            .as_ref()
            .map(|a| trim_label(a))
            .filter(|a| !a.is_empty())
        else {
            continue;
        };
        let artwork = entry.song.artwork_url.clone();
        let artist = entry.song.artist.clone();
        let agg = album_map.entry(album.to_lowercase()).or_insert_with(|| {
            (
                album.clone(),
                HashMap::new(),
                artwork.clone(),
                0,
                0,
                entry.played_at,
            )
        });
        *agg.1.entry(artist).or_insert(0) += 1;
        agg.3 += 1;
        agg.4 += entry.duration_played_ms.max(0);
        if entry.played_at >= agg.5 {
            agg.5 = entry.played_at;
            if artwork.is_some() {
                agg.2 = artwork;
            }
        }
    }
    let mut top_albums: Vec<WrappedTopItem> = album_map
        .into_iter()
        .map(|(key, (album, artists, artwork, count, listening_ms, _))| {
            let main_artist = artists
                .into_iter()
                .max_by(|a, b| a.1.cmp(&b.1).then(b.0.cmp(&a.0)))
                .map(|(name, _)| name);
            WrappedTopItem {
                id: format!("album:{key}"),
                title: album,
                subtitle: main_artist,
                artwork_url: artwork,
                play_count: count,
                listening_ms,
            }
        })
        .collect();
    top_albums.sort_by(|a, b| {
        b.play_count
            .cmp(&a.play_count)
            .then(b.listening_ms.cmp(&a.listening_ms))
            .then(a.title.cmp(&b.title))
    });
    top_albums.truncate(TOP_LIMIT);

    let mut weekday_counts = [0i64; 7];
    let mut weekday_ms = [0i64; 7];
    let mut hour_counts = [0i64; 24];
    let mut hour_ms = [0i64; 24];
    let mut day_map: BTreeMap<NaiveDate, (i64, i64)> = BTreeMap::new();
    let mut week_map: HashMap<(i32, u32), (NaiveDate, i64, i64)> = HashMap::new();
    let mut month_map: HashMap<(i32, u32), (i64, i64)> = HashMap::new();
    let mut night_plays = 0i64;

    for entry in &history {
        let Some(dt) = Local.timestamp_millis_opt(entry.played_at).single() else {
            continue;
        };
        let date = dt.date_naive();
        let weekday = date.weekday().num_days_from_monday() as usize;
        let hour = dt.hour() as usize;
        weekday_counts[weekday] += 1;
        weekday_ms[weekday] += entry.duration_played_ms.max(0);
        hour_counts[hour] += 1;
        hour_ms[hour] += entry.duration_played_ms.max(0);
        let day = day_map.entry(date).or_insert((0, 0));
        day.0 += 1;
        day.1 += entry.duration_played_ms.max(0);
        let week_start = date - Duration::days(weekday as i64);
        let week_key = (date.iso_week().year(), date.iso_week().week());
        let week = week_map.entry(week_key).or_insert((week_start, 0, 0));
        week.1 += 1;
        week.2 += entry.duration_played_ms.max(0);
        let month_key = (date.year(), date.month());
        let month = month_map.entry(month_key).or_insert((0, 0));
        month.0 += 1;
        month.1 += entry.duration_played_ms.max(0);
        if !(5..22).contains(&hour) {
            night_plays += 1;
        }
    }

    let weekday_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    let weekday_activity: Vec<WrappedDayActivity> = (0..7)
        .map(|i| WrappedDayActivity {
            day_of_week: venue_day_name(i),
            label: weekday_names[i].to_string(),
            play_count: weekday_counts[i],
            listening_ms: weekday_ms[i],
        })
        .collect();
    let hour_activity: Vec<WrappedHourActivity> = (0..24)
        .map(|hour| WrappedHourActivity {
            hour: hour as i32,
            play_count: hour_counts[hour],
            listening_ms: hour_ms[hour],
        })
        .collect();
    let most_active_hour = hour_activity
        .iter()
        .filter(|h| h.play_count > 0)
        .max_by(|a, b| {
            a.play_count
                .cmp(&b.play_count)
                .then(a.listening_ms.cmp(&b.listening_ms))
                .then(b.hour.cmp(&a.hour))
        })
        .cloned();
    let most_active_day = day_map
        .into_iter()
        .max_by(|a, b| {
            a.1 .0
                .cmp(&b.1 .0)
                .then(a.1 .1.cmp(&b.1 .1))
                .then(b.0.cmp(&a.0))
        })
        .map(|(date, (count, ms))| WrappedActiveDay {
            iso_date: date.format("%Y-%m-%d").to_string(),
            label: date.format("%a, %b %d").to_string(),
            play_count: count,
            listening_ms: ms,
        });

    let mut week_recaps: Vec<(NaiveDate, WrappedPeriodSummary)> = week_map
        .into_values()
        .map(|(start, count, ms)| {
            let end = start + Duration::days(6);
            (
                start,
                WrappedPeriodSummary {
                    label: format!("{} - {}", start.format("%b %d"), end.format("%b %d")),
                    play_count: count,
                    listening_ms: ms,
                },
            )
        })
        .collect();
    week_recaps.sort_by_key(|a| Reverse(a.0));
    let week_recaps: Vec<WrappedPeriodSummary> = week_recaps.into_iter().map(|(_, i)| i).collect();

    let mut month_recaps: Vec<((i32, u32), WrappedPeriodSummary)> = month_map
        .into_iter()
        .map(|(key, (count, ms))| {
            let label = NaiveDate::from_ymd_opt(key.0, key.1, 1)
                .map(|d| d.format("%b %Y").to_string())
                .unwrap_or_default();
            (
                key,
                WrappedPeriodSummary {
                    label,
                    play_count: count,
                    listening_ms: ms,
                },
            )
        })
        .collect();
    month_recaps.sort_by_key(|a| Reverse(a.0));
    let month_recaps: Vec<WrappedPeriodSummary> =
        month_recaps.into_iter().map(|(_, i)| i).collect();

    let length = (range.end_ms - range.start_ms).max(0);
    let previous_start = range.start_ms - length;
    let previous: Vec<&ListeningHistoryEntry> = if length > 0 && previous_start >= 0 {
        all_history
            .iter()
            .filter(|entry| entry.played_at >= previous_start && entry.played_at < range.start_ms)
            .collect()
    } else {
        vec![]
    };
    let previous_listens = previous.len() as i64;
    let previous_listening_ms: i64 = previous.iter().map(|e| e.duration_played_ms.max(0)).sum();
    let comparison = WrappedComparison {
        current_listens: total_listens,
        previous_listens,
        current_listening_ms: total_listening_ms,
        previous_listening_ms,
        listen_delta_percent: percent_delta(total_listens, previous_listens),
        listening_delta_percent: percent_delta(total_listening_ms, previous_listening_ms),
    };

    let personality = build_personality(
        total_listens,
        night_plays,
        playlist_count,
        unique_artists,
        &top_songs,
        &top_artists,
    );

    WrappedStats {
        range: range.clone(),
        total_listens,
        total_listening_ms,
        unique_songs,
        unique_artists,
        unique_albums,
        average_listening_ms,
        top_songs,
        top_artists,
        top_albums,
        weekday_activity,
        hour_activity,
        most_active_day,
        most_active_hour,
        week_recaps,
        month_recaps,
        comparison,
        personality,
    }
}

fn venue_day_name(index: usize) -> String {
    [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY",
        "SUNDAY",
    ][index]
        .to_string()
}

fn build_personality(
    total_listens: i64,
    night_plays: i64,
    playlist_count: i64,
    unique_artists: i64,
    top_songs: &[WrappedTopItem],
    top_artists: &[WrappedTopItem],
) -> Option<WrappedPersonality> {
    if total_listens < MIN_PERSONALITY_PLAYS {
        return None;
    }
    let top_song_share = top_songs
        .first()
        .map(|s| s.play_count as f64 / total_listens as f64)
        .unwrap_or(0.0);
    let top_artist_share = top_artists
        .first()
        .map(|s| s.play_count as f64 / total_listens as f64)
        .unwrap_or(0.0);
    let night_share = night_plays as f64 / total_listens as f64;
    if night_share >= 0.5 {
        return Some(WrappedPersonality {
            title: "The Night Listener".into(),
            description:
                "Half or more of your plays happen late at night. OMO kept the lights low with you."
                    .into(),
        });
    }
    if top_song_share >= 0.4 {
        return Some(WrappedPersonality {
            title: "The Repeater".into(),
            description: "One track carried a big share of your plays. When a song clicks, you keep it on repeat.".into(),
        });
    }
    if playlist_count >= 5 {
        return Some(WrappedPersonality {
            title: "The Playlist Collector".into(),
            description: format!(
                "You keep {playlist_count} playlists on this device and moved through {} artists this period.",
                unique_artists.max(1)
            ),
        });
    }
    if unique_artists >= 5 && unique_artists as f64 / total_listens as f64 >= 0.5 {
        return Some(WrappedPersonality {
            title: "The Explorer".into(),
            description: format!(
                "You spread {total_listens} plays across {unique_artists} artists. New voices keep your queue fresh."
            ),
        });
    }
    if top_artist_share >= 0.35 {
        return Some(WrappedPersonality {
            title: "The Loyal Listener".into(),
            description: format!(
                "{} took a large share of your listening. You go deep on the artists you love.",
                top_artists
                    .first()
                    .map(|a| a.title.as_str())
                    .unwrap_or("One artist")
            ),
        });
    }
    if unique_artists >= 2 {
        return Some(WrappedPersonality {
            title: "The Explorer".into(),
            description: format!(
                "You moved between {unique_artists} artists this period. There is always another corner of your library to visit."
            ),
        });
    }
    Some(WrappedPersonality {
        title: "The Repeater".into(),
        description: format!(
            "You returned to {} again and again this period.",
            top_songs
                .first()
                .map(|s| s.title.as_str())
                .unwrap_or("a favorite track")
        ),
    })
}

pub fn format_range_label(range: &WrappedRange) -> String {
    format_range(range)
}
