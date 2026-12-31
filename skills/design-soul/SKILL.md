---
name: design-soul
description: "Active discipline for UI craft, accessibility, and design tokens — maintains DESIGN.md using Modern Web Guidance practices (CSS cascade layers, semantic tokens, color-scheme + Forced Colors Mode, contrast, native dialog/popover/details primitives, container queries, 100dvh, safe-area insets, touch targets) and prevents raw hex or layout drift. Triggers: design system, DESIGN.md, UI design, styling, tokens, theme, dark mode, accessibility, mobile layout, PWA layout, anti-patterns."
---

# Keel Solo — Design Soul (`DESIGN.md`)

An **active discipline** for UI-facing apps (web, React, Next.js, Astro, PWA):
keep visual principles, token roles, and modern web ergonomics in `DESIGN.md`
so every page you or an agent builds feels like one coherent product instead
of stitched-together snippets.

*Why: naming semantic roles (like `--color-surface` and `--color-danger`) and
reusing native browser primitives stops random hex colors, broken mobile viewports,
and inaccessible custom widgets from creeping in.*

## Step 1: Read `DESIGN.md` & link the real token file

Read the doc with `kind: "design"` in `.agents/context/config.json` (if missing
on a UI-facing repo, ask before creating `DESIGN.md` and registering it).

Keep **exact color/spacing values inside code** (for example,
`src/styles/tokens.css`, Tailwind `@theme`, or `tokens.json`) — `DESIGN.md`
explains **roles, rules, and anti-patterns**, not duplicated hex tables.

## Step 2: Check modern web & PWA standards

Apply these current platform defaults when authoring or reviewing UI rules:

- **CSS cascade & tokens:** declare explicit `@layer` order (e.g.,
  `@layer reset, tokens, base, components, utilities;`) and prefer `:where()`
  for low-specificity defaults instead of aggressive global `*` resets. Organize
  tokens from **literal palette** -> **semantic roles**.
- **Color, themes & contrast:** pair `color-scheme: light dark` with
  `prefers-color-scheme`; support **Forced Colors Mode**
  (`@media (forced-colors: active)` — never rely on `box-shadow` alone for
  borders, focus rings, or selected state). Hit at least **`4.5:1`** contrast
  for body text and **`3:1`** for UI boundaries/icons, always pairing color cues
  with text or icons. Use `color-mix(in oklab, ...)` for dynamic tints (avoid
  `in oklch` when mixing with neutrals, which shifts hue unpredictably).
- **Native HTML primitives first:** use native `<dialog>` (`.showModal()`,
  `<form method="dialog">`, `closedby="any"`), `[popover]`,
  `<details>`/`<summary>` (grouped with `name` when accordion-like), `inert`
  for background lockouts, and real `<button>` (actions) vs `<a>` (navigation).
  Set explicit `width`/`height` on images and `fetchpriority="high"` on the
  main LCP image.
- **Responsive & PWA ergonomics:** use `@container` queries for reusable
  components and `@media` for `pointer: coarse` (**`44×44px`** touch targets vs
  **`24×24px`** desktop baseline) and `prefers-reduced-motion`. Use **`100dvh`**
  instead of `100vh` so mobile browser bars do not clip bottom controls. Pair
  `env(safe-area-inset-*)` padding with `scroll-padding-top` /
  `scroll-padding-bottom` so sticky headers never hide focused inputs. Keep
  layouts overflow-free down to **`320px`** without `overflow-x: hidden` on
  `html`/`body`; use `text-wrap: balance` on headings and `text-wrap: pretty` on
  body copy.
- **Resilient states & browser policy:** design explicit **loading**, **empty**,
  **error**, and **offline** states for every data view. Record an optional
  one-line **Browser Support Policy** if targeting older browsers.

## Step 3: `DESIGN.md` structure (update inline)

```markdown
# <Project Name> — Design Soul

## Token Source of Truth
- Link code token file (`src/styles/tokens.css`, Tailwind `@theme`, etc.); literal -> semantic tiers; explicit `@layer` order + `:where()` defaults.

## Aesthetic Thesis
- 2–3 crisp principles for tone, density, and hierarchy.

## Semantic Token Usage Rules
- Roles for surface/text/border/accent/danger, `color-scheme` + `prefers-color-scheme`, Forced Colors Mode, `4.5:1` / `3:1` contrast + non-color cues, `color-mix(in oklab, ...)`.

## Component Primitives & Recipes
- Shared primitives callers must reuse; native `<dialog>`, `[popover]`, `<details>`/`<summary>`, `inert`, `<button>` vs `<a>`, `width`/`height` + `fetchpriority="high"` on LCP images.

## Interaction & Accessibility Contracts
- `@container` + `@media (pointer: coarse)` (`44×44px` / `24×24px`), `100dvh`, `env(safe-area-inset-*)` + `scroll-padding-*`, overflow-free `320px` (no `overflow-x: hidden` on `html`/`body`), `text-wrap: balance`/`pretty`, reduced motion, loading/empty/error/offline states, optional Browser Support Policy.

## Anti-Patterns (Do Not Ship)
- No raw hex outside tokens, no `100vh` clipping, no global `*` resets, no `overflow-x: hidden` on `html`/`body`, no `box-shadow`-only borders/state, no JS modal/popover re-inventions, no `in oklch` color-mix with neutrals.

## Decisions
- 3-part ADR-lite entries (`Context`, `Decision`, `Why`) for debated visual trade-offs.
```

## Step 4: Optional mechanical guardrails

Offer to add `no-raw-hex-in-ui` (excluding the token file) and
`no-100vh-mobile-clipping` to `.agents/context/drift-registry.json`, confirm,
then run:

```bash
node .agents/context/keel.mjs check
```

## Completion criteria

- `DESIGN.md` links the real token file without duplicating raw palettes.
- Modern web/PWA defaults and anti-patterns are clear and plain-English.
- Any new `forbiddenPatterns` rule excludes the token file and passed `keel.mjs check`.
