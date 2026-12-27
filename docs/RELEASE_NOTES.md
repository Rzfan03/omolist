# OMO v1.0.0

OMO is a local-first Android music player with a monochrome glassmorphism interface, username-only local profiles, customizable profile images, and YouTube Music catalog search, browsing, and audio playback.

## Highlights

- Monochrome glass design system with dark, light, and system themes, adjustable blur, reduced transparency, reduced motion, and dynamic artwork backdrop (with automatic opaque fallback on low-RAM or unsupported devices).
- Local profile with username validation, editable display name, bio, and separate username change, plus GIF/JPEG/PNG/WebP banner and JPEG/PNG/WebP avatar stored in app-private storage.
- Home feed, search with filters and history, album, artist, and remote playlist pages.
- Local library: liked songs, playlists with reordering and artwork, albums, artists, and listening history.
- Background playback with Media3 ExoPlayer and MediaSessionService: queue management, shuffle, repeat, seek, liked toggle, full player, and mini player.
- YouTube Music provider adapted from Metrolist (Innertube client) under GPL-3.0.

## Notes and limitations

- A username is a local profile name, not authentication. It does not protect or encrypt your data.
- YouTube Music streaming support follows what the public web client exposes. Streams may be unavailable, age-restricted, region-locked, or require a signed-in account; OMO shows errors instead of bypassing restrictions.
- OMO is not affiliated with YouTube or Google.

## Build and signing

Built and signed by the `Android Release` GitHub Actions workflow. Verify the download with the attached `.sha256` file and the certificate fingerprint printed in the workflow log.
