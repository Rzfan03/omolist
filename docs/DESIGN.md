# OMO design system

OMO is a local-first music player. The interface uses a monochrome glass language and follows the composition of the supplied Apple Music promo references (`reference-1.jpg` to `reference-4.jpg`) while keeping the palette neutral and the library data real.

## Direction

- Reading: personal music app for listeners on phone and desktop, in a monochrome glass system, dial ENERGY 2 / RHYTHM 2 / MOTION 2.
- Energy 2: large, confident screen titles and artwork-forward shelves, quiet supporting text, no decorative noise.
- Rhythm 2: screens open with a headline, move into shelves or grouped lists, then close with a floating mini player and icon tab bar. Repetition is deliberate so navigation stays predictable.
- Motion 2: short crossfades for artwork, sheets, and lyric lines. Reduced motion turns transitions off.

## Reference mapping

The supplied promo screens are used as layout references, not copied content.

- Reference 1, Library: title plus profile avatar, grouped rows, recently played tiles, mini player above the tab bar.
- Reference 1, Listen Now: "Listening Now" card shelf, activity feed rows with round controls, then recommendations.
- Reference 1, Featured: hero feature card, "You Gotta Hear" card shelf, "What We're Loving" rows.
- Reference 1, Search: large title, glass search field, two-column category tiles, mini player above the tab bar.
- Reference 2, Discover: segmented pill tabs at the top of a section, mixed shelves, album and artist cards.
- Reference 3, Profile: centered banner and avatar with edit badge, display name and bio, a single action pill, showcase shelves, playlist shelf.
- Reference 3, Friends: activity cards and feed rows. OMO has no social graph, so this layout informs the profile showcase and home activity rows only; no fake friends or shared listening appear.
- Reference 4, Queue: full-height glass sheet with "Playing Now", drag handles, swipe remove, and grouped upcoming tracks.
- Reference 4, Player: full-bleed artwork stage, title and artist near the lower third, progress, centered transport, lyrics and queue controls, "Up Next" pill. SharePlay has no equivalent in OMO and is not shown.

## Conflicts and explicit overrides

- Antislop R-10 limits glass blur to accent surfaces. The product owner explicitly asked for full glassmorphism matching the references, so OMO keeps translucent blurred panels across the shell, sheets, and player. Reduced transparency and blur settings remain the escape hatch.
- Antislop R-30 rejects cloning popular products. The product owner explicitly asked for a 1:1 Apple Music layout with a monochrome glass treatment, so the reference layouts are used. Colorful gradients from the references are not carried over.
- The references show SharePlay, radio shows, friends, and Replay features that OMO does not provide. They are omitted instead of shipping dead controls.

## Color tokens

Tokens live in `apps/frontend/app/globals.css`. Components use Tailwind theme colors (`bg-bg`, `bg-surface`, `text-ink`, `text-ink-secondary`, `text-ink-tertiary`, `border-line`, `bg-glass`) and never hardcode colors.

| Token | Dark | Light |
| --- | --- | --- |
| background | `#070707` | `#F4F4F4` |
| background secondary | `#0E0E0E` | `#ECECEC` |
| surface | `#141414` | `#FFFFFF` |
| elevated | `#1C1C1C` | `#FFFFFF` |
| primary text | `#FFFFFF` | `#111111` |
| secondary text | `#BEBEBE` | `#525252` |
| tertiary text | `#969696` | `#646464` |
| divider | `#292929` | `#DBDBDB` |
| glass | white 9 percent | white 64 percent |
| glass strong | white 16 percent | white 82 percent |
| border | white 16 percent | black 10 percent |
| blur | 28px default | 28px default |

Artwork is the only source of color. There are no chromatic accents, gradients, glows, or colored illustrations in chrome. Text contrast stays at or above WCAG AA in both themes; tertiary is reserved for captions and metadata.

## Typography and shape

- Typeface: system UI stack (`SF Pro Display`, `Segoe UI`, `Roboto`, `Helvetica Neue`, `Arial`) to match native Android and desktop rendering without a webfont dependency.
- Screen title: 30 to 32px, bold, tight tracking (-0.03em).
- Section title: 20 to 22px, bold, tight tracking (-0.02em).
- Track and card title: 14 to 15px semibold. Metadata: 12 to 13px secondary or tertiary.
- Radical hierarchy comes from size and weight, not uppercase tracked labels.
- Radii: small 10px, medium 14px, large 20px, xl 26px, sheet 30px. Pills are reserved for buttons, segmented tabs, and floating bars.
- Spacing follows a 4px base with 16 to 20px screen gutters and 28 to 32px between sections.
- Touch targets are at least 44px. Primary controls use 48 to 68px.

## Glass rules

- `.glass` is the normal panel: translucent fill, hairline border, backdrop blur.
- `.glass-strong` is for floating layers: mini player, floating tab bar, sheets, and dialogs.
- The bottom tab bar is a detached pill floating above the safe-area inset, not a full-width dock.
- Reduced transparency swaps glass for opaque surface tokens and removes blur.
- Blur radius comes from user settings. Motion is disabled by `prefers-reduced-motion` and by the reduced-motion setting.

## Shared components

All shared primitives live in `apps/frontend/components/ui.tsx`.

- `GlassCard`, `GlassList`, `GlassButton`, `IconButton`, `TextInput`, `Toggle`, `SliderRow`.
- `ScreenHeader`, `SectionHeader`, `SegmentedTabs`.
- `EmptyState`, `LoadingState`, `ErrorState`.
- `Artwork`, `MediaArtwork`, `Avatar`, `useMediaUrl`.
- `Sheet`, `ConfirmDialog`, `ToastHost` (bottom-anchored on mobile, top on desktop).
- `cards.tsx`: `CatalogCard`, `PlaylistCover`.

## Screen layouts

- Splash and auth: centered OMO mark, single local username field, non-secure notice, real loading and error states.
- Home: "Listen Now" title and greeting, customize sheet action, Listening Now cards from recent history, recent activity list, then customizable shelves (Continue listening, Quick picks, Recommended songs, albums, artists, Recently added). Every shelf has loading, empty, and error states.
- Search: title, search field, two-column category tiles for Songs, Albums, Artists, Playlists that set the filter and focus the field, recent search history with remove and clear, results grouped into songs and more results.
- Library: title plus profile avatar shortcut, segmented pill tabs for Liked, Playlists, Local, History, summary panel, content lists and grid, create playlist sheet, clear history confirmation.
- Profile: banner with centered avatar and edit badge, display name, handle, bio, Wrapped pill, real counts line, showcase shelves (top artists, favorite playlists, liked songs), playlist shelf, grouped navigation rows, sign out reset with confirmation and local-profile disclaimer.
- Full player: full-bleed artwork stage with dynamic blurred backdrop, top close and queue actions, title and artist, like and more actions, progress slider with elapsed and remaining time, transport row, lyrics button and Up Next pill, options sheet for speed, sleep timer, playlist and audio effects, lyrics sheet.
- Queue sheet: full-height glass sheet with header controls (shuffle, clear), Playing Now section, upcoming queue with drag handles, swipe left to remove, trash button for keyboard users, auto-scroll to the current track, empty state.
- Mini player: floating rounded glass bar with artwork, title, artist, play or pause, next, and a thin progress line.
- Tab bar: floating glass pill with four labeled icon tabs (Home, Search, Library, Profile), 54px targets, filled active pill, no dead destinations.
- Settings, audio effects, storage, backup, history, local music, playlist detail, album, artist, and remote playlist screens follow the same header, glass list, and sheet patterns.
- OMO Wrapped keeps its 8-page story, range selectors, theme toggle, export, and share controls with the updated shell.

## Accessibility and content rules

- Every control has an accessible name, visible focus ring, hover and active state, and a real effect.
- Icons are Font Awesome solid glyphs chosen for their meaning; base icon CSS lives in the `base` cascade layer so Tailwind size utilities win, and icon-only buttons carry `aria-label` and `title`.
- Images have meaningful `alt`, alternate text for decorative backdrops, and intrinsic dimensions or aspect ratio.
- The viewport allows zoom.
- No em dashes, buzzwords, fake statistics, fake people, or placeholder features in user-facing copy.
- Every data surface carries loading, empty, and error states where data is fetched or stored.

## Verification

Frontend typecheck, lint, tests, and static export run in GitHub Actions. Visual and click-through evidence is recorded from a real runtime or CI artifact; code inspection alone is never reported as a click-through pass.
