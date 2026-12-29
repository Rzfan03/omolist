use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub id: i64,
    pub username: String,
    pub display_name: Option<String>,
    pub bio: Option<String>,
    pub avatar_uri: Option<String>,
    pub banner_uri: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Song {
    pub id: String,
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub album: Option<String>,
    #[serde(default)]
    pub album_id: Option<String>,
    #[serde(default)]
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub duration_ms: i64,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub stream_url: Option<String>,
    #[serde(default)]
    pub local_path: Option<String>,
    #[serde(default)]
    pub source_id: Option<String>,
}

fn default_source() -> String {
    "remote".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Album {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub artist_id: Option<String>,
    #[serde(default)]
    pub artist_name: Option<String>,
    #[serde(default)]
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub year: Option<i32>,
    #[serde(default)]
    pub track_count: i64,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AlbumDetail {
    pub album: Album,
    pub songs: Vec<Song>,
    #[serde(default)]
    pub other_versions: Vec<Album>,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Artist {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArtistDetail {
    pub artist: Artist,
    #[serde(default)]
    pub description: Option<String>,
    pub top_songs: Vec<Song>,
    pub albums: Vec<Album>,
    pub singles: Vec<Album>,
    pub playlists: Vec<RemotePlaylist>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogItem {
    pub kind: String,
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub subtitle2: Option<String>,
    #[serde(default)]
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub duration_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResults {
    pub items: Vec<CatalogItem>,
    pub continuation: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemotePlaylist {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub author: String,
    #[serde(default)]
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub track_count: Option<i64>,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemotePlaylistDetail {
    pub playlist: RemotePlaylist,
    pub songs: Vec<Song>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub artwork_uri: Option<String>,
    pub is_favorite: bool,
    pub track_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistDetail {
    pub playlist: Playlist,
    pub songs: Vec<Song>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListeningHistoryEntry {
    pub id: i64,
    pub song: Song,
    pub played_at: i64,
    pub duration_played_ms: i64,
    pub track_duration_ms: i64,
    pub playback_completed: bool,
    pub source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHistoryEntry {
    pub id: i64,
    pub query: String,
    pub searched_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueSnapshot {
    #[serde(default)]
    pub items: Vec<Song>,
    #[serde(default)]
    pub current_index: i64,
    #[serde(default)]
    pub position_ms: i64,
    #[serde(default)]
    pub shuffle: bool,
    #[serde(default = "default_repeat")]
    pub repeat: String,
    #[serde(default)]
    pub updated_at: i64,
}

fn default_repeat() -> String {
    "off".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_true")]
    pub blur_enabled: bool,
    #[serde(default = "default_blur")]
    pub blur_radius: f64,
    #[serde(default)]
    pub reduced_transparency: bool,
    #[serde(default)]
    pub reduced_motion: bool,
    #[serde(default = "default_true")]
    pub dynamic_artwork_background: bool,
    #[serde(default = "default_audio_quality")]
    pub audio_quality: String,
    #[serde(default = "default_speed")]
    pub playback_speed: f64,
    #[serde(default = "default_true")]
    pub gapless_enabled: bool,
    #[serde(default)]
    pub crossfade_ms: i64,
    #[serde(default = "default_true")]
    pub queue_persistence_enabled: bool,
    #[serde(default = "default_true")]
    pub keep_listening_history: bool,
    #[serde(default = "default_lyrics_size")]
    pub lyrics_font_size: f64,
    #[serde(default = "default_lyrics_weight")]
    pub lyrics_font_weight: String,
    #[serde(default = "default_lyrics_spacing")]
    pub lyrics_line_spacing: f64,
    #[serde(default = "default_lyrics_opacity")]
    pub lyrics_inactive_opacity: f64,
    #[serde(default = "default_lyrics_intensity")]
    pub lyrics_animation_intensity: f64,
    #[serde(default = "default_lyrics_position")]
    pub lyrics_active_position: f64,
    #[serde(default = "default_wrapped_theme")]
    pub wrapped_theme: String,
    #[serde(default)]
    pub preferred_genres: Vec<String>,
    #[serde(default = "default_home_order")]
    pub home_order: Vec<String>,
    #[serde(default)]
    pub home_hidden: Vec<String>,
    #[serde(default)]
    pub equalizer_enabled: bool,
    #[serde(default = "default_eq_gains")]
    pub equalizer_gains: Vec<f64>,
    #[serde(default = "default_eq_preset")]
    pub equalizer_preset: String,
    #[serde(default)]
    pub bass_boost: f64,
}

fn default_theme() -> String {
    "dark".into()
}
fn default_true() -> bool {
    true
}
fn default_blur() -> f64 {
    24.0
}
fn default_audio_quality() -> String {
    "high".into()
}
fn default_speed() -> f64 {
    1.0
}
fn default_lyrics_size() -> f64 {
    22.0
}
fn default_lyrics_weight() -> String {
    "bold".into()
}
fn default_lyrics_spacing() -> f64 {
    1.35
}
fn default_lyrics_opacity() -> f64 {
    0.42
}
fn default_lyrics_intensity() -> f64 {
    0.6
}
fn default_lyrics_position() -> f64 {
    0.42
}
fn default_wrapped_theme() -> String {
    "ink".into()
}
fn default_eq_gains() -> Vec<f64> {
    vec![0.0, 0.0, 0.0, 0.0, 0.0]
}
fn default_eq_preset() -> String {
    "flat".into()
}

fn default_home_order() -> Vec<String> {
    vec![
        "recent".into(),
        "continue".into(),
        "quick".into(),
        "songs".into(),
        "albums".into(),
        "artists".into(),
        "added".into(),
    ]
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            blur_enabled: true,
            blur_radius: default_blur(),
            reduced_transparency: false,
            reduced_motion: false,
            dynamic_artwork_background: true,
            audio_quality: default_audio_quality(),
            playback_speed: default_speed(),
            gapless_enabled: true,
            crossfade_ms: 0,
            queue_persistence_enabled: true,
            keep_listening_history: true,
            lyrics_font_size: default_lyrics_size(),
            lyrics_font_weight: default_lyrics_weight(),
            lyrics_line_spacing: default_lyrics_spacing(),
            lyrics_inactive_opacity: default_lyrics_opacity(),
            lyrics_animation_intensity: default_lyrics_intensity(),
            lyrics_active_position: default_lyrics_position(),
            wrapped_theme: default_wrapped_theme(),
            preferred_genres: vec![],
            home_order: default_home_order(),
            home_hidden: vec![],
            equalizer_enabled: false,
            equalizer_gains: default_eq_gains(),
            equalizer_preset: default_eq_preset(),
            bass_boost: 0.0,
        }
    }
}

impl AppSettings {
    pub fn sanitized(mut self) -> Self {
        self.blur_radius = self.blur_radius.clamp(0.0, 48.0);
        self.playback_speed = self.playback_speed.clamp(0.5, 2.0);
        self.crossfade_ms = self.crossfade_ms.clamp(0, 12_000);
        self.lyrics_font_size = self.lyrics_font_size.clamp(14.0, 40.0);
        self.lyrics_inactive_opacity = self.lyrics_inactive_opacity.clamp(0.1, 0.9);
        self.lyrics_animation_intensity = self.lyrics_animation_intensity.clamp(0.0, 1.5);
        self.lyrics_active_position = self.lyrics_active_position.clamp(0.2, 0.7);
        if self.audio_quality != "low" && self.audio_quality != "normal" {
            self.audio_quality = "high".into();
        }
        if self.theme != "light" && self.theme != "system" {
            self.theme = "dark".into();
        }
        if self.lyrics_font_weight != "normal" && self.lyrics_font_weight != "medium" {
            self.lyrics_font_weight = "bold".into();
        }
        if self.wrapped_theme != "paper" {
            self.wrapped_theme = "ink".into();
        }
        let valid_home = [
            "recent", "continue", "quick", "songs", "albums", "artists", "added",
        ];
        self.home_order
            .retain(|key| valid_home.contains(&key.as_str()));
        for key in valid_home {
            if !self.home_order.iter().any(|k| k == key) {
                self.home_order.push(key.to_string());
            }
        }
        self.home_hidden
            .retain(|key| valid_home.contains(&key.as_str()));
        let valid_genres = ["rock", "pop", "jazz", "classical", "electronic", "hip-hop"];
        let mut seen_genres = std::collections::HashSet::new();
        self.preferred_genres.retain(|genre| {
            valid_genres.contains(&genre.as_str()) && seen_genres.insert(genre.clone())
        });
        self.equalizer_gains.truncate(5);
        while self.equalizer_gains.len() < 5 {
            self.equalizer_gains.push(0.0);
        }
        for gain in &mut self.equalizer_gains {
            *gain = gain.clamp(-12.0, 12.0);
        }
        self.bass_boost = self.bass_boost.clamp(0.0, 12.0);
        if !["flat", "bass", "vocal", "treble", "custom"].contains(&self.equalizer_preset.as_str())
        {
            self.equalizer_preset = "flat".into();
        }
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HomeSection {
    pub title: String,
    pub kind: String,
    pub items: Vec<CatalogItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    pub schema_version: i64,
    pub exported_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricsData {
    pub song_id: String,
    pub content: String,
    pub language: Option<String>,
    pub is_synced: bool,
    pub source: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamInfo {
    pub url: Option<String>,
    pub local_path: Option<String>,
    pub mime_type: Option<String>,
    pub expires_at: Option<i64>,
    #[serde(default)]
    pub track: Option<Song>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedRange {
    pub start_ms: i64,
    pub end_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedTopItem {
    pub id: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub artwork_url: Option<String>,
    pub play_count: i64,
    pub listening_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedDayActivity {
    pub day_of_week: String,
    pub label: String,
    pub play_count: i64,
    pub listening_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedHourActivity {
    pub hour: i32,
    pub play_count: i64,
    pub listening_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedActiveDay {
    pub iso_date: String,
    pub label: String,
    pub play_count: i64,
    pub listening_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedPeriodSummary {
    pub label: String,
    pub play_count: i64,
    pub listening_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedComparison {
    pub current_listens: i64,
    pub previous_listens: i64,
    pub current_listening_ms: i64,
    pub previous_listening_ms: i64,
    pub listen_delta_percent: Option<i64>,
    pub listening_delta_percent: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedPersonality {
    pub title: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedStats {
    pub range: WrappedRange,
    pub total_listens: i64,
    pub total_listening_ms: i64,
    pub unique_songs: i64,
    pub unique_artists: i64,
    pub unique_albums: i64,
    pub average_listening_ms: i64,
    pub top_songs: Vec<WrappedTopItem>,
    pub top_artists: Vec<WrappedTopItem>,
    pub top_albums: Vec<WrappedTopItem>,
    pub weekday_activity: Vec<WrappedDayActivity>,
    pub hour_activity: Vec<WrappedHourActivity>,
    pub most_active_day: Option<WrappedActiveDay>,
    pub most_active_hour: Option<WrappedHourActivity>,
    pub week_recaps: Vec<WrappedPeriodSummary>,
    pub month_recaps: Vec<WrappedPeriodSummary>,
    pub comparison: WrappedComparison,
    pub personality: Option<WrappedPersonality>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageSummary {
    pub database_bytes: i64,
    pub cache_bytes: i64,
    pub media_bytes: i64,
    pub music_bytes: i64,
    pub total_bytes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportSummary {
    pub profile_restored: bool,
    pub playlists_restored: i64,
    pub favorites_restored: i64,
    pub history_restored: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibrarySnapshot {
    pub liked: Vec<Song>,
    pub playlists: Vec<Playlist>,
    pub albums: Vec<Album>,
    pub artists: Vec<Artist>,
    pub history: Vec<ListeningHistoryEntry>,
    pub local_songs: Vec<Song>,
}
