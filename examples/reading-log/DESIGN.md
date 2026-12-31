# Reading Log — Design Soul

## Token Source of Truth
- `src/styles/tokens.css` (literal palette -> semantic roles). Declare explicit cascade order (`@layer reset, tokens, base, components, utilities;`) and prefer `:where()` defaults over global `*` resets.

## Aesthetic Thesis
- **Warm paper-calm:** generous reading measure (`60–68ch`), quiet chrome, ink-forward typography so `Highlight` passages stand out naturally.
- **Instant capture:** adding a `Book` or `Highlight` works one-handed on a phone without modal clutter.

## Semantic Token Usage Rules
- Use semantic tokens (`--color-canvas`, `--color-surface`, `--color-ink`, `--color-muted`, `--color-accent`, `--color-danger`) — zero raw hex outside `src/styles/tokens.css`.
- Pair `color-scheme: light dark` with `prefers-color-scheme` and support Forced Colors Mode (`@media (forced-colors: active)` — never rely on `box-shadow` alone for borders or focus state).
- Maintain at least `4.5:1` body text contrast and `3:1` UI boundary contrast; pair status colors with text/icon labels.
- Derive tinted highlights and hover states via `color-mix(in oklab, ...)` (avoid `in oklch` with neutrals).

## Component Primitives & Recipes
- Reuse shared `BookCard`, `HighlightRow`, and `NoteComposer` components.
- Prefer native `<dialog>` (`.showModal()`, `<form method="dialog">`, `closedby="any"`), `[popover]` quick-filter menus, `<details>`/`<summary>` chapter accordions, `inert` background lockouts, and real `<button>` vs `<a>` semantics.
- Set explicit `width`/`height` on book cover images and `fetchpriority="high"` on the active `Book` cover LCP image.

## Interaction & Accessibility Contracts
- Use `@container` queries on `BookCard` and `@media (pointer: coarse)` (`44×44px` touch targets vs `24×24px` desktop baseline) plus `prefers-reduced-motion`.
- Use `100dvh` instead of `100vh` so mobile browser bars never clip bottom capture controls.
- Pair `env(safe-area-inset-*)` padding with `scroll-padding-top` and `scroll-padding-bottom` so sticky bars never cover focused inputs.
- Keep layouts overflow-free down to `320px` without `overflow-x: hidden` on `html`/`body`; use `text-wrap: balance` on headings and `text-wrap: pretty` on `ReadingNote` prose.
- Provide explicit loading, empty, error (with retry), and offline states for every library view.
- Browser Support Policy: Evergreen Chromium, Safari (iOS/macOS), and Firefox (last 2 major versions).

## Anti-Patterns (Do Not Ship)
- No raw hex outside `src/styles/tokens.css`, no `100vh` clipping, no global `*` resets, no `overflow-x: hidden` on `html`/`body`, no `box-shadow`-only borders or selected state, no custom JS modal/popover re-inventions, and no `in oklch` color-mix with neutrals.

## Decisions
- Use native `<dialog>` for the quick `Highlight` capture drawer — zero extra bundle weight and built-in keyboard focus trapping and Escape dismissal.
