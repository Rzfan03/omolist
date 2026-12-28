# OMO Project Progress

Last updated: 2026-12-28 (design, relayout, motion, copy pass, drag-to-reorder of home sections, Edit profile button, Library avatar removal, and login relayout implemented in working tree; awaiting user design approval before commit, push, and CI)

## Overall progress

- Stack on `main`: Tauri 2 shell, Rust backend with SQLite, Next.js 16 static-export frontend (React 19, TypeScript, Tailwind CSS 4, GSAP, Font Awesome).
- Product surface implemented in code: local profile and media, Home, Search and detail pages, Library, Playlists, Local music, History, full and mini player, queue, lyrics, audio effects, OMO Wrapped, Settings, Backup and restore, Storage, About.
- Current uncommitted pass: full glass layout relayout across screens, cover-driven ambient background, GSAP motion and reduced-motion handling, copy purge, bug fixes for Search tabs, Home search field, Full player scroll title, Full player minimize transition, the Profile redesign, Edit profile button, Library avatar shortcut removal, drag-to-reorder of Home sections, and the login relayout.
- Verification: latest completed CI on `a10816d` passed Rust and the Android debug APK, passed frontend typecheck, and failed frontend lint on one unescaped quote in `SearchScreen.tsx`. The current working tree has no CI result and has not been built locally.
- Release: not tagged; release signing secrets not configured.

## Current phase

Awaiting user approval of the app design and copy before committing, pushing, and running GitHub Actions. After approval: commit, push, run CI, fix real failures, then run device/runtime verification and release setup.

## Page sequence (step by step)

1. Open the app: when no local profile exists, the login screen appears.
2. Home.
3. Search.
4. Library.
5. Profile.
6. Wrapped, Settings, Storage, Backup, About, and their subpages (playlist, album, artist, local music, history, audio effects) open from tab bar and action rows.

## Completed work

### Stack and backend

- Tauri 2 + Rust rewrite with SQLite database, migrations, validation, transactions, and commands for profile, settings, library, playlists, search history, queue, providers, lyrics, local music, backup/restore, Wrapped, storage, and playback capabilities.
- YouTube Music provider using public unauthenticated InnerTube endpoints; LRCLIB lyrics provider and local cache; RGB lyrics support.
- Backup export, inspect, and import with schema version validation, overwrite confirmation flow, and rollback-safe restore.
- Rust test blocks cover database, playback, providers, services, and repositories.

### Frontend features

- Auth: centered OMO mark and single-column form, username-only local profile with validation, error state, and non-secure notice.
- Home: "Listen Now" header with greeting, direct search input to Search, hero card, customizable shelves (Recently played, Continue listening, Quick picks, Recommended songs, albums, artists, Recently added), per-shelf loading/empty/error states, and drag-to-reorder of sections in the customize sheet.
- Search: debounced queries, category tiles, segmented filter tabs, recent searches, prefilled query route, pagination, album/artist/remote playlist detail pages.
- Library: Liked, Playlists, Local, History tabs; create playlist sheet; recent plays rail; clear history confirmation; playlist detail with artwork editing, drag reorder, add/remove tracks, delete confirmation.
- Local music: multi-file import, metadata and embedded artwork, private storage copy, per-file removal, format and size limits, audio effect capability notices.
- Player: WebView `<audio>` playback, full player with 3D cover/lyrics flip, queue sheet with dnd-kit sorting and swipe remove, mini player, seek, speed, sleep timer, repeat, shuffle, like, add to playlist.
- Lyrics: LRC and word-level parsing, LRCLIB fetch/cache, animated line emphasis and auto-scroll, tap to seek, reduced-motion and intensity/opacity/font/position preferences.
- Profile: local profile with avatar, GIF/static banner, display name, bio, username change with validation, showcase shelves, Wrapped summary link, reset confirmation.
- OMO Wrapped: honest range selection, top songs, artists, albums, rhythm, period comparison, personality gate, theme toggle, PNG export, share where supported.
- Settings: grouped Appearance, Playback, Audio effects, Storage, Backup, About; dark/light/system theme; blur toggle and radius; reduced transparency; reduced motion; dynamic artwork background; capability labels where engine support is absent.
- Storage: storage summary and cache clearing with confirmation.
- Backup: export, inspect, restore with schema validation and overwrite confirmation.

### Design, motion, and copy pass (uncommitted)

- Full glass tokens tuned for dark and light themes in `apps/frontend/app/globals.css`; opaque fallbacks for reduced transparency; `vh` fallbacks before every `dvh` declaration for WebKitGTK.
- Ambient background (`components/AmbientBackground.tsx`, `lib/ambient.ts`): 48px artwork sampling, palette cache, muted fallback palette, four GSAP drifting orbs, 1.25s palette crossfade, theme veils, static colors for reduced motion, hidden under reduced transparency or disabled setting.
- Shell relayout (`components/OmoApp.tsx`): full-viewport stage, desktop 280px sidebar with primary nav and mini player, mobile bottom dock outside the scroll area, directional pane transitions with inert outgoing panes, reduced-motion snap, splash and auth redesign, keyboard shortcuts, visibility queue persistence.
- Shared UI (`components/ui.tsx`): responsive `Page`, glass panels/buttons/lists, optional `EmptyState.description`, GSAP sheet/dialog/toast motion, measured nav indicator, direct-active glass segmented tabs fixing the disappearing selected label.
- Full player: responsive two-column desktop layout, collapsed-title scroll behavior with spacer, close/minimize animation toward the visible mini player (`data-mini-surface`), immediate reduced-motion path, capability notices removed.
- Home: search field added; copy trimmed; section order in the customize sheet is now drag-to-reorder.
- Profile: centered stacked card replaced per product owner direction with an X/Instagram-style header: full-width rounded banner, overlapping avatar bottom-left, Edit profile button button right, left-aligned display name, handle, and bio, compact top-track pill, inline stats row, slim separate Wrapped row, and showcase plus actions columns from `lg`.
- Copy purge across Auth, Home, Search, Library, Local music, Playlist detail, Profile, Edit profile, History, Wrapped, detail screens, Queue, Playlist picker, Lyrics, Settings, About, Audio effects, Backup, Storage, splash, and sidebar. Kept validation, confirmations, honesty and capability facts, license notices.
- Local Inter variable font fallback wired through `next/font/local`, system SF Pro preferred, license file under `apps/frontend/app/fonts/`.
- Frontend tests present for LRC parsing and ambient fallback/sampling; run in CI.

### Docs updated in this pass

- `docs/DESIGN.md`: tokens, font stack, ambient background, motion rules, profile layout and copy rules updated to match the working tree.
- `docs/superpowers/plans/2026-12-28-relayout-full-motion.md`: updated status, layout, motion, copy, and verification plan.

## Remaining tasks

- User approval of the design and copy pass.
- Commit and push the working tree, then run `Android CI` and `Android Debug APK`; fix any reported typecheck, lint, test, build, or export failure.
- Runtime click-through and visual verification on a real Tauri window/device in dark and light themes at 360, 430, 768, 1024, and 1440 widths. Antislop R-35 cannot pass before this evidence exists.
- Implement and verify the minimal native Android adapter for background audio, MediaSession, lock-screen controls, share, and storage pickers. Until then those capabilities are reported as unavailable.
- Verify real provider search, playback, lyrics, backup/restore, local import, Wrapped export, and storage actions against a live runtime.
- Align legacy wording in root `README.md`, `AGENTS.md`, and `UPDATE.md` that still describes the previous Kotlin/Compose implementation, if the user wants those docs rewritten.
- Configure release keystore secrets and tag a release only after CI is green.

## Known issues and blockers

- No CI result for the current working tree; local builds and tests are prohibited by project policy. All current checks are manual code inspection and read-only grep.
- Antislop R-35 (run, click-through, console check) is blocked by the CI-only build policy and unavailable runtime preview; do not claim PASS without recorded runtime evidence.
- `native/android` is empty; background playback, media notification, lock-screen controls, and native media session are not implemented.
- Root `README.md`, `AGENTS.md`, and `UPDATE.md` still contain legacy Kotlin/Compose architecture text from before the Tauri rewrite.
- Remote playback depends on public YouTube Music endpoints; protected, login-only, age-gated, DRM, or regional streams surface errors instead of bypassing restrictions.
- Audio effects and crossfade apply only to local data-URL playback in the WebView audio engine; remote streams bypass them.
- Profile image behavior follows the Tauri adapter and local storage limits; verify magic-byte validation and orphan cleanup on runtime.
- Release signing secrets, tag, and signed release artifact remain unconfigured.

## Latest commit

`a10816d` (`style(rust): apply cargo fmt`) on `main`. The design, layout, motion, copy, and docs pass is uncommitted in the working tree.

## Latest workflow

- Android CI: run `52273140916`, commit `a10816d`, conclusion `failure`.
  - Rust format, clippy, tests: success.
  - Tauri Android debug APK: success.
  - Frontend typecheck, lint, tests, and static build: failed at lint because `SearchScreen.tsx` had unescaped quote characters in JSX text. That line was replaced during the copy pass.
- Android Debug APK: run `52273140872`, commit `a10816d`, conclusion `success`.

## Latest APK artifact

- Workflow: Android Debug APK, run `52273140872`, commit `a10816d`.
- No newer artifact exists for the uncommitted working tree.

## Release status

Not released yet. No release tag or signed artifact.
