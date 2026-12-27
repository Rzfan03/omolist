# YouTube Music provider

This module implements `com.omo.music.domain.repository.MusicProvider` and `StreamResolver` for OMO using an InnerTube client adapted from Metrolist v11.0.0.

## Provenance

- Source: `MetrolistGroup/Metrolist` tag `v11.0.0` (GPL-3.0), `innertube` module.
- Adaptations:
  - package renamed from `com.metrolist.innertube` to `com.omo.music.provider.youtube.innertube`
  - `pages/NewPipe.kt` removed (NewPipeExtractor was unavailable)
  - debug logging of request headers removed
  - `YouTubeClient.ANDROID_VR` added as an extra stream client
  - thin `YouTubeMusicProvider` wrapper mapping InnerTube models to OMO domain models
- The adapted files remain under GPL-3.0. See the root `LICENSE` and `THIRD_PARTY_LICENSES`.

## Behavior

- Catalog: home feed sections, search with filters (songs, albums, artists, playlists), search suggestions, albums, artists, and playlists, including continuation tokens for paginated results.
- Streams: `resolveStream(songId)` requests the player response through `WEB_REMIX`, `IOS`, `ANDROID_VR`, and `TVHTML5_SIMPLY_EMBEDDED_PLAYER` in order and returns the first usable audio format. The module picks the best matching audio format for the requested quality (low, high, max, auto) using bitrate and codec ordering.
- URLs from `signatureCipher` are resolved with the bundled player JS helper in `utils/Utils.kt`; direct `url` fields are used as-is.
- All network calls run on Ktor with the OkHttp engine. Results are wrapped in `Result`; user-facing errors are mapped in `core/common`.

## Limitations

- Only public, unauthenticated InnerTube endpoints are used. There is no account sign-in, library sync, or Premium access.
- No credentials or keys are embedded, and no DRM, paywall, age gate, or region block is bypassed.
- Stream availability depends on YouTube Music responses and can change without notice. Age-restricted, region-locked, account-only, live, and DRM content may fail with a readable error.
- NewPipeExtractor is not used.
- OMO is not affiliated with YouTube or Google.
