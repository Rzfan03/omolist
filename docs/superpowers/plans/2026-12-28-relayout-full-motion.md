# OMO relayout and full motion plan

Date: 2026-12-28
Status: Design pass implemented in working tree; awaiting user approval before commit, push, or CI

## Intent

Fix the cramped fixed-width shell shown in the audit screenshot and make every open, close, tab, list, control, and page transition feel like one continuous glass interface. The layout must stop pretending to be a 440 px phone inside a desktop window, and overlays must never cover content the user is reading.

## Direction (skill check)

- Product: local-first music app, glass on cover-derived ambient color, personal and quiet, not a marketing site.
- Energy 2 / Rhythm 2 / Motion 2: confident artwork, clear headings, grouped surfaces, then purposeful motion.
- Antislop: no generic purple gradients, no fake metrics, no uppercase tracked eyebrow chips, no ornamental blobs outside the real cover palette, no motion that hides state or blocks input. Every control keeps a real action, focus ring, 44 px target, and readable contrast. Full glassmorphism is an explicit product owner override of R-10 and the layout follows the owner's reference direction rather than cloning a product. The centered profile card was explicitly rejected and replaced with an editorial layout.
- Accessibility: reduced motion and system `prefers-reduced-motion` snap transitions; reduced transparency swaps to opaque surfaces; keyboard focus stays visible on moving panes; outgoing pane is `inert` and `aria-hidden`.
- Mobile is a different layout, not a shrink: desktop gets a sidebar rail and multi-column content; tablet gets flexible grids; phone gets a bottom dock that sits outside the scroll region.
- Copy: concise and functional. Explanatory filler and repeated helper paragraphs removed across screens; validation, capability limits, confirmations, honesty notices, and license facts retained.

## Layout architecture

1. Root shell in `components/OmoApp.tsx`
   - Full viewport ambient stage, no fixed 440 px column, no side borders.
   - Mobile/tablet: flex column, scrollable main (`flex-1 min-h-0`), then a bottom dock sibling holding `MiniPlayer` and the glass tab bar. Because the dock is outside the scroll area it can never cover page content.
   - Desktop (`lg`): two-column grid `280px minmax(0,1fr)`. Sidebar contains OMO mark, primary nav, and mini player. No bottom overlay.
   - Main routes render inside a centered `Page` wrapper with consistent horizontal padding and max width.
   - Auth and splash also use the full ambient stage instead of a floating panel.
2. Shared `Page` primitive in `components/ui.tsx`
   - `width="default"` (max 1200 px), `"narrow"` (max 920 px), `"wide"` (max 1360 px); responsive padding `px-4 sm:px-6 lg:px-8`; safe-area top on mobile.
   - `EmptyState.description` is optional so non-essential empty-state paragraphs can be dropped.
   - `SegmentedTabs` applies active glass styling directly on the selected button so an overlay backdrop-filter never hides the selected label.
3. Page-by-page relayout
   - Home: direct search field under the header, hero card, responsive shelves; horizontal rails on phone, grids on wide screens where clearer. The customize sheet reorders sections by drag.
   - Search: browse tiles 2 / 4 columns, results with filter tabs, recent searches, prefilled queries from Home, and first-paint loading for seeded queries.
   - Library: sidebar sections + main tab content on `lg`, active row uses glass/ink fill, recent plays rail, grids 2 / 3 / 4 columns.
   - Profile: 920px canvas, X/Instagram-style header: full-width rounded banner, overlapping avatar bottom-left, icon-only Edit profile button right, left-aligned identity and bio, compact top-track pill, inline stats row, slim Wrapped row. Below, showcase column plus 300px actions column on `lg`; single column on mobile.
   - Profile rejected variants: centered stacked card (owner screenshot) and boxed sticky-sidebar card (second pass). Do not reintroduce them.
   - Playlist detail, album, artist, remote playlist, local music, history: narrow/medium canvases with richer artwork sizing and responsive rows.
   - Settings hub: grouped layout; subpages narrower; storage/backup cards use two columns at `md+` when content is independent.
   - Wrapped: stage and controls side by side on `lg`; page changes slide directionally with GSAP.
   - Full player: mobile vertical; `lg` two-column stage (cover/lyrics flip) and control panel, max width 1180 px. Song title collapses on panel scroll; closing animates toward the visible mini player.
   - Auth: two-column brand + form on `lg`.
4. Every screen uses `Page`; no page keeps raw `px-4` at root.

## Motion architecture

- Shared helpers in `lib/motion.ts`: `useMotionReduced`, `prefersReducedMotion`, `motionIsReduced`, `useMotionReveal`, `useIsomorphicLayoutEffect`.
- Global CSS in `globals.css`: glass surface transitions, `.omo-lift` hover/active, `.omo-playing-art` pulse for playing artwork, range thumb/track transitions, focus transitions. Reduced motion kills them via existing attribute and media rules.
- Store in `lib/store.ts`: `routeDirection: "forward" | "back" | "replace"`, `routeKey: number`.
  - `navigate` -> forward, increment key.
  - `switchTab` -> forward/back based on tab order `home < search < library < profile`; increment key; reset history.
  - `back` -> back, increment key.
  - profile create/reset -> replace, increment key.
- Directional page transitions in `OmoApp.tsx`:
  - Keep at most two mounted route panes so exiting screens keep their live state.
  - Old pane becomes an absolute inert layer and slides out opposite the incoming direction; new pane enters from the right for forward and from the left for back, with a short opacity ramp.
  - On transition start, scroll resets to top. Rapid navigation replaces the pending pane cleanly by killing tweens and clearing transforms. Reduced motion swaps immediately.
- Open/close and micro motion:
  - `Sheet`: GSAP scrim/panel enter and exit; footer/safe area handled.
  - `Toast`: enter/exit with retained toast host state.
  - `SegmentedTabs`: active tab styling is direct glass, no hidden overlay.
  - `PrimaryNav`: measured GSAP glass indicator (sidebar and dock).
  - `Toggle`, `GlassButton`, `IconButton`, cards, list rows: press/lift/reveal motion.
  - Swipe rows keep drag/swipe and snap back.
  - Lyrics: GSAP line highlight scale/opacity, smooth scrollTop, word karaoke emphasis, initial line stagger; respects `reducedMotion`, `lyricsAnimationIntensity`, font/opacity/position settings and `active`.
  - Wrapped page switch: directional GSAP slide/fade per page index.
  - Full player: open fade/lift, minimize toward mini player, 3D cover/lyrics flip, track meta change, scroll-collapsing title with spacer. All skipped or snapped under reduced motion.

## Copy pass

- Removed header subtitles, section descriptions, toggle/slider helpers, and filler paragraphs across Auth, Home, Library, Local music, Playlist detail, Profile, Edit profile, History, Wrapped, Album/Playlist details, Queue, Playlist picker, Lyrics, Search, Settings, About, Audio effects, Backup, Storage, and shell splash/sidebar.
- Kept and shortened functional or honesty copy: username rules, local identity warning, playback errors, provider limitations, audio capabilities/effects propagation, backup schema and overwrite confirmation, reset consequences, license and attribution notices.

## Verification strategy (CI-only)

- No local build/test/lint/export. Review TS/JSX manually for imports, hooks dependencies, unused variables, className validity, and JSX balance. Read-only greps verify no `faSpinner`, `animate-spin`, `animate-pulse`, stray em dashes, or `dvh` outside `globals.css` fallbacks.
- After user approves designs: commit, push, run GitHub Actions (`android-ci.yml`), fix real failures, then update `PROJECT_PROGRESS.md` and delivery notes with actual workflow results.
- Manual design review will check: no overlay covers content at 360, 430, 768, 1024, 1440 widths; focus rings visible; reduced motion snaps; reduced transparency opaque.
- The last completed CI run `52273140916` passed Rust and frontend typecheck and failed lint on an unescaped quote in `SearchScreen.tsx` (now rewritten inside an expression). No run exists for the current working tree.

## File ownership

- `apps/frontend/lib/store.ts` - route direction/key; transitions.
- `apps/frontend/lib/motion.ts` - reduced-motion hook, shared animation helpers.
- `apps/frontend/app/globals.css` - motion CSS, playing art, scrollbars, ambient full-stage.
- `apps/frontend/components/OmoApp.tsx` - shell, sidebar, dock, directional page stage.
- `apps/frontend/components/ui.tsx` - `Page`, `SegmentedTabs`, toast, sheet polish, controls.
- `apps/frontend/components/FullPlayer.tsx` - responsive player layout, scroll-collapsing title, minimize transition.
- `apps/frontend/components/LyricsView.tsx` - GSAP lyrics.
- `apps/frontend/components/QueueSheet.tsx`, `PlaylistPicker.tsx`, `MiniPlayer.tsx`, `cards.tsx`, `SongRow.tsx` - row/control motion and dock fit.
- Every `features/**` screen - `Page` wrapper, responsive layout, copy trim.
- `docs/DESIGN.md` - motion, layout, and copy spec update.
