# OMO — Complete Feature Expansion

Document: UPDATE.md
Project: OMO Android Music Player
Status: APPROVED
Scope: Complete Feature Expansion
Architecture: Kotlin + Jetpack Compose
Database: Room + SQLite
Playback: AndroidX Media3
Design: Monochrome Glassmorphism

## 1. IMPORTANT EXECUTION DIRECTIVE

This document defines the approved feature expansion for OMO.

All features listed in this document are approved for implementation and must be included in the project roadmap.

The development agent MUST:

1. Audit the entire existing codebase before modifying anything.
2. Identify all existing Metrolist functionality.
3. Preserve every working feature.
4. Restore features accidentally removed during previous development.
5. Implement missing approved features.
6. Improve existing implementations where necessary.
7. Avoid duplicate implementations of functionality already provided by Metrolist.
8. Maintain OMO's independent branding and user experience.
9. Update `PROJECT_PROGRESS.md` and `FEATURE_AUDIT.md`.
10. Continue development automatically without asking the user to approve each phase.

Critical: Do not interpret this document as permission to simplify or remove existing functionality.

Do not mark a feature as completed merely because the UI exists. Verify its actual behavior.

# 2. PRODUCT IDENTITY

OMO is an independent Android music player built using Kotlin + Jetpack Compose.

## Design Identity

- Monochrome Glassmorphism.
- Dark and light themes.
- Minimalist interface.
- Translucent surfaces.
- Subtle blur and depth.
- Smooth animations.
- Consistent spacing and typography.
- Responsive layouts.
- Accessibility support.
- Reduced-motion support.

Avoid colorful gradients and rainbow accents.

All new screens must follow the existing OMO design system.

## 3. ACCOUNT AND PROFILE

Implement and preserve:

- Username-only local login.
- Local profile creation.
- Username editing.
- Display name editing.
- Bio editing.
- Avatar customization.
- GIF profile banner.
- Static image profile banner.
- Banner preview and cropping.
- Replace and remove banner.
- Profile Showcase.
- Favorite playlists section.
- Favorite songs section.
- Profile editing interface.

Supported image formats should include JPEG, PNG, and WebP where appropriate.

GIF banners must preserve animation when supported.

Use Android's modern Photo Picker or appropriate document selection APIs.

This is a local identity system, not secure server authentication.

## 4. HOME

Implement:

- Personalized greeting.
- Recently Played.
- Quick Picks.
- Recommended Songs.
- Recommended Albums.
- Recommended Artists.
- Recently Added.
- Continue Listening.
- Home section customization.

Home sections should support appropriate loading, empty, and error states.

Recommendations must use available provider data and local listening information.

## 5. MUSIC DISCOVERY

Implement:

- Search Songs.
- Search Albums.
- Search Artists.
- Search Playlists.
- Search Suggestions.
- Search History.
- Trending Music.
- Related Songs.
- Artist Discography.
- Search result filtering.
- Search loading states.
- Search error handling.

Reuse compatible Metrolist search and provider components where possible.

Do not introduce duplicate search engines unnecessarily.

## 6. MUSIC PLAYER

Implement and preserve:

- Full-screen player.
- Mini Player.
- Album Artwork.
- Song Information.
- Playback Progress.
- Seek Control.
- Play and Pause.
- Previous and Next.
- Shuffle.
- Repeat None, One, and All.
- Playback Speed when supported.
- Audio Equalizer when supported.
- Synchronized Lyrics.
- Unsynchronized Lyrics.
- Lyrics Scrolling.
- Background Playback.
- Lock Screen Controls.
- Media Notification.
- Android Media Session Integration.

Use AndroidX Media3:

- ExoPlayer.
- MediaSession.
- MediaSessionService.
- MediaController.

Maintain correct playback lifecycle and background playback behavior.

## 7. MUSIC QUEUE — MANDATORY DRAG AND DROP

This is a high-priority UI and functionality requirement.

Replace button-based queue reordering with drag-and-drop.

### Required Features

- Native drag-and-drop queue reordering.
- Visible drag handle for every queue item.
- Smooth reorder animations.
- Swipe-to-remove.
- Play Next.
- Add to Queue.
- Clear Queue.
- Shuffle Queue.
- Queue persistence.
- Current track highlighting.
- Automatic scrolling to the currently playing track.
- Long queue support.
- Duplicate track support.
- Media3 playback queue synchronization.

### Interaction Requirements

Users must be able to drag any queue item to any valid position.

Do not use Up/Down arrow buttons as the primary reordering mechanism.

The drag interaction must feel natural and responsive.

### Playback Synchronization

Queue reordering must update the actual Media3 player playlist, not just the visual list.

Preserve:

- Current playback item.
- Playback position.
- Repeat mode.
- Shuffle state.

Handle edge cases:

- Moving the currently playing item.
- Moving items around the current item.
- Removing the currently playing item.
- Empty queues.
- Duplicate tracks.
- Rapid consecutive reorder operations.
- Shuffle mode interactions.

Use a maintained Compose-compatible reorderable implementation after inspecting the existing dependencies.

## 8. LIBRARY

Implement:

- Liked Songs.
- Playlists.
- Albums.
- Artists.
- Songs.
- Recently Played.
- Listening History.
- Local Music.
- Downloaded Music where supported by the source.

All local library operations must persist correctly.

## 9. PLAYLIST MANAGEMENT

Implement:

- Create Playlist.
- Edit Playlist.
- Delete Playlist.
- Add Songs.
- Remove Songs.
- Reorder Songs using Drag-and-Drop.
- Playlist Description.
- Playlist Cover Editor.
- Playlist Shuffle.
- Playlist Sorting.
- Favorite Playlist.

Playlist changes must be persisted in Room.

Do not rely exclusively on temporary UI state.

## 10. OMO WRAPPED

OMO Wrapped is an approved OMO-exclusive feature.

It provides a personalized music listening recap using locally recorded playback history.

### Listening Statistics

- Total Listening Time.
- Total Songs Played.
- Total Artists.
- Total Albums.
- Average Listening Duration.
- Most Active Listening Day.
- Most Active Listening Hour.

### Top Music

- Top 10 Songs.
- Top 10 Artists.
- Top 10 Albums.
- Most Played Song.
- Most Played Artist.
- Most Played Album.

### Listening Habits

- Listening Activity by Day.
- Listening Activity by Hour.
- Weekly Statistics.
- Monthly Statistics.
- Period Comparisons.

### Wrapped Periods

- Weekly Wrapped.
- Monthly Wrapped.
- Yearly Wrapped.
- Custom Date Range.

### Wrapped Story Mode

Create a vertical story-style recap containing:

1. Your Music Year.
2. Total Listening Time.
3. Your Top Artist.
4. Your Top Songs.
5. Your Favorite Album.
6. Your Listening Habits.
7. Your Music Personality.
8. Your Year in Music.

Requirements:

- Smooth transitions.
- Animated statistics.
- Monochrome Glassmorphism.
- Vertical story navigation.
- Responsive layouts.

### Music Personality

Create entertainment-oriented categories based on actual listening patterns:

- The Repeater.
- The Explorer.
- The Loyal Listener.
- The Night Listener.
- The Playlist Collector.

Do not generate a category when insufficient listening data exists.

### Sharing and Export

- Export Wrapped as images.
- Export multiple story pages.
- Share through Android Sharesheet.
- Save Wrapped locally.
- Customize Wrapped presentation themes.
- Include OMO branding.

### Data Integrity

Never fabricate historical listening data.

Wrapped statistics must be based on actual recorded playback events.

Clearly indicate the available data period.

## 11. AUDIO EXPERIENCE

Implement:

- Audio Equalizer.
- Equalizer Presets.
- Bass Enhancement where supported.
- Audio Visualizer.
- Crossfade.
- Gapless Playback.
- Sleep Timer.
- Playback Speed.
- Audio Output Information.

Compatibility:

- Audio effects depend on the playback engine, Android version, output device, and hardware.

Do not promise universal support.

Use graceful fallbacks when a device or audio session does not support a requested effect.

Crossfade and gapless playback must be tested with compatible media sources.

## 12. LOCAL MUSIC

Implement:

- Scan Local Music.
- Import Local Music.
- Read Audio Metadata.
- Local Album Artwork.
- Local Artist Information.
- Local Music Playback.
- Local Music Playlists.
- Refresh Local Library.

Use Android MediaStore and Storage Access Framework where appropriate.

Respect Android storage permissions.

Keep local music separate from remote provider content while allowing both to appear in the library.

## 13. DATABASE AND STORAGE

Use:

- Room.
- SQLite.
- DataStore for preferences.

All relational application data must be stored locally.

### Required Data

- User Profiles.
- Songs.
- Artists.
- Albums.
- Playlists.
- Playlist Songs.
- Favorites.
- Listening History.
- Search History.
- Cached Metadata.
- Lyrics.
- Queue State.
- Wrapped Statistics or derived aggregates.

### Suggested Entities

#### UserProfileEntity

- id
- username
- displayName
- bio
- avatarUri
- bannerUri
- createdAt
- updatedAt

#### ListeningHistoryEntity

- id
- trackId
- artistId
- albumId
- playedAt
- durationPlayed
- trackDuration
- playbackCompleted
- source

#### LyricsEntity

- id
- trackId
- content
- language
- isSynced
- source
- updatedAt

#### WrappedStatisticsEntity

Use this entity only where persisted aggregates provide a measurable performance benefit. Statistics can otherwise be calculated from listening history.

#### QueueStateEntity

Persist enough information to restore queue state safely, including:

- Queue item identifiers.
- Queue ordering.
- Current item reference.
- Playback position where appropriate.
- Shuffle and repeat configuration.

Avoid storing large media files directly in SQLite.

Use app-managed file storage for profile images, GIFs, and other large assets. Store their references in Room.

Implement:

- Database migrations.
- Foreign keys.
- Appropriate indexes.
- Transactions.
- Asynchronous operations.
- Kotlin Flow integration.
- Safe media cleanup.

Backup and restore compatibility.

## 14. BACKUP AND RESTORE

Implement local backup functionality.

Users must be able to:

- Export profile data.
- Export playlists.
- Export favorites.
- Export listening history.
- Export preferences.
- Export supported profile media.
- Restore a previously exported backup.

Requirements:

- Use Android Storage Access Framework.
- Include backup schema version.
- Validate imported files.
- Handle corrupted backups.
- Handle incompatible versions.
- Avoid destructive overwrites without confirmation.
- Preserve database integrity.
- Support safe restoration and migrations.

Do not upload user data to a remote server.

## 15. SETTINGS AND CUSTOMIZATION

Implement:

- Dark Theme.
- Light Theme.
- Monochrome Glassmorphism.
- Blur Intensity.
- Animation Settings.
- Reduced Motion.
- Playback Settings.
- Queue Settings.
- Privacy Settings.
- Storage Settings.
- Cache Management.
- About OMO.
- Open Source Licenses.

Use DataStore for user preferences.

## 16. DESIGN SYSTEM

Preserve and expand reusable components:

- GlassCard.
- GlassPanel.
- GlassButton.
- GlassIconButton.
- GlassTopBar.
- GlassNavigationBar.
- GlassTabBar.
- GlassSearchBar.
- GlassMiniPlayer.
- GlassBottomSheet.
- GlassDialog.
- GlassSlider.
- GlassProfileHeader.
- GlassProfileSection.

All components must support dark and light themes.

Use blur and transparency carefully.

Provide fallback rendering for devices where expensive blur effects negatively affect performance.

## 17. ARCHITECTURE AND CODE ORGANIZATION

Preserve the existing architecture where appropriate.

Suggested modules:

- app/
- core/common/
- core/designsystem/
- core/database/
- core/network/
- core/playback/
- domain/model/
- domain/repository/
- domain/usecase/
- data/repository/
- data/local/
- data/remote/
- feature/home/
- feature/search/
- feature/library/
- feature/player/
- feature/playlist/
- feature/profile/
- feature/auth/
- feature/settings/
- feature/wrapped/
- feature/localmusic/
- feature/backup/
- music-provider/youtube-music/

Do not force unnecessary module restructuring.

Use existing compatible Metrolist modules when they already solve the same problem.

## 18. METROLIST INTEGRATION AND LEGAL REQUIREMENTS

OMO must maintain an independent product identity.

- Remove Metrolist branding from OMO's user-facing product identity.
- Preserve required copyright notices.
- Preserve GPL-3.0 license obligations.
- Maintain THIRD_PARTY_LICENSES.
- Preserve applicable source and modification notices.
- Do not imply official affiliation with Metrolist.

Review compatibility with the upstream project's license before distributing modified binaries or source.

Do not bypass DRM, access controls, or regional restrictions.

## 19. DEVELOPMENT PHASES

Implement in controlled phases.

The agent must automatically proceed to the next phase after successfully completing the current phase.

### Phase 0 — Complete Codebase Audit

- Inspect all project modules.
- Inspect Metrolist integration.
- Inspect existing features.
- Identify removed functionality.
- Identify incomplete functionality.
- Create FEATURE_AUDIT.md.
- Create FEATURE_MATRIX.md.

### Phase 1 — Feature Preservation

- Restore accidentally removed features.
- Fix broken navigation.
- Fix broken playback functionality.
- Fix database persistence.
- Preserve existing compatible Metrolist components.

### Phase 2 — Design System

- Finalize Monochrome Glassmorphism.
- Implement reusable components.
- Verify dark and light themes.
- Verify accessibility and performance.

### Phase 3 — Profile and Account

- Username-only local login.
- Profile customization.
- Avatar and banner support.
- Profile Showcase.

### Phase 4 — Home and Discovery

- Home sections.
- Search improvements.
- Music discovery.
- Recommendations.

### Phase 5 — Music Player and Queue

- Full-screen player.
- Mini Player.
- Media3 integration.
- Drag-and-drop queue.
- Queue synchronization.
- Lyrics.
- Playback controls.

### Phase 6 — Library and Playlists

- Library improvements.
- Playlist management.
- Playlist cover editor.
- Drag-and-drop playlist ordering.

### Phase 7 — Audio Experience

- Equalizer.
- Visualizer.
- Crossfade.
- Gapless playback.
- Sleep timer.
- Device compatibility handling.

### Phase 8 — Local Music

- Local music scanning.
- Importing.
- Metadata.
- Local playback.

### Phase 9 — OMO Wrapped

- Playback event recording.
- Statistics calculations.
- Wrapped dashboard.
- Story mode.
- Music personality.
- Sharing and export.

### Phase 10 — Backup and Settings

- Backup and Restore.
- Storage management.
- Settings customization.
- Privacy controls.

### Phase 11 — Quality Assurance

- Regression tests.
- Database tests.
- Queue tests.
- Playback tests.
- UI tests.
- Accessibility checks.
- Performance checks.
- Dependency and license audit.

### Phase 12 — Release Preparation

- Final release configuration.
- Versioning.
- Release notes.
- APK packaging.
- GitHub Actions artifact verification.

Phases may be adjusted when technical dependencies require it, but approved functionality must not be silently removed.

## 20. GITHUB ACTIONS-ONLY BUILD POLICY

This is a strict project requirement.

All compilation, Gradle builds, tests, lint, and APK packaging must run exclusively through GitHub Actions.

Required workflows:

- .github/workflows/android-ci.yml
- .github/workflows/android-apk.yml
- .github/workflows/android-release.yml

The development machine must only be used for:

- Source code editing.
- Git operations.
- Code review.
- Workflow monitoring.
- Artifact inspection.

Never execute local Gradle builds or tests.

Never claim a build succeeded unless GitHub Actions confirms success.

## 21. DOCUMENTATION

Maintain:

### FEATURE_AUDIT.md

Records the original feature inventory and its implementation status.

### FEATURE_MATRIX.md

Tracks every approved feature.

Suggested statuses:

- Existing.
- Needs Verification.
- Missing.
- In Progress.
- Implemented.
- Tested.
- Blocked.

### PROJECT_PROGRESS.md

Records completed work, current phase, pending tasks, test results, and the next implementation task.

### AGENTS.md

Contains persistent development instructions and project conventions for OpenCode.

## 22. ACCEPTANCE CRITERIA

The expansion is complete only when:

1. All approved features have been audited.
2. Existing working features have been preserved.
3. Previously removed functionality has been restored where required.
4. All approved missing features have been implemented.
5. Queue reordering uses drag-and-drop.
6. Queue changes synchronize with Media3.
7. OMO Wrapped uses real local listening data.
8. Local database persistence works.
9. Backup and Restore works.
10. Dark and light themes work.
11. The UI follows Monochrome Glassmorphism.
12. Provider and device limitations are handled correctly.
13. Regression tests pass.
14. GitHub Actions confirms successful builds and tests.
15. Release artifacts are available from the verified GitHub Actions workflow.

## 23. FINAL INSTRUCTION TO OPENCODE

Treat this document as an approved product scope expansion, not a suggestion list.

Do not stop after creating the audit documents.

After auditing, automatically proceed with implementation, feature restoration, testing, documentation updates, commits, pushes, and GitHub Actions verification.

Do not repeatedly ask the user whether to continue.

Do not remove features to reduce implementation complexity.

When encountering a genuine blocker, document it clearly and request only the necessary user input.

The objective is to deliver a complete, stable, polished OMO music player while preserving all compatible Metrolist functionality and implementing every approved OMO-exclusive feature.

## Advanced Synchronized Lyrics and Animation

Implement a fully synchronized and animated lyrics experience.

### Synchronization
- Synchronize lyrics with the actual Media3 playback position.
- Highlight the currently active lyric line.
- Automatically scroll to the active line.
- Allow users to tap a lyric line to seek to its timestamp.
- Support timestamped LRC lyrics.
- Support unsynchronized lyrics as a fallback.
- Handle pause, resume, seeking, playback speed changes, and track transitions.
- Avoid excessive playback-position polling and unnecessary recompositions.

### Lyrics Animations
- Smooth automatic scrolling.
- Fade-in and fade-out transitions.
- Active-line scale animation.
- Active-line opacity transitions.
- Smooth highlight transitions.
- Word-by-word karaoke highlighting when word-level timestamps are available.
- Line-by-line highlighting when only line timestamps are available.

### Customization
- Font size.
- Font weight.
- Line spacing.
- Inactive lyric opacity.
- Active lyric position.
- Animation intensity.
- Reduced Motion support.

### Technical Requirements
- Use Media3 playback position as the synchronization reference.
- Use Jetpack Compose animation APIs.
- Keep synchronization accurate without excessive UI updates.
- Do not fabricate word-level timestamps.
- Handle missing, malformed, and unavailable lyrics gracefully.
- Cache permitted lyric data locally.
- Preserve provider attribution and applicable licensing requirements.

### Acceptance Criteria
- Lyrics remain synchronized during playback.
- Active lines update correctly.
- Automatic scrolling works.
- Tapping a lyric seeks to the correct position.
- Animations remain smooth during normal playback.
- Reduced Motion disables nonessential animations.
- Word-level animation is only enabled when valid word timestamps exist.
