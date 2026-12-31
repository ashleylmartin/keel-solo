# App Shapes, Personal Hosting & Hardened Data Layer Guide

Loaded by `setup` on greenfield or undecided personal repos. Explains framework,
hosting, and storage choices in plain English — with a 1-line "why" behind each
boundary — so solo builders start on solid ground.

---

## 1. Plain-English Framework Guide

First clear up two common myths:
- **React** is the UI engine (components and state), not a standalone app. You
  pair it with a wrapper such as **Vite** or **Next.js**.
- **PWA (Progressive Web App)** is an add-on capability layer (manifest, icons,
  mobile-safe layout, optional service worker) on top of **either** Vite + React
  or Next.js — not a separate framework.

| App Shape | Plain-English Summary | Best When | Watch-Out |
|---|---|---|---|
| **Vite + React** | Browser-only React SPA, no server runtime. | Local-first tools, personal dashboards, client-safe BaaS (with rules/RLS), simple PWAs. | Never put secret API/AI keys in browser code; weaker SEO. |
| **Next.js** | Full-stack React (UI + API routes + Server Actions + SEO). | Server-only DB keys, paid AI APIs (Gemini/OpenAI/Anthropic), login sessions, public SEO pages. | Keep server/data/AI SDKs out of client components via hard seams. |
| **+ PWA Layer** | Add-on manifest, touch rules, optional service worker. | Installable desktop/tablet/iOS/Android personal apps. | Don't blindly cache private mutations; use `100dvh` instead of `100vh`. |
| **Astro** | Fast static/content site + optional React islands. | Blogs, notes sites, portfolios, documentation. | Overkill in reverse for heavily stateful apps. |
| **Node / Python CLI** | Local script or terminal tool with zero web host. | Automations, data utilities, personal AI command-line helpers. | Still isolate API/storage adapters and keep keys in `.env` (never committed). |

> **Why keep secrets on the server?** Anything bundled into browser JavaScript
> can be opened and copied in DevTools. Put private DB keys and AI API keys
> (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
> `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`) strictly on the server — never
> inside `NEXT_PUBLIC_` or `VITE_` variables.

---

## 2. Personal Free-Tier Hosting Matrix

| Host | Great Fit For | Watch-Out |
|---|---|---|
| **Vercel** | Next.js, Vite + React, small serverless API routes. | Watch function timeouts on slow AI calls; set env vars in dashboard matching `.env.example`. |
| **Cloudflare Pages / Workers** | Fast static sites, Astro, Vite + React, lightweight edge APIs. | Edge runtime doesn't support every Node-native package (`better-sqlite3`, `fs`). |
| **Firebase** | Vite + React + Auth + Firestore + Hosting in one place. | Always write and test Firestore Security Rules before shipping public links. |
| **Local-only** | Personal scripts, CLIs, SQLite desktop helpers, prototypes. | Zero hosting bills; back up important local DB files outside `node_modules/`. |

---

## 3. Hardened Data Seam Options (`src/data/`)

Put every external database or storage call behind one folder (`src/data/` or
`src/server/data/`). *Why: swapping providers later or renaming a column edits
one folder instead of breaking every UI screen.*

- **SQLite / local-first** (`node:sqlite`, `better-sqlite3`, IndexedDB,
  `localStorage`) — simplest zero-account starting point; keep read/write
  helpers inside `src/data/` so migrating to Postgres later is a one-folder swap.
- **Supabase** (`@supabase/supabase-js`) — wrap `supabase.from(...)` inside
  `src/data/`; enable **Row Level Security (RLS)** on every table before
  exposing a public URL; keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-only.
- **Firebase** (`firebase/firestore`, `firebase-admin`) — keep SDK calls inside
  `src/data/`; write and verify Firestore security rules before shipping;
  keep Admin credentials server-only.
- **Neon / PostgreSQL** (`@neondatabase/serverless`, `pg`, `drizzle-orm`,
  `prisma`) — server-only `DATABASE_URL`, parameterized queries only, tracked
  migrations, all queries isolated inside `src/data/`.
- **Undecided yet / in-memory fake** — start behind `src/data/` with a tiny
  sample-data adapter so UI work moves fast right away and swapping in a real
  database later touches one folder.

---

## 4. Tailored Starter Scaffolding

### First ADR-lite entry in `ARCHITECTURE.md`

```markdown
### App shape, hosting, and data layer — <YYYY-MM-DD>
- **Context:** Initial project setup for <one-line app goal>.
- **Decision:** Use <App Shape> (+ PWA: <yes|no>) hosted on <Host>, with <Data Source> behind `src/data/`.
- **Why:** <1–2 plain-English sentences explaining why this keeps keys safe and UI decoupled from storage.>
```

### Multi-device / PWA rules for `DESIGN.md`

Seed these under `## Interaction & Accessibility Contracts` when UI/PWA is chosen:
- Use container queries (`@container`) for component layouts and `@media` for `pointer: coarse` (`44×44px` touch targets vs `24×24px` desktop baseline), `prefers-color-scheme` (paired with `color-scheme`), and `prefers-reduced-motion`.
- Use `100dvh` instead of `100vh` so mobile browser chrome does not clip layouts.
- Pair `env(safe-area-inset-*)` padding with `scroll-padding-top`/`scroll-padding-bottom` so sticky bars never hide focused inputs.
- Keep layouts overflow-free down to `320px` without `overflow-x: hidden` on `html`/`body`; use `text-wrap: balance` on headings and `text-wrap: pretty` on body copy.
- Prefer native `<dialog>`, `[popover]`, and `<details>` primitives, maintain `4.5:1` text / `3:1` UI contrast with non-color state cues, and support Forced Colors Mode.
- Define explicit loading, empty, error, and offline states for every data view.

### Stack `neverStage` additions
- **Next.js:** `.next/`, `.env`, `.env.local`, `.npmrc` (keep `.env.example` tracked)
- **Vite / Astro:** `dist/`, `.env`, `.env.local`, `.npmrc` (keep `.env.example` tracked)
- **CLI / Python:** `.env`, `.env.local`, `__pycache__/`, `.venv/`, `*.sqlite-journal`

---

## 5. One-Click Starter `drift-registry.json` Guardrails

Glob syntax uses `*`, `**`, and `?` without `{a,b}` braces — list separate
entries in each array.

### Hardened data seam (`seamBoundaries`)

```json
{
  "name": "ui-no-direct-data",
  "from": ["src/components/**", "src/ui/**"],
  "forbid": ["src/data", "src/db", "src/server", "@supabase/supabase-js", "firebase/firestore", "@neondatabase/serverless", "pg", "drizzle-orm", "@prisma/client", "better-sqlite3"],
  "allow": [],
  "reason": "Route UI data access through src/services/ or src/server/ instead of importing databases or data SDKs directly."
}
```

### Block secrets & AI keys in browser env vars (`forbiddenPatterns`)

```json
{
  "name": "no-public-secret-env",
  "files": ["src/**/*.ts", "src/**/*.tsx", "src/**/*.js", "src/**/*.jsx", ".env.example"],
  "exclude": [],
  "pattern": "(?:NEXT_PUBLIC|VITE)_[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY|DATABASE_URL|API_KEY|GEMINI|OPENAI|ANTHROPIC|SUPABASE_SERVICE|FIREBASE_PRIVATE)",
  "reason": "Keep database, auth, and AI API keys server-only — browser bundles are public."
}
```

### Block raw hex colors outside token file (`forbiddenPatterns`)

```json
{
  "name": "no-raw-hex-in-ui",
  "files": ["src/**/*.tsx", "src/**/*.jsx", "src/**/*.css"],
  "exclude": ["src/styles/tokens.css"],
  "pattern": "#[0-9a-fA-F]{3,8}\\b",
  "reason": "Use semantic tokens from src/styles/tokens.css instead of raw hex colors."
}
```

### Block `100vh` mobile viewport clipping (`forbiddenPatterns`, PWA / multi-device)

```json
{
  "name": "no-100vh-mobile-clipping",
  "files": ["src/**/*.css", "src/**/*.tsx", "src/**/*.jsx"],
  "exclude": [],
  "pattern": "\\b100vh\\b",
  "reason": "Use 100dvh instead of 100vh so mobile Safari/Chrome address bars do not clip layouts."
}
```
