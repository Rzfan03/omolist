# OMO UI audit

Scope: every existing Compose screen and reusable design-system component.
Method: read all screen sources under `feature/*/src/main`, the design system under
`core/designsystem`, and the app navigation in `app/src/main/kotlin/com/omo/music/app/OmoApp.kt`.
Rules applied are the ones in `docs/DESIGN.md` and `AGENTS.md`.

## Design rules enforced by the audit

- Colors come from `OmoTheme.colors` only. No hardcoded color literals in feature or app code.
- Type styles come from `OmoType` through `OmoTheme.typography` only.
- Spacing and radii come from `OmoSpacing` and `OmoShapes` only.
- No gradients as decoration. Blur is only applied to the artwork backdrop layer.
- No generic Material3 default layout primitives (Card, Surface, TextField, Slider, Dialog) in feature code.
- Icon-only controls expose content descriptions.
- Touch targets are at least 44dp.
- Every screen has loading, empty, and error states for data lists.
- Copy contains no em dashes.

## Screen inventory

Existing screens:

- Auth (`AuthScreen`, `feature/auth`).
- Home (`HomeScreen`, `feature/home`).
- Search (`SearchScreen`, `feature/search`).
- Album detail (`AlbumDetailScreen`, `feature/search`).
- Artist detail (`ArtistDetailScreen`, `feature/search`).
- Remote playlist detail (`RemotePlaylistScreen`, `feature/search`).
- Library (`LibraryScreen`, `feature/library`).
- Playlist detail and playlist song sheet (`PlaylistDetailScreen`, `feature/playlist`).
- Profile (`ProfileScreen`, `feature/profile`).
- Edit profile (`EditProfileScreen`, `feature/profile`).
- Full player (`PlayerScreen`, `feature/player`).
- Settings (`SettingsScreen`, `feature/settings`).

Design system components in use: `GlassCard`, `GlassPanel`, `GlassButton`, `GlassIconButton`,
`GlassTextField`, `GlassSlider`, `GlassTopBar`, `GlassNavigationBar`, `GlassTabBar`,
`GlassSearchBar`, `GlassBottomSheet`, `GlassDialog`, `GlassMiniPlayer`, `GlassProfileHeader`,
`GlassProfileSection`, `Artwork`, `ArtworkBackdrop`, `GlassBannerPlaceholder`, state views
(`OmoLoadingState`, `OmoErrorState`, `OmoEmptyState`), song rows and cards.

Screens that do not exist yet (listed as missing, not as broken):

- Mini player screen entry point beyond the `GlassMiniPlayer` component.
- Music queue screen and drag-and-drop queue reordering.
- Lyrics screen and synchronized animated lyrics.
- OMO Wrapped screen and story mode.

## Audit findings

Findings are grouped by systemic pattern first, then by screen.

### Systemic pattern findings

1. Hardcoded spacing values. Feature and component code uses literal dp values
   (for example `20.dp`, `24.dp`, `12.dp`, `8.dp`, `2.dp`, `6.dp`, `10.dp`, `14.dp`,
   `28.dp`, `32.dp`, `40.dp`, `48.dp`, `52.dp`, `56.dp`, `60.dp`, `64.dp`, `72.dp`,
   `88.dp`, `96.dp`, `124.dp`, `148.dp`, `152.dp`, `156.dp`, `168.dp`, `192.dp`,
   `420.dp`, `2.5.dp`) instead of the `OmoSpacing` tokens
   (`xxs=2`, `xs=4`, `sm=8`, `md=12`, `lg=16`, `xl=20`, `xxl=24`, `xxxl=32`, `huge=48`).
   Affected files include every screen under `feature/*/src/main` and several
   `core/designsystem` components. This is the largest systemic violation because it makes
   spacing inconsistent across screens.

2. Gradients as decoration. `feature/auth/src/main/kotlin/com/omo/music/feature/auth/AuthScreen.kt`
   draws a `Brush.verticalGradient` behind the auth copy. `core/designsystem/.../GlassBannerPlaceholder`
   draws a `Brush.linearGradient`. The design rules allow gradients only as atmosphere
   behind artwork. Both should be replaced with token colors.

3. Missing content descriptions on decorative icons. Several `Icon(...)` calls in
   feature screens pass `contentDescription = null` while the icon is the only visual
   for an action (for example `HomeErrorCard`, `SearchScreen` history rows, `LibraryScreen`
   sort controls). Icon-only actions need content descriptions.

4. Missing or inconsistent state handling. Some list rows and detail sections render
   without a loading, empty, or error branch when their data is empty or failing.

### Per screen findings

#### Auth (`AuthScreen.kt`)
- Violation (fixed): decorative vertical gradient behind the content. Removed; screen now uses
  `colors.background` only.
- Violation: hardcoded dp values throughout (`24.dp`, `36.dp`, `76.dp`, `18.dp`, `10.dp`, `28.dp`,
  `14.dp`, `8.dp`, `16.dp`).
- Violation: ad-hoc `letterSpacing = 6.sp` on the "OMO" wordmark overrides `OmoType`.
- Good: uses `GlassPanel`, `GlassTextField`, `GlassButton`, `GlassCard`; shows helper text,
  inline validation error, loading button state, and the local-profile security notice.

#### Home (`HomeScreen.kt`)
- Violation: hardcoded dp values (`24.dp`, `20.dp`, `12.dp`, `4.dp`, `40.dp`, `22.dp`, `10.dp`).
- Minor: error card icon has `contentDescription = null` (decorative, text is adjacent).
- Good: every shelf has a loading, empty, and error path; greeting header and refresh button use
  design-system components; `TextOverflow.Ellipsis` on the greeting.

#### Search (`SearchScreen.kt`)
- Violation: hardcoded dp values (`20.dp`, `8.dp`, `6.dp`, `10.dp`, `48.dp`, `24.dp`, `32.dp`,
  `52.dp`, `100.dp`, `14.dp`).
- Minor: history row icon has `contentDescription = null` (decorative, query text adjacent).
- Good: idle, suggestions, loading, error, empty, paginated results, and load-more states;
  filter `GlassTabBar`; clear/remove history actions; debounced suggestions.

#### Album detail (`AlbumDetailScreen.kt`) and Artist detail (`ArtistDetailScreen.kt`)
- Violation: hardcoded dp values; `ArtistDetailScreen` uses `0.dp` padding defaults in places.
- Good: `LoadState` loading/error/empty/content branches, retry callback, `GlassTopBar` with back.
- Note: shared layout patterns duplicate the same spacing constants (no shared `OmoSpacing` use).

#### Remote playlist detail (`RemotePlaylistScreen.kt`)
- Violation: hardcoded dp values (`16.dp`, `20.dp`, `24.dp`, `4.dp`, `48.dp`, `6.dp`).
- Good: loading/error/empty states, retry callback, play/shuffle actions.

#### Library (`LibraryScreen.kt`)
- Violation (fixed): sort chips used `heightIn(min = 40.dp)`, below the 44dp touch target. Raised
  to 44dp.
- Violation: hardcoded dp values throughout; zero `OmoSpacing` usage.
- Violation: no error state. `LibraryUiState` has no `error` field and the screen never renders
  `OmoErrorState`; loading and per-tab empty states exist.
- Violation: unused `SearchOff` import.
- Defect (fixed): history rows did `allHistorySongs.indexOfFirst { it.id == entry.song.id }
  .coerceAtLeast(0)`. When the entry's song was absent from the filtered list, index 0 played
  the wrong track. Now falls back to playing the entry's own song.
- Minor: playlist row artwork and chevron have `contentDescription = null`; the row has adjacent
  title text, so the icon is decorative.
- Good: tabs, search, per-tab sorting, count headers, empty states with explainers, create
  playlist dialog, and `SongActionsHost` track menu. Colors and text styles use tokens.

#### Playlist detail (`PlaylistDetailScreen.kt`)
- Violation: Material3 `TextButton` for "Change artwork" and "Remove artwork" instead of
  `GlassButton` (`GlassButtonStyle.Secondary`); default 48dp height but default Material look.
- Violation: hardcoded dp values throughout; no `OmoSpacing` usage.
- Violation: error state passes `onRetry = null`; the error view cannot retry.
- Violation: playlist song reordering uses sheet actions "Move up" / "Move down" with arrow icons.
  Redesign moves song reordering to drag-and-drop, matching the queue requirement.
- Minor: song sheet artwork `contentDescription = null`; row has adjacent title.
- Good: top bar actions are `GlassIconButton` with descriptions; loading, error, not-found, and
  empty-track states exist; rename/create dialogs use design-system overlays; artwork editing
  copies into managed storage.

#### Profile (`ProfileScreen.kt`)
- Violation: hardcoded dp values throughout (`64.dp`, `48.dp`, `8.dp`, `28.dp`, `20.dp`, `12.dp`,
  `6.dp`, `14.dp`, `2.dp`).
- Minor: "No profile on this device" empty state has no action even though the screen exposes
  `onEditProfile`.
- Minor: `InlineEmptyCard` icon has `contentDescription = null` (decorative).
- Note: `state.error` is only shown when `profile == null`; a cached profile with a refresh error
  shows content silently.
- Good: `GlassProfileHeader`, `GlassProfileSection`, `GlassPanel`, `GlassButton`, `SongRow`,
  `PlaylistCard`; per-section empty cards; sign-out requires confirmation in the route.

#### Edit profile (`EditProfileScreen.kt`)
- Violation: hardcoded dp values (`48.dp`, `24.dp`, `16.dp`, `20.dp`, `44.dp`, `168.dp`, `12.dp`,
  `8.dp`, `14.dp`, `4.dp`); no `OmoSpacing` usage.
- Note: avatar preview uses `CircleShape` directly; consistent with the design system's circular
  avatars, but the shape is not an `OmoShapes` token.
- Good: staged banner/avatar previews with content descriptions, picker and remove buttons,
  display name, bio, separate username change with availability error, save loading state,
  cancel action, loading/error states.

#### Full player and queue (`PlayerScreen.kt`)
- Violation (to fix): queue reordering uses `GlassIconButton` with `ArrowUpward` /
  `ArrowDownward` and 40dp touch targets. Directive: replace with drag-and-drop and visible drag
  handles; remove up/down ordering buttons.
- Violation: Material3 `TextButton` for error "Dismiss" and "Clear queue".
- Violation: hardcoded dp values (`72.dp`, `16.dp`, `14.dp`, `6.dp`, `2.dp`, `28.dp`, `38.dp`,
  `48.dp`, `4.dp`, `22.dp`, `10.dp`, `42.dp`, `420.dp`, `8.dp`).
- Missing: synchronized animated lyrics UI; the provider has a lyrics endpoint helper but no
  app-facing lyrics repository, parser, or player surface.
- Missing: drag-and-drop queue reordering, swipe-to-remove, auto-scroll to current track.
- Good: artwork backdrop blur only on the backdrop layer, frosted control panel, scrubber with
  seek, favorite/shuffle/repeat/previous/next/play controls with descriptions, buffering spinner,
  readable playback error card, empty "Nothing playing" state, queue sheet shows current track.

#### Mini player (`GlassMiniPlayer` in `GlassBars.kt`, used in `OmoApp.kt`)
- Good: appears above the navigation bar on main tabs and on detail screens; opens the full
  player; play/pause and next actions.
- Issue: mini player is hidden on the player route by design; no lyrics entry point exists.

#### Music queue (queue sheet inside `PlayerScreen.kt`)
- Exists as `QueueSheet` modal sheet; reordering currently uses up/down buttons.
- Missing: drag handles, drag-and-drop reorder animation, swipe-to-remove, auto-scroll.

#### Lyrics
- Not implemented. No screen, parser, repository method, or playback integration exists.

#### OMO Wrapped
- Not implemented as a feature module or screen. Only a pure `WrappedCalculator` draft exists in
  `domain/usecase`; it is not wired into navigation or UI.

#### Settings (`SettingsScreen.kt`)
- Violation: hardcoded dp values (`20.dp`, `32.dp`, `16.dp`, `8.dp`, `4.dp`, `10.dp`, `14.dp`,
  `56.dp`, `12.dp`, `6.dp`).
- Note: uses Material3 `Switch` with OMO token colors; acceptable until a `GlassSwitch` token
  component exists, but it is not a design-system component.
- Missing sections promised by the redesign scope: queue settings, privacy, storage, cache
  management, open source licenses, animation granularity, and queue persistence controls.
- Good: theme selector, blur toggle with availability explanation, blur radius, dynamic artwork,
  reduced transparency, reduced motion, audio quality, about text with GPL attribution.

#### App shell and navigation (`OmoApp.kt`, `MainActivity.kt`)
- Good: conditionally shows Auth when there is no local profile; main tabs Home/Search/Library
  with profile avatar; settings and profile routes; mini player and navigation bar; Media3
  permission handling; edge-to-edge insets.
- Minor: hardcoded dp in the shell (`16.dp`, `4.dp`, `44.dp`); bottom bar and mini player use
  `navigationBarsPadding` only on non-main routes, relying on `GlassNavigationBar` for main tabs.
- Note: no route exists for queue, lyrics, or Wrapped.

#### Design system components (`core/designsystem`)
- `Glass.kt`: `GlassButton` icon has `contentDescription = null` (button has a visible label, so
  the icon is decorative); spacing literals (`10.dp`, `22.dp`, `18.dp`, `14.dp`, `6.dp`, etc.).
- `GlassBannerPlaceholder` (in `Artwork.kt`): used a decorative linear gradient. Replaced with the
  `surface` token.
- `ArtworkBackdrop`: keeps a vertical scrim gradient over artwork. This is the atmospheric
  artwork layer the design allows; blur is gated by `GlassConfig.useBlur`.
- Components are otherwise token-driven for colors, shapes, and typography.

## Redesign plan

The redesign is applied screen by screen, in this order: Auth, Home, Search, Album detail,
Artist detail, Remote playlist detail, Library, Playlist detail, Profile, Edit profile,
Full player, Settings. Each pass keeps all functionality and only aligns visuals with
`docs/DESIGN.md`: token spacing and radii, token typography, design system components,
defined empty/loading/error states, and defined content descriptions.
