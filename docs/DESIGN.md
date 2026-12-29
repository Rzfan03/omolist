# OMO design system

OMO is a local-first music player. The interface uses a full glassmorphism language with a live ambient background whose colors come from the current song cover. It follows the composition of the supplied Apple Music promo references (`reference-1.jpg` to `reference-4.jpg`) while keeping the library data real.

## Direction

- Reading: personal music app for listeners on phone and desktop, in a full glass system with cover-driven color, dial ENERGY 2 / RHYTHM 2 / MOTION 2.
- Energy 2: large, confident screen titles and artwork-forward shelves, quiet supporting text, no decorative noise.
- Rhythm 2: screens open with a headline, move into shelves or grouped lists, then close with a floating mini player and glass tab bar. Repetition is deliberate so navigation stays predictable.
- Motion 2: short crossfades for artwork, sheets, lyric lines, and slow ambient orb drift. Reduced motion turns drift and transitions off.

## Reference mapping

The supplied promo screens are used as layout references, not copied content.

- Reference 1, Library: title plus profile avatar, grouped rows, recently played tiles, mini player above the tab bar.
- Reference 1, Listen Now: "Listening Now" card shelf, activity feed rows with round controls, then recommendations.
- Reference 1, Featured: hero feature card, "You Gotta Hear" card shelf, "What We're Loving" rows.
- Reference 1, Search: large title, glass search field, two-column category tiles, mini player above the tab bar.
- Reference 2, Discover: segmented pill tabs at the top of a section, mixed shelves, album and artist cards.
- Reference 3, Profile: the reference centers the banner, avatar, identity, and actions. The product owner rejected that stacked centered card, then the boxed profile-card variant, and later asked for a simpler, more familiar profile than the X/Instagram-style header. Profile now opens with a compact identity block: a banner only when the user has set one, circular avatar, display name, handle, Edit action, optional bio, and inline counts. OMO Wrapped sits in one slim row below, followed by Your music shelves. Duplicate library shortcuts and Sign out and reset are omitted from Profile; sign out lives at the bottom of Settings behind a confirmation dialog.
- Reference 3, Friends: activity cards and feed rows. OMO has no social graph, so this layout informs the profile showcase and home activity rows only; no fake friends or shared listening appear.
- Reference 4, Queue: full-height glass sheet with a single Now playing card, Up next list, drag handles, and swipe remove.
- Reference 4, Player: cover artwork stage with ambient color, title and artist near the lower third, progress, centered transport, lyrics and queue controls, "Up Next" pill. SharePlay has no equivalent in OMO and is not shown.

## Conflicts and explicit overrides

- Antislop R-10 limits glass blur to accent surfaces. The product owner explicitly asked for full glassmorphism matching the references, so OMO keeps translucent blurred panels across the shell, buttons, sheets, navigation, and player. Reduced transparency and blur settings remain the escape hatch.
- Antislop R-30 rejects cloning popular products. The product owner explicitly asked for a 1:1 Apple Music layout, so the reference layouts are used.
- The earlier monochrome-only rule is superseded by an explicit product owner request: remove solid monochrome active pills, use full glass blur for buttons and navigation, and add a live animated background that follows the current cover colors. Color now comes from real artwork; chrome stays neutral glass so labels remain readable.
- The references show SharePlay, radio shows, friends, and Replay features that OMO does not provide. They are omitted instead of shipping dead controls.
- The product owner rejected the centered profile stack, then the boxed profile-card variant, then asked for the X/Instagram-style banner header to be simplified into a more familiar, natural layout. The profile is now a compact identity block on the open page with no banner placeholder, an Edit action in the identity row, inline counts, one Wrapped row, and Your music shelves. It no longer relies on the profile-specific R-30 override.

## Color tokens

Tokens live in `apps/frontend/app/globals.css`. Components use Tailwind theme colors (`bg-bg`, `bg-surface`, `text-ink`, `text-ink-secondary`, `text-ink-tertiary`, `border-line`, `bg-glass`) and shared glass classes instead of hardcoded colors. The only dynamic colors are the cover-derived ambient orbs.

| Token | Dark | Light |
| --- | --- | --- |
| background | `#070707` | `#F4F4F4` |
| background secondary | `#0E0E0E` | `#ECECEC` |
| surface | `#141414` | `#FFFFFF` |
| elevated | `#1C1C1C` | `#FFFFFF` |
| primary text | `#FFFFFF` | `#111111` |
| secondary text | `#D2D2D2` | `#444444` |
| tertiary text | `#B8B8B8` | `#606060` |
| divider | `#2E2E2E` | `#DBDBDB` |
| glass | white 12 percent | white 70 percent |
| glass strong | white 20 percent | white 86 percent |
| glass active | white 24 percent | white 90 percent |
| glass active hover | white 32 percent | white 95 percent |
| glass button hover | white 20 percent | white 80 percent |
| border separator | white 16 percent | black 10 percent |
| border strong | white 30 percent | black 16 percent |
| shadow alpha | 20 percent | 10 percent |
| shadow soft alpha | 10 percent | 5 percent |
| blur | 28px default | 28px default |

Buttons, pills, and glass panels use transparent borders plus layered soft shadows and inset highlights instead of visible outlines. Dividers, input error states, and layout separators keep the separator token. Text contrast stays at or above WCAG AA in both themes; tertiary is reserved for captions and metadata.

## Dynamic ambient background

- `components/AmbientBackground.tsx` is mounted behind the app shell after profile creation and inside the full player. It reads the current track artwork through `useMediaUrl`.
- `lib/ambient.ts` samples artwork on a 48px canvas, tunes three distinct colors, caches up to 16 artwork URLs, and falls back to a muted default palette when artwork is missing, remote CORS blocks pixel access, or reduced transparency is enabled.
- Four large blurred orbs drift with GSAP (18 to 25 second yoyo loops). Palette changes crossfade over 1.25 seconds. Theme-specific veils tune orb opacity so text keeps contrast in both light and dark themes.
- The animated orb layer is decorative (`aria-hidden`), respects the Dynamic artwork background setting and preference toggles, and stops drift under the Reduced motion setting or `prefers-reduced-motion`.
- Reduced transparency hides ambient orbs and switches glass surfaces to opaque elevated tokens.
- No static decorative gradients or fake color accents are added. When no song is playing, the muted fallback palette keeps the shell calm without claiming track data.

## Typography and shape

- Typeface: system UI stack (`-apple-system`, `BlinkMacSystemFont`, `SF Pro Text`, `SF Pro Display`) first, with a bundled Inter variable fallback (`apps/frontend/app/fonts/inter-variable-latin.woff2`, `--font-omo` via `next/font/local`) and `Helvetica Neue`, `Arial` after it. System fonts keep native desktop and mobile rendering; Inter guarantees metrics where SF Pro is not installed.
- Screen title: 30 to 32px, bold, tight tracking (-0.03em).
- Section title: 20 to 22px, bold, tight tracking (-0.02em).
- Track and card title: 14 to 15px semibold. Metadata: 12 to 13px secondary or tertiary.
- Radical hierarchy comes from size and weight, not uppercase tracked labels.
- Radii: small 10px, medium 14px, large 20px, xl 26px, sheet 30px. Pills are reserved for buttons, segmented tabs, and floating bars.
- Spacing follows a 4px base with 16 to 20px screen gutters and 28 to 32px between sections.
- Touch targets are at least 44px. Primary controls use 48 to 68px.

## Glass rules

- `.glass` is the normal panel: translucent fill, soft shadow, inset highlight, backdrop blur.
- `.glass-strong` is for floating layers: mini player, floating tab bar, sheets, and dialogs.
- `.glass-button` is for secondary buttons and icon buttons: translucent fill, blur, shadow-sm, no visible border.
- `.glass-active` is for selected or primary controls: stronger translucent fill, blur, layered shadow-md style depth, no solid ink pill.
- The bottom tab bar is a detached pill floating above the safe-area inset, not a full-width dock. Its active tab uses `.glass-active` with readable neutral text instead of a solid monochrome pill.
- Reduced transparency swaps glass and buttons for opaque elevated surfaces and removes blur, shadows, and ambient orbs.
- Blur radius comes from user settings. Motion is disabled by `prefers-reduced-motion` and by the reduced-motion setting.

## Motion rules

- `lib/motion.ts` owns reduced-motion hooks (`useMotionReduced`, `prefersReducedMotion`, `motionIsReduced`) and viewport reveal (`useMotionReveal`). New motion uses GSAP and checks these helpers instead of duplicating media query logic.
- Route changes slide directionally in `OmoApp.tsx`: forward from the right, back from the left, replace fades. Only the incoming pane is interactive; the outgoing pane is inert and `aria-hidden`. Reduced motion swaps panes immediately.
- Primary navigation and segmented tabs use a measured glass indicator; when a control's own backdrop layer sits under text, active glass styling is applied directly on the item instead of overlaying another backdrop-filter layer.
- Full player opening fades and lifts the stage; closing scales and moves toward the visible mini player surface. The song title collapses smoothly with panel scroll using a spacer so content does not jump. Reduced motion disables all of these transforms.
- Lyrics load through a shared cached loader prefetched when the track changes, so the lyrics page opens without a network delay. The page uses a translucent veil over the cover-driven ambient background instead of an opaque panel. The active line is larger, scaled from the left, and eases smoothly between states with opacity; word karaoke changes opacity only. No per-character animation, blur, lift, background highlight, or sheen is applied. Motion respects reduced motion and the local lyrics preferences.
- Every motion effect must preserve keyboard focus visibility, 44px targets, and readable contrast while moving.

## Shared components

Shared primitives live in `apps/frontend/components/ui.tsx`.

- `GlassCard`, `GlassList`, `GlassButton`, `IconButton`, `TextInput`, `Toggle`, `SliderRow`.
- `ScreenHeader`, `SectionHeader`, `SegmentedTabs`.
- `EmptyState`, `LoadingState`, `ErrorState`.
- `Artwork`, `MediaArtwork`, `Avatar`, `useMediaUrl`. Remote artwork tries higher-resolution renditions first and falls back through known valid YouTube thumbnail sizes before showing the icon fallback.
- `Sheet`, `ConfirmDialog`, `ToastHost` (bottom-anchored on mobile, top on desktop).
- `cards.tsx`: `CatalogCard`, `PlaylistCover`.
- `AmbientBackground.tsx`: cover-driven animated ambient layer shared by shell and player.

## Screen layouts

- Splash and onboarding: centered, large OMO logo on the calm ambient field with a one-shot entrance (scale, fade, slight settle), a thin loading line, and a short status message. Reduced motion shows the logo and progress statically. New profiles move through five onboarding pages with a shared progress header, back control, and glass controls: Welcome, Music taste (genre multi-select over a full-screen drifting cover-card backdrop with a pause control), Appearance (theme, ambient artwork, reduced motion, reduced transparency), Local files (multi-file audio import with per-file progress), and Ready (setup summary). The final page is the existing local username profile form with non-secure notice; existing profiles skip onboarding and open Home.
- Home: "Listen Now" title and greeting, direct search field that opens Search with the query, then a rich but tidy layout of card rails and sections. Shelves include: For you (horizontal SongCard rail with active playing ring), Recently played, Your playlists, Local music, Discover (remote songs/albums/artists), and a direct Songs list. Each shelf uses the same 10:9 card frame, gap, and outer padding so cards align under every section heading: 20px radius, full-bleed artwork, dark bottom gradient, bold truncated title, pale subtitle ("Local"/"Song"), and centered music-note fallback icon. Loading, empty, and error states are preserved per section. The direct Songs list below uses GlassList with row-level play controls.
- Search: title, search field, two-column category tiles for Songs, Albums, Artists, Playlists that set the filter and focus the field, recent search history with remove and clear, segmented filter tabs, results grouped into songs, videos, then more results, with songs always first. Supports prefilled queries from Home.
- Library: title, segmented pill tabs for Liked, Playlists, Local, History, summary panel, content lists and grid, create playlist sheet, clear history confirmation.
- Profile: narrow 920px canvas. Compact identity block on the open page: optional 16:6 banner only when set (no placeholder art), circular avatar (`h-16` phone, `h-20` from `sm`), display name, handle, Edit action, optional bio, and inline stat counts (Liked, Playlists, Local, Plays). A single OMO Wrapped row with total listening time and play count follows, then Your music shelves (playlists, top artists, liked songs) or an empty state. Sign out and reset with its confirmation dialog and local-profile notice sits at the bottom of Settings, not on Profile.
- Full player: square cover artwork sized from the available stage height over the animated ambient stage, top close and queue actions, song title that collapses smoothly on panel scroll, artist and album, like and add actions, progress slider with elapsed and remaining time, transport row, lyrics button, queue and options tools, Up Next pill, options sheet for speed, sleep timer, playlist and audio effects, and a 3D lyrics flip. Closing animates toward the visible mini player; reduced motion clears transforms immediately. Controls fit within a scrollable lower area on short screens.
- Queue sheet: full-height glass sheet with title and close only. One Now playing card with artwork, title, artist, a small equalizer that animates only while playing (static when paused, stops under reduced motion), and play/pause. Up next section header shows the count with quiet Shuffle and Clear text actions instead of extra floating icon buttons. Upcoming rows show artwork, title, artist, duration, a 44px drag handle, and swipe right to reveal remove, plus Delete key removal, auto-scroll to the current track, an empty state, and a nothing-up-next state.
- Mini player: floating rounded glass bar with artwork, title, artist, play or pause, next, and a thin progress line. It is also the target surface for the full-player minimize transition.
- Tab bar: floating glass pill with four labeled icon tabs (Home, Search, Library, Profile), 56px targets, animated GSAP active glass indicator, no dead destinations.
- Settings, audio effects, storage, backup, history, local music, playlist detail, album, artist, and remote playlist screens follow the same header, glass list, and sheet patterns. Appearance copy names glass blur, ambient background, reduced transparency, and reduced motion accurately.
- OMO Wrapped keeps its 8-page story, range selectors, theme toggle, export, and share controls with the updated shell. Page footers read "OMO · Local music" without the old monochrome claim.

## Copy rules

- Labels and headings state what the screen or control is. Remove explanatory filler paragraphs and helper copy unless the text carries a validation rule, capability limit, data warning, or confirmation.
- Keep honesty copy concise: local profile is not secure authentication, remote streams can fail, audio effects apply to local files only, and backup/restore overwrites current data.
- No em dashes, buzzwords, fabricated metrics, or promises the runtime cannot keep.
- Empty states use a short title and at most one essential action; descriptive paragraphs are optional.
- Dialogs confirm destructive actions with concrete consequences and explicit button labels.

## Accessibility and content rules

- Every control has an accessible name, visible focus ring, hover and active state, and a real effect.
- Icons are Font Awesome solid glyphs chosen for their meaning; base icon CSS lives in the `base` cascade layer so Tailwind size utilities win, and icon-only buttons carry `aria-label` and `title`.
- Images have meaningful `alt`, alternate text for decorative backdrops, and intrinsic dimensions or aspect ratio.
- The viewport allows zoom.
- No em dashes, buzzwords, fake statistics, fake people, or placeholder features in user-facing copy.
- Every data surface carries loading, empty, and error states where data is fetched or stored.

## Verification

Frontend typecheck, lint, tests, and static export run in GitHub Actions. Visual and click-through evidence is recorded from a real runtime or CI artifact; code inspection alone is never reported as a click-through pass.
