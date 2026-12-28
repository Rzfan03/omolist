use crate::domain::models::{QueueSnapshot, RepeatMode};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackCapabilities {
    pub engine: String,
    pub background_audio: bool,
    pub media_session: bool,
    pub lock_screen_controls: bool,
    pub equalizer: bool,
    pub sleep_timer: bool,
    pub speed_control: bool,
    pub gapless: bool,
    pub crossfade: bool,
    pub native_output_info: bool,
    pub notes: Vec<String>,
}

#[tauri::command]
pub fn playback_capabilities() -> PlaybackCapabilities {
    PlaybackCapabilities {
        engine: "WebView audio element".into(),
        background_audio: false,
        media_session: false,
        lock_screen_controls: false,
        equalizer: true,
        sleep_timer: true,
        speed_control: true,
        gapless: false,
        crossfade: false,
        native_output_info: false,
        notes: vec![
            "Playback uses the system WebView audio engine. Audio pauses when Android suspends the app in the background.".into(),
            "Equalizer effects require Web Audio routing and only apply on outputs and sources that allow it.".into(),
            "Gapless is limited to removing padding at track changes; true gapless decoding depends on the WebView engine.".into(),
        ],
    }
}

pub struct QueueModel;

impl QueueModel {
    /// Reorder an item while tracking the currently playing item so playback never jumps
    /// to a different track when the current item or items around it move.
    pub fn move_item<T>(items: &mut Vec<T>, current_index: usize, from: usize, to: usize) -> usize {
        if items.is_empty() || from >= items.len() || to >= items.len() || from == to {
            return current_index.min(items.len().saturating_sub(1));
        }
        let item = items.remove(from);
        items.insert(to, item);
        if from == current_index {
            to
        } else if from < current_index && to >= current_index {
            current_index - 1
        } else if from > current_index && to <= current_index {
            current_index + 1
        } else {
            current_index
        }
    }

    pub fn remove_item<T>(items: &mut Vec<T>, current_index: usize, index: usize) -> (usize, bool) {
        if index >= items.len() {
            return (current_index, false);
        }
        let was_current = index == current_index;
        items.remove(index);
        if items.is_empty() {
            return (0, was_current);
        }
        let next_index = if was_current {
            current_index.min(items.len() - 1)
        } else if index < current_index {
            current_index - 1
        } else {
            current_index
        };
        (next_index, was_current)
    }

    pub fn normalize(snapshot: QueueSnapshot) -> QueueSnapshot {
        let len = snapshot.items.len();
        let current_index = if len == 0 {
            0
        } else {
            snapshot.current_index.clamp(0, (len - 1) as i64)
        };
        let repeat = RepeatMode::parse(&snapshot.repeat);
        QueueSnapshot {
            current_index,
            position_ms: snapshot.position_ms.max(0),
            repeat: repeat.as_str().to_string(),
            ..snapshot
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RepeatMode {
    Off,
    One,
    All,
}

impl RepeatMode {
    pub fn parse(value: &str) -> Self {
        match value {
            "one" => Self::One,
            "all" => Self::All,
            _ => Self::Off,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::One => "one",
            Self::All => "all",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moving_current_item_follows_it() {
        let mut items = vec!["a", "b", "c", "d"];
        let current = QueueModel::move_item(&mut items, 2, 2, 0);
        assert_eq!(current, 0);
        assert_eq!(items, vec!["c", "a", "b", "d"]);
    }

    #[test]
    fn moving_item_past_current_keeps_current_track() {
        let mut items = vec!["a", "b", "c", "d"];
        let current = QueueModel::move_item(&mut items, 2, 0, 3);
        assert_eq!(current, 1);
        assert_eq!(items[current], "c");
    }

    #[test]
    fn moving_item_before_current_shifts_current() {
        let mut items = vec!["a", "b", "c", "d"];
        let current = QueueModel::move_item(&mut items, 1, 3, 0);
        assert_eq!(current, 2);
        assert_eq!(items[current], "b");
    }

    #[test]
    fn removing_current_item_advances_to_next() {
        let mut items = vec!["a", "b", "c"];
        let (current, was_current) = QueueModel::remove_item(&mut items, 1, 1);
        assert!(was_current);
        assert_eq!(current, 1);
        assert_eq!(items[current], "c");
    }

    #[test]
    fn removing_last_remaining_item_resets_index() {
        let mut items = vec!["a"];
        let (current, was_current) = QueueModel::remove_item(&mut items, 0, 0);
        assert!(was_current);
        assert_eq!(current, 0);
        assert!(items.is_empty());
    }
}
