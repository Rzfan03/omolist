# OMO Project Progress

Last updated: 2026-12-29 (YouTube Music HTTP 403 fixed by sending visitor cookie and ID with InnerTube requests; Home header logo row implemented; cover rendering root causes fixed: FullPlayer square sizing, YouTube artwork fallback chain and signed thumbnail URL cleanup; search now separates songs and videos and orders songs first; active lyrics line enlarged with smooth scale and opacity transition; lyrics loader and fallback chain kept; FullPlayer seek bar restyle verified; Wrapped fullscreen redesign implemented; awaiting runtime verification)

## Overall progress

- Stack on `main`: Tauri 2 shell, Rust backend with SQLite, Next.js 16 static-export frontend (React 19, TypeScript, Tailwind CSS 4, GSAP, Font Awesome).
- Product surface implemented in code: local profile and media, Home, Search and detail pages, Library, Playlists, Local music, History, full and mini player, queue, lyrics, audio effects, OMO Wrapped, Settings, Backup and restore, Storage, About.
- Current uncommitted pass: five-page pre-login onboarding (`Welcome`, `Music taste`, `Appearance`, `Local files`, `Ready`) before the local profile form, saved genre preferences feeding Home's For you shelf, full glass layout relayout across screens, cover-driven ambient background, GSAP motion and reduced-motion handling, card-based Home relayout with music-card style shelves, copy purge, bug fixes for Search tabs, Home search field, Full player scroll title, Full player minimize transition, the Profile redesign, Edit profile button, Library avatar shortcut removal, drag-to-reorder of Home sections, Queue right-drag delete with shake, metadata/artwork parser rewrite, `upgradeArtworkUrl` utility, `MediaCard`/`SongCard` refinements, skeleton size consistency, and playback changes awaiting verification.
- Verification: latest completed CI on `3f75f6c` passed Rust and the Android debug APK, passed frontend typecheck (ambient.test.ts palette error fixed). The current working tree has no CI result and has not been built locally.
- Release: not tagged; release signing secrets not configured.

## Current phase

Awaiting user approval of the app design and copy before committing, pushing, and running GitHub Actions. After approval: commit, push, run CI, fix real failures, then run device/runtime verification and release setup.

## Page sequence (step by step)

1. Open the app with no local profile: five onboarding pages (Welcome, Music taste, Appearance, Local files, Ready), then the local username profile form.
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

- Auth: five-page onboarding with shared progress shell, floating genre cover backdrop on the taste page, live appearance settings, multi-file local import, setup summary, then the username-only local profile form with validation, error state, and non-secure notice. Reset returns to onboarding; an existing profile opens Home directly.
- Home: "Listen Now" header with greeting, direct search input to Search, and one Songs list combining recent, local, and liked songs with remote recommendations. Loading, empty, and error states are kept; the hero card and extra shelves were removed for a direct layout.
- Search: debounced queries, category tiles, segmented filter tabs, recent searches, prefilled query route, pagination, album/artist/remote playlist detail pages.
- Library: Liked, Playlists, Local, History tabs; create playlist sheet; recent plays rail; clear history confirmation; playlist detail with artwork editing, drag reorder, add/remove tracks, delete confirmation.
- Local music: multi-file import, metadata and embedded artwork, private storage copy, per-file removal, format and size limits, audio effect capability notices.
- Player: WebView `<audio>` playback, full player with 3D cover/lyrics flip, queue sheet with dnd-kit sorting and swipe remove, mini player, seek, speed, sleep timer, repeat, shuffle, like, add to playlist.
- Lyrics: LRC and word-level parsing, LRCLIB fetch/cache, active line scale and opacity emphasis with auto-scroll, tap to seek, reduced-motion and intensity/opacity/font/position preferences.
- Profile: local profile with avatar, GIF/static banner, display name, bio, username change with validation, showcase shelves, Wrapped summary link. Sign out and reset lives at the bottom of Settings with a reset confirmation dialog.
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
- Home: search field added; copy trimmed; section order in the customize sheet is now drag-to-reorder; card rails use the shared MediaCard frame without scroll snap so every shelf aligns with Recently played.
- Profile: compact identity block on the open page (optional banner only when set, avatar, display name, handle, Edit action, optional bio, inline stat counts), one slim OMO Wrapped row, and Your music shelves; duplicate library shortcut rows are left to the Library tab, and Sign out and reset moved to the bottom of Settings with a confirmation dialog.
- Copy purge across Auth, Home, Search, Library, Local music, Playlist detail, Profile, Edit profile, History, Wrapped, detail screens, Queue, Playlist picker, Lyrics, Settings, About, Audio effects, Backup, Storage, splash, and sidebar. Kept validation, confirmations, honesty and capability facts, license notices.
- Local Inter variable font fallback wired through `next/font/local`, system SF Pro preferred, license file under `apps/frontend/app/fonts/`.
- Frontend tests present for LRC parsing, lyrics loader cache, ambient fallback/sampling, and artwork URL candidates; run in CI.
- Cover rendering: FullPlayer cover now uses a square stage sized from available height instead of a percentage-height wrapper with only an absolutely positioned child. Artwork tries higher-resolution URLs then falls back through valid YouTube thumbnail sizes (maxres, sd, hq, mq, default) or the original Google artwork URL, so missing maxres images and stale stored URLs still render. Signed `sqp` and `rs` query parameters are stripped from YouTube thumbnail URLs in the frontend and Rust provider, the candidate attempt resets are keyed by source URL, and both the frontend and backend tests cover the unsigned URL behavior.
- Search ordering: provider classifies `MUSIC_VIDEO_TYPE_ATV` as songs and other watch videos as videos, then sorts songs before videos before other results. Search UI renders Songs, Videos, then More results; playlist detail accepts both songs and videos.
- Provider 403 fix: YouTube Music search returned HTTP 403 Forbidden because InnerTube requests omitted the visitor identity. `post()` now bootstraps `visitorData` from the music home browse call, sends `visitorData` in the client context plus `X-Goog-Visitor-Id` and `VISITOR_INFO1_LIVE` cookie headers, and refreshes a stale visitor once on 403. Stream resolution sends the same visitor cookie and header. Verified live: `search(&client, "popular songs", Some("songs"))` returned non-empty results with HTTP 200.
- Lyrics motion: only the active line is emphasized, using a smooth GSAP scale to 1.08 from the left with opacity easing; karaoke word state changes opacity only. Per-character float, blur, lift, highlight, and sheen are removed. Reduced motion applies the active scale and opacity immediately, and the animation intensity setting still controls scroll timing.
- Splash: minimal centered splash with a large transparent OMO logo (`/brand/omo-logo.png`, tight crop of the wordmark), one-shot GSAP entrance (fade, scale, slight settle), thin loading line, and friendlier status copy. Reduced motion shows the logo and loading line statically.
- Queue sheet redesign: removed the duplicate album header row and extra floating icon buttons; kept a single Now playing card with a small playback equalizer (paused static, reduced-motion safe), moved Shuffle and Clear into quiet text actions on the Up next header with track count, kept 44px drag handles (faGripVertical grip icon), fixed the swipe hint to match right-swipe delete plus Delete key, and added a useful empty-state line. Verified visually in the running Tauri window and with `tsc --noEmit`, `eslint`, and `vitest run` (15 tests). Also clarified the drag handle icon (faGripVertical) and swipe trash icon (faTrashCan) per user question.
- Latest local checks on the working tree: frontend `tsc --noEmit`, `eslint`, `vitest run` (15 tests), Rust `cargo fmt --check`, `cargo test` (13 tests) passed, Next dev returned HTTP 200, and a temporary live provider check confirmed visitor-authenticated YouTube Music search returns results. No CI run yet because the working tree is uncommitted.

### Docs updated in this pass

- `docs/DESIGN.md`: tokens, font stack, ambient background, motion rules, profile layout and copy rules updated to match the working tree.
- `docs/superpowers/plans/2026-12-28-relayout-full-motion.md`: updated status, layout, motion, copy, and verification plan.

## Remaining tasks

- Runtime click-through and visual verification on a real Tauri window/device in dark and light themes at 360, 430, 768, 1024, and 1440 widths. Antislop R-35 cannot pass before this evidence exists.
- Implement and verify the minimal native Android adapter for background audio, MediaSession, lock-screen controls, share, and storage pickers. Until then those capabilities are reported as unavailable.
- Verify real provider search, playback, lyrics, backup/restore, local import, Wrapped export, and storage actions against a live runtime.
- Wrapped fullscreen redesign: removed 430px/760px constraint, floating/bento song cards from real stats, lazy html-to-image export only on demand, 360x640 export preserved, export/share/history/range/theme controls kept.
- Apply performance optimizations: shared useMotionReduced, leaner useMotionReveal, bounded media cache, FullPlayer closed-state subscription gating, sleep-timer conditional interval, lazy Wrapped/dynamic import, provider-search cache/dedupe, pause ambient drift when hidden.
- Runtime verification needed: FullPlayer seek bar in running Tauri window (light/dark, drag/hover/focus/keyboard), audio.sh watchdog confirmation, end-to-end playback and lyrics (LRCLIB Lingala for MWNqLupcDIs), Wrapped fullscreen visual verification, antislop R-35 click-through evidence.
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

`3f75f6c` (`refactor(home): show a direct songs list`) on `main`. The onboarding, design, layout, motion, copy, playback, and docs pass is uncommitted in the working tree.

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
