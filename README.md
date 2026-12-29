<img src="https://github.com/Rzfan03/omolist/blob/main/apps/frontend/public/brand/omo-logo.png" height=100 width=200 />
OMO is a local-first Android music player with a full glassmorphism interface and cover-driven ambient color. It keeps your profile, playlists, liked songs, listening history, and preferences on the device, and uses YouTube Music for catalog search, browsing, and audio streams.

## Features

- Username-only local profile with validation, friendly errors, and a clear notice that it is not secure authentication.
- Customizable profile: animated GIF or static banner, avatar, display name, bio, separate username change, playlists, and liked songs.
- Home feed with greeting, recently played, recommended shelves, popular albums, and quick playlists.
- Search with category filters, suggestions, recent search history, debounced queries, pagination, and error states.
- Library tabs for liked songs, playlists, albums, artists, and history with search, sort, and persistence.
- Playlists with create, rename, delete, artwork, add and remove songs, and manual reordering.
- Background playback with Media3 ExoPlayer and MediaSessionService, queue management, shuffle, repeat, seek, and like toggle.
- Full player with blurred artwork backdrop, frosted controls, and queue sheet, plus a mini player across the main screens.
- Settings for theme (dark, light, system), blur, blur radius, reduced transparency, reduced motion, dynamic artwork background, and audio quality.
- Album, artist, and remote playlist detail pages.

## Requirements

- Android 8.0 (API 26) or newer. Backdrop blur needs Android 12 (API 31) or newer and is disabled on low-RAM devices.
- A network connection for YouTube Music catalog and streams. Local profile, playlists, likes, and history work offline.

## Builds and releases

All builds, tests, and lint run on GitHub Actions. No local Gradle build is required or expected.

| Workflow | Trigger | Result |
| --- | --- | --- |
| `Android CI` | push or pull request to `main`, manual | unit tests, lint, debug build, test and lint reports |
| `Android Debug APK` | push to `main`, manual | debug APK and SHA-256 checksum artifact |
| `Android Release` | `v*` tag, manual | signed release APK, signature verification, checksum, GitHub Release |

Release signing uses repository secrets:

- `ANDROID_KEYSTORE_BASE64`: base64 of the release JKS
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Artifacts are available on the workflow run page and, for releases, on the Releases page with `omo-release.apk.sha256`.

## Project layout

```
app/                         application shell, navigation, DI, resources
core/common                  constants, formatting, error messages
core/designsystem            theme tokens and glass components
core/database                Room entities, DAOs, database, migrations
core/network                 network monitor abstraction
core/playback                Media3 service, session, controller
domain/model                 shared models
domain/repository            repository and provider interfaces
domain/usecase               username validation and use cases
data/local                   DataStore preferences and image storage
data/remote                  cached music repository
data/repository              Room-backed profile and library repositories
music-provider/youtube-music YouTube Music provider and Innertube client
feature/*                    auth, home, search, library, playlist, profile, settings, player
.github/workflows            CI, debug APK, and signed release pipelines
```

Architecture, branding, data, and build rules are documented in [AGENTS.md](AGENTS.md). Design tokens and component usage are in [docs/DESIGN.md](docs/DESIGN.md). Initial discovery notes are in [docs/PHASE_0_AUDIT.md](docs/PHASE_0_AUDIT.md). Current status is tracked in [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md).

## Limitations

- A username is a local profile label, not a password or account. It does not encrypt or protect data on the device.
- YouTube Music streams are resolved from public web and mobile client responses. Streams can be unavailable due to region, age restrictions, account-only content, or upstream changes. OMO reports these as errors and does not bypass access controls.
- Live streams, DRM-protected content, and YouTube Premium-only playback are not supported.
- Profile images are limited to 25 MB each and validated by file signature.
- The provider was adapted from Metrolist v11 and some client behavior may change as YouTube Music evolves.

## License

OMO is released under the GNU General Public License v3.0. See [LICENSE](LICENSE) and [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
