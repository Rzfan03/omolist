# OMO Release

- Tauri 2 + Rust + Next.js rewrite with a full glass interface and cover-driven ambient background.
- Local SQLite library for profile, playlists, likes, history, queue, lyrics cache, and settings.
- YouTube Music catalog search and stream resolution through public unauthenticated InnerTube endpoints.
- Synchronized and word-level lyrics with LRCLIB, customizable player and queue, OMO Wrapped, local music import, backup and restore, and audio effect controls where supported.

Known limitations:

- Background audio, MediaSession controls, and lock-screen notifications depend on native Android integration and are reported as unavailable when the device adapter is absent.
- DRM, paywalled, login-only, and some live streams cannot be played.
- Audio effects and crossfade apply only to local tracks in the WebView playback engine.
