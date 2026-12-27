# OMO Project Progress

Last updated: 2026-12-27 (UI audit and redesign pass, CI Robolectric mitigation pending verification)

## Overall progress

- Phases 0 to 7: implemented (architecture, design system, data, provider, features, app shell).
- Feature expansion scope saved in `docs/DESIGN.md` and `UPDATE.md`.
- UI audit started in `DESIGN_AUDIT.md`; first redesign pass applied across screens.
- Tests and CI: debug APK builds in GitHub Actions, Robolectric unit tests blocked by Maven Central HTTP 429, lint status not yet verified.
- Signed release: pending green CI and release keystore setup.

## Current phase

UI audit and redesign according to `docs/DESIGN.md`, plus CI stabilization. Expansion features beyond the redesign directive (synchronized animated lyrics, OMO Wrapped UI, local music, audio effects, backup and restore) remain pending.

## Completed work

- Phase 0: discovery and audit. Empty workspace, GitHub CLI authenticated as Rzfan03, Metrolist v11.0.0 reference cloned.
- Phase 1: repository scaffolding, Gradle multi-module setup (21 modules), GPL-3.0 license, version catalog.
- Phase 2: domain models, repository interfaces, username validation.
- Phase 3: Room database with 10 entities, DAOs, migration 1 to 2; DataStore preferences; managed profile image store with magic-byte validation; repositories for profile, library, and remote catalog caching.
- Phase 4: YouTube Music provider module (Innertube client renamed from Metrolist, stream resolution).
- Phase 5: monochrome glass design system and reusable components.
- Phase 6: feature modules: auth, home, search plus detail screens, library, playlist detail, profile and edit profile, settings, player and queue.
- Phase 7: app module wiring, application image loader with GIF support, AppContainer, navigation shell, splash, launcher icon, manifest permissions and playback service.
- Phase 8: unit, UI, and migration test suites added; AGENTS.md, README.md, THIRD_PARTY_LICENSES, design and provider docs written.
- UI audit: `DESIGN_AUDIT.md` created with rules, screen inventory, and per-screen findings.
- Redesign pass:
  - Removed decorative gradients from `AuthScreen` and `GlassBannerPlaceholder`.
  - Removed ad-hoc wordmark letter spacing from `AuthScreen`.
  - Replaced Material3 `TextButton` controls in the player error card, queue sheet, and playlist detail with `GlassButton`.
  - Replaced queue Up/Down reorder buttons with drag handles and drag-and-drop wired to `PlaybackManager.moveInQueue`, which updates the Media3 playlist.
  - Replaced playlist song Up/Down sheet actions with drag handles wired to `LibraryRepository.reorderPlaylist`.
  - Added stable drag item keys, stable queue keys for duplicates, drag index tracking, and queue scroll-to-current on open.
  - Added Library error state handling in contract, view model, and screen; fixed history fallback playing the wrong track; removed unused import.
  - Raised Library sort chip touch targets to 44dp.
  - Added playlist detail retry handling.
  - Aligned padding and spacer values shared with `OmoSpacing` tokens across feature and design-system UI.

## Remaining tasks

- Verify current redesign pass compiles, passes tests and lint in GitHub Actions.
- Fix any compile or lint errors reported by the next CI run.
- Implement synchronized animated lyrics per `docs/DESIGN.md` (LRC parsing, Media3 position sync, active line highlight, auto-scroll, tap-to-seek, reduced motion, caching).
- Add remaining mandatory queue interactions (swipe-to-remove, shuffle queue, queue persistence).
- Implement remaining expansion scope from `docs/DESIGN.md` and `UPDATE.md` (OMO Wrapped UI, local music, audio experience, backup and restore, storage management, Settings sections).
- Create `FEATURE_AUDIT.md` and `FEATURE_MATRIX.md`.
- Run Android CI workflow until green.
- Generate release keystore, configure GitHub secrets, push tag v1.0.0, run Android Release workflow, verify signed APK, checksum, and release assets.

## Known issues and blockers

- Android CI run 52103501794 (commit 6caae97): debug APK built, but all Robolectric tests failed with HTTP 429 fetching `android-all-instrumented-14-robolectric-10818077-i7.jar` from `repo1.maven.org`. Lint outcome is not verified.
- Mitigation applied on `main` pending verification: CI workflow downloads the Robolectric runtime jar with retries from `repo.maven.apache.org` (falling back to `repo1.maven.org`) into a cached directory, and root `build.gradle.kts` passes `robolectric.dependency.dir` to test tasks through `ROBOLECTRIC_DEPENDENCY_DIR`.
- Android Debug APK workflow run 52103501821 (commit 6caae97) succeeded.
- Synchronized lyrics are not implemented yet. The provider has an Innertube lyrics endpoint helper, but no app-facing lyrics repository, parser, cache, or player UI exists.
- Queue swipe-to-remove, shuffle queue, and queue persistence are not implemented yet.
- OMO Wrapped exists only as an untracked pure `WrappedCalculator` draft; it is not wired into navigation or UI.
- Release keystore and GitHub secrets are not configured. Tag v1.0.0 not pushed.
- Profile reference screenshot was not supplied; profile layout follows the PRD description.
- NewPipeExtractor artifact was unavailable, so stream resolution uses direct format URLs from the YouTube clients.

## Latest commit

`6caae97` Fix app compile errors: serialization dependency, GlassConfig param name, BuildConfig import. Redesign and CI mitigation changes are uncommitted at the time of writing.

## Latest workflow

- Android CI: run 52103501794, commit 6caae97, failed on Robolectric HTTP 429.
- Android Debug APK: run 52103501821, commit 6caae97, succeeded.

## Latest APK artifact

- Workflow: Android Debug APK, run 52103501821.
- Artifact: `omo-debug-apk-5`, 23,059,175 bytes.

## Release status

Not released yet.
