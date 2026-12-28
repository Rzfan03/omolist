# AGENTS.md

Instructions for anyone (human or AI) working on OMO. Read this before changing code, resources, build files, or workflows.

## 1. Product identity and branding

- The product is **OMO**. Use that name everywhere a user can see it: app label, launcher icon, splash, navigation, notifications, settings, about text, documentation, and release metadata.
- OMO was bootstrapped from the Metrolist codebase (GPL-3.0). No Metrolist name, icon, splash, or user-facing string may remain. Keeping the GPL-3.0 `LICENSE` and provenance notices is required.
- The launcher icon is the OMO ring mark: `app/src/main/res/drawable/ic_omo_launcher_foreground.xml`, adaptive icon in `mipmap-anydpi-v26`. Splash mark: `drawable/ic_omo_splash.xml`.

## 2. Visual language

- Full glassmorphism with a dynamic ambient background. Buttons and panels use translucent blurred glass with soft shadows instead of visible outlines or solid monochrome active pills. Ambient colors are extracted from the current cover artwork; no static decorative gradients, neon glows, or colorful illustrations. Reduced transparency, reduced motion, and blur settings remain required escape hatches.
- Current Tauri/Next design tokens live in `apps/frontend/app/globals.css`; see `docs/DESIGN.md` for the active design system and recorded overrides.
  - Dark: background `#090909`, surface `#141414`, glass white 8 percent, border white 14 percent, text white, secondary `#A3A3A3`, muted `#737373`, accent `#D4D4D4`, divider white 10 percent.
  - Light: background `#F5F5F5`, surface white, glass white 60 percent, border black 8 percent, text `#111111`, secondary `#525252`, muted `#737373`, accent `#404040`, divider black 10 percent.
- Radii come from `OmoShapes` (small 12dp, medium 18dp, large 24dp, extra large 32dp, sheet, pill). Typography comes from `OmoType` through `OmoTheme.typography`.
- Reusable components live in `core/designsystem/components`: `GlassCard`, `GlassPanel`, `GlassNavigationBar`, `GlassTopBar`, `GlassBottomSheet`, `GlassDialog`, `GlassSearchBar`, `GlassButton`, `GlassIconButton`, `GlassMiniPlayer`, `GlassSlider`, `GlassTabBar`, `GlassProfileHeader`, `GlassProfileSection`, plus artwork, state, and song components. Extend these components instead of cloning their styles in feature modules.
- Blur is applied only to the artwork backdrop layer (`ArtworkBackdrop`) through `Modifier.blur` on API 31 and newer. Everything else uses translucent fills and hairline borders. Reduced transparency, reduced motion, and low-RAM devices fall back to opaque surfaces from the same tokens. `GlassConfig.useBlur` is the single source of truth.
- Accessibility: 44dp minimum touch targets, content descriptions on icon buttons, visible labels for inputs, WCAG AA text contrast in both themes, no motion-only feedback.
- Copy rules: concise, direct, no em dashes, no buzzwords, no fabricated metrics. Every control must do something real. Every data screen needs loading, empty, and error states.

## 3. Language and UI stack

- Kotlin only. Jetpack Compose with Material 3, Compose BOM pinned in `gradle/libs.versions.toml`. Java 17 toolchain, minSdk 26, compileSdk and targetSdk 35.
- Keep versions centralized in `gradle/libs.versions.toml`. Do not add dependencies without a concrete need.
- Follow the existing screen pattern: a stateless `XxxScreen(state, callbacks...)` composable and a stateful `XxxRoute(...)` that creates the view model or collects repository flows. Business logic belongs in view models or use cases, not composables.
- Manual dependency injection through `AppContainer` in `app/.../AppContainer.kt`. No Hilt or Koin.

## 4. Modular architecture

- `app/`: application shell, navigation, DI graph, resources, manifest, signing.
- `core/common`: constants, formatting, user-facing error mapping.
- `core/designsystem`: tokens, theme, reusable glass components.
- `core/database`: Room entities, DAOs, database, migrations, mappers.
- `core/network`: network status abstraction.
- `core/playback`: Media3 ExoPlayer service, MediaSession, controller, playback UI state.
- `domain/model`: pure Kotlin models shared by every layer.
- `domain/repository`: repository, provider, stream resolver, image store, and settings interfaces.
- `domain/usecase`: pure validation and domain logic with unit tests.
- `data/local`: DataStore preferences and managed profile image storage.
- `data/remote`: music repository implementation with Room persistence and cached metadata fallback.
- `data/repository`: Room-backed profile and library repositories.
- `music-provider/youtube-music`: YouTube Music provider module and adapted Innertube client.
- `feature/*`: screen and route implementations for auth, home, search, library, playlist, profile, settings, and player.
- Dependencies flow one way: features to domain and core, data to domain and database, provider to domain models and repository interfaces. Provider module is pure JVM Kotlin; features are Android libraries; only `app` is an application module.

## 5. Local-first data

- Room is the source of truth. Database `omo.db`, version 2. Entities are exactly: `UserProfileEntity`, `SongEntity`, `ArtistEntity`, `AlbumEntity`, `PlaylistEntity`, `PlaylistSongEntity`, `FavoriteEntity`, `ListeningHistoryEntity`, `SearchHistoryEntity`, `CachedMetadataEntity`.
- Every schema change needs a bumped database version, a migration in `DatabaseMigrations`, and a migration test. Never use destructive fallback for released versions.
- Use transactions for multi-row writes such as playlist creation, track reorder, and profile updates. Expose reads as `Flow` where UI observes them.
- Streaming URLs are ephemeral. Never store a stream URL as a primary or permanent identifier. Persist stable catalog IDs and resolve the stream at play time through `StreamResolver`.
- DataStore (`omo_settings`) stores preferences only: theme, appearance, blur, reduced transparency, reduced motion, dynamic artwork, audio quality, and playback-related settings. It never stores profile or library content.
- Repositories return `Result` or `Flow`; map failures to friendly text with `Throwable.toUserMessage()`.

## 6. Local profile behavior

- Login is a username-only local profile. There is no password, email, account server, or cloud sync.
- The username is required and validated by `UsernameValidator`: 3 to 24 characters, letters, numbers, dots, underscores, or hyphens. Uniqueness is case-insensitive. Show the validator's friendly message inline.
- The login screen keeps loading and error states and explicitly tells the user that a local profile is not secure authentication and does not protect data. Do not present it as a login to a service.
- Display name and bio are optional profile fields edited separately from the username. Changing the username is its own action on the edit profile screen and checks availability again.
- Sign out from the profile page requires confirmation. "Sign out and reset" deletes the profile, playlists, likes, history, cached metadata, and managed images through `ProfileRepository.resetProfile()`.

## 7. Profile image rules

- Banner accepts GIF (animated), JPEG, PNG, and WebP. Avatar accepts JPEG, PNG, and WebP. Maximum source size is 25 MB (`OmoConstants.MAX_IMAGE_BYTES`).
- Picking uses the Android photo picker. Picked content is validated by magic bytes in `data/local`, copied into app-private storage under `files/profile/{avatars,banners,playlists}`, and referenced by a managed `file://` URI. Never store bitmaps or image blobs in Room.
- Profile updates stage new images first, commit the database row, then delete replaced files. On any failure, staged files are removed and the old profile and images remain intact.
- Removing an avatar falls back to the default person icon. Removing a banner falls back to the `GlassBannerPlaceholder` canvas.
- Orphan cleanup runs at app start (`cleanupOrphanedImages`) and keeps the profile avatar and banner plus every playlist artwork URI.
- Animated GIF display requires the custom Coil `ImageLoader` in `OmoApplication` (`ImageDecoderDecoder` on API 28+, `GifDecoder` below). Do not create a separate loader in feature code.

## 8. Metrolist and GPL compliance

- OMO is distributed under GPL-3.0. The root `LICENSE` must stay in place.
- The Innertube client under `music-provider/youtube-music/src/main/kotlin/com/omo/music/provider/youtube/innertube` is adapted from Metrolist v11.0.0 (GPL-3.0). Package names were changed to `com.omo.music.provider.youtube.innertube`; the NewPipe page parser was removed because NewPipeExtractor was unavailable.
- Keep provenance and license notices in `THIRD_PARTY_LICENSES`, `music-provider/youtube-music/README.md`, and Settings > About. Do not remove attribution.
- Modified files in the provider remain GPL-3.0. Third-party dependencies keep their own licenses listed in `THIRD_PARTY_LICENSES`.

## 9. YouTube Music restrictions

- Use only public, unauthenticated InnerTube behavior. No hardcoded credentials, API keys, cookies, OAuth tokens, or account scraping.
- Do not bypass DRM, paywalls, age gates, or regional restrictions. When a track is unavailable or playback fails, surface a readable error.
- Stream resolution may try `WEB_REMIX`, `IOS`, `ANDROID_VR`, and `TVHTML5_SIMPLY_EMBEDDED_PLAYER` and picks the direct or signature-decoded audio URL from the player response. Never persist those URLs.
- Document known limitations honestly (stream availability changes over time, no login-only library or Premium streams, live and DRM content may not play).
- OMO is not affiliated with YouTube or Google.

## 10. Build policy: GitHub Actions only

- All Gradle builds, tests, lint, and APK/release builds run on GitHub Actions. Do not run `./gradlew assemble*`, `build`, `test*`, `lint*`, or `check` on a local machine. Local work is limited to editing files, git, and reviewing logs or artifacts.
- Required workflows:
  - `.github/workflows/android-ci.yml`: unit tests, lint, and debug assembly on pushes and pull requests to `main`, with reports and debug APK uploaded.
  - `.github/workflows/android-apk.yml`: debug APK artifact on pushes to `main` and manual dispatch.
  - `.github/workflows/android-release.yml`: signed release APK on `v*` tags and manual dispatch, verifies the signature with `apksigner`, uploads the APK and SHA-256 checksum, and publishes a GitHub Release.
- Never claim a build, test, or lint run passed without a real workflow result. Read the failed log, fix the cause, push, and wait for the rerun.
- Release signing reads `OMO_KEYSTORE_PATH`, `OMO_KEYSTORE_PASSWORD`, `OMO_KEY_ALIAS`, `OMO_KEY_PASSWORD` from the environment, populated from repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never commit a keystore, password, or `local.properties`.

## 11. Continuous autonomous execution

- Work through the project plan without pausing to ask whether to continue. Make reasonable decisions, record them in `PROJECT_PROGRESS.md`, and keep moving.
- After every milestone or workflow result, update `PROJECT_PROGRESS.md` with overall progress, current and completed phases, remaining tasks, known issues, latest commit SHA, latest workflow and status, latest APK artifact, and release status.
- Stop only when the acceptance criteria are verified by real evidence, or when a true blocker requires user input.

## 12. Testing and quality

- Test layers: pure JVM unit tests for validators, mappers, and caches; Robolectric tests for Room DAOs, migrations, repositories, image handling, and Compose screens; view model tests with coroutine test dispatchers; integration tests for repository plus provider interactions. Release unit test task must also pass.
- Screen tests render stateless screens inside `OmoTheme` and assert visible state and callbacks. Keep tests deterministic and offline; fake providers and in-memory Room databases only.
- Quality requirements: no unused imports left behind, no hardcoded strings in code where resources are practical, no blocking work on the main thread, images never loaded into Room, playback errors mapped to readable copy, and `assembleRelease` green in CI before tagging.
