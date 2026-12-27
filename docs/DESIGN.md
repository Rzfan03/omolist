# OMO design system

OMO uses a monochrome glass language: near-black or paper-white canvases, translucent panels with hairline borders, one neutral accent, and artwork as the only source of color and atmosphere.

## Design read

- Direction: premium minimal, atmospheric, monochrome glass.
- Energy: 2 of 5. Calm surfaces, restrained type, no loud gradients or decorative glow.
- Rhythm: 2 of 5. Generous section spacing, grouped panels, few dividers.
- Motion: 2 of 5. Crossfades on artwork, short state changes, no looping decoration. Reduced motion turns transitions off.

## Color tokens

Defined in `core/designsystem/.../theme/OmoColors.kt` and accessed only through `OmoTheme.colors`.

| Token | Dark | Light |
| --- | --- | --- |
| background | `#090909` | `#F5F5F5` |
| surface | `#141414` | `#FFFFFF` |
| surfaceHigh | `#1F1F1F` | `#EBEBEB` |
| glassSurface | white 8 percent | white 60 percent |
| glassSurfaceStrong | white 11 percent | white 78 percent |
| glassBorder | white 14 percent | black 8 percent |
| primaryText | `#FFFFFF` | `#111111` |
| secondaryText | `#A3A3A3` | `#525252` |
| mutedText | `#737373` | `#737373` |
| accent | `#D4D4D4` | `#404040` |
| onAccent | `#090909` | `#FFFFFF` |
| divider | white 10 percent | black 10 percent |
| placeholder | white 6 percent | black 5 percent |
| error | `#E5E5E5` | `#3F3F3F` |
| scrim | black 55 percent | black 35 percent |

Secondary and muted text tokens are chosen for contrast against the surfaces they sit on. On dark surfaces `#A3A3A3` stays above 7:1; `#737373` is reserved for captions and non-essential helper text.

## Shape, spacing, type

- `OmoShapes`: small 12dp, medium 18dp, large 24dp, extraLarge 32dp, sheet (top 28dp), pill.
- `OmoSpacing`: 4, 8, 12, 16, 20, 24, 32dp.
- `OmoType`: display for the auth hero, headline, titleLarge for screen and track titles, titleMedium and titleSmall for panels, bodyLarge for inputs, bodyMedium and bodySmall for supporting copy, caption for metadata, labelLarge for buttons and tabs.
- Touch targets are at least 44dp; primary buttons are at least 52dp tall.

## Glass behavior

`Modifier.glass(shape, strong, elevation)` is the only glass fill:

- Normal: translucent fill plus hairline border.
- Reduced transparency: opaque `surface` or `surfaceHigh` fill plus `divider` border.
- Elevation is used sparingly for floating bars such as the mini player and bottom sheets.

Backdrop blur uses `RenderEffect` through `Modifier.blur` and is applied only in `ArtworkBackdrop` behind the full player. It runs only when `GlassConfig.useBlur` is true: Android 12 or newer, blur enabled in settings, reduced transparency off, and not a low-RAM device. On low-RAM devices the app container clears `blurSupported`, and the settings screen explains that blur is unavailable.

`GlassConfig` also controls `dynamicArtworkBackground` and `motionEnabled`. Reduced motion removes crossfade durations and transition animation where the app controls them.

## Components

All in `core/designsystem/components`:

- `GlassCard`, `GlassPanel`, `GlassButton` (primary and secondary, loading state), `GlassIconButton` (44dp, selected state), `GlassTextField` (label, error, helper), `GlassSlider`.
- `GlassTopBar` (optional back, brand mark, subtitle, actions, status bar padding), `GlassNavigationBar`, `GlassTabBar` (scrollable or equal-width), `GlassSearchBar`, `GlassMiniPlayer`.
- `GlassBottomSheet`, `GlassDialog`, `ConfirmDialog`, `TextInputDialog`, `SheetActionRow`.
- `Artwork` (placeholder underneath, never an empty box), `ArtworkBackdrop`, `GlassBannerPlaceholder`, `OmoLogoMark`.
- `GlassProfileHeader`, `GlassProfileSection`, `OmoSectionHeader`.
- `OmoLoadingState`, `OmoErrorState` with retry, `OmoEmptyState`.
- `SongRow`, `CatalogCard`, `CatalogListRow`, `PlaylistCard`, `AlbumRow`, `SongActionsHost` for track menus and playlist picking.

## Screen patterns

- Auth: username-only local profile with validation, loading, error, and an explicit non-secure notice.
- Home: greeting, quick actions, recently played, recommended, popular albums, quick playlists. Each shelf has loading, empty, and error handling; pull to refresh or retry real callbacks.
- Search: debounced suggestions and results, filter tabs, recent history with remove and clear, paginated result list.
- Library: tabs for liked songs, playlists, albums, artists, and history; search and sort controls; empty states that explain how to fill the tab.
- Profile: glass header with banner and avatar, playlists shelf, liked songs list, local profile note and sign out action with confirmation.
- Edit profile: staged banner and avatar previews, picker buttons, remove buttons, display name, bio, separate username section, explicit save and cancel.
- Full player: artwork backdrop, large art, frosted control panel with scrubber, transport controls, like, repeat, shuffle, queue sheet.
- Settings: grouped panels for appearance, glass and motion, playback, and about.

## Delivery gate

- No em dashes or filler in user-facing copy.
- Every button, toggle, slider, and menu item has a real effect or is not shown.
- Empty, loading, and error states exist for every fetched or stored list.
- Icon-only controls have content descriptions; form fields have labels; toggles expose switch semantics.
- Both themes and reduced transparency keep readable contrast.
- Compact widths do not clip primary controls; long titles ellipsize.
- Verified through Robolectric Compose tests and CI build results, not visual guesswork.
