# Keel Solo

## 1.0.1

### Patch Changes

- Add custom 8-bit lighthouse plugin icon (`assets/icon.png`, `512×512` transparent RGBA PNG) and `.antigravity-plugin/plugin.json` manifest with `logo` and 3 clickable `suggestedPrompts` (while keeping root `plugin.json` strictly Agent Plugins `1.0.0` compliant).

## 1.0.0

### Major Changes

- Initial public release of **Keel Solo** — the personal & indie sibling edition of Keel with distinct `/keel-solo:*` commands so it installs cleanly alongside other plugins.
- Universal **Agent Plugins v1.0** packaging (`plugin.json` + `.claude-plugin/plugin.json`) and **11 self-contained skills**:
  - **Lifecycle (5):** `setup`, `session-start`, `wrap-up`, `doctor`, `help`
  - **Active disciplines (3):** `domain-vocabulary` (`CONTEXT.md`), `codebase-design` (`ARCHITECTURE.md`), `design-soul` (`DESIGN.md`)
  - **Enforcement & primitives (3):** `drift-guard`, `frontier-interview`, `writing-for-agents`
- Zero-dependency offline Node CLI (`scripts/keel.mjs`, Node `>= 18`, built-in `node:*` modules only) supporting `status`, `check`, `doctor`, `lock`, `hook`, `upgrade --plan / --apply`, and `help`.
- Built-in novice-friendly coaching with **plain-English explanations + 1-line "why"** across app shapes (Vite + React, Next.js, Astro, + PWA, Node/Python CLI), free-tier hosting (Vercel, Cloudflare Pages/Workers, Firebase, local-only), hardened **data seams** (Supabase, Firebase, Neon/PostgreSQL, SQLite/local-first), flexible **auth seams** (local-first default, Supabase Auth, Firebase Auth, Clerk, Better Auth), and **AI API safety seams** (`src/ai/` with server-only keys, token/timeout/retry/rate-limit caps).
- Modern Web Guidance defaults baked into `design-soul` and `templates.md` (`@layer`, `:where()`, `color-scheme`, Forced Colors Mode, `4.5:1` / `3:1` contrast, `color-mix(in oklab, ...)`, native `<dialog>`/`[popover]`/`<details>`, `@container`, `100dvh`, `env(safe-area-inset-*)`, `44×44px` touch targets).
- Tracked secret-file protection (`.env`, `.env.*`, `.npmrc` blocked; `.env.example` parity checked locally) and starter `drift-registry.json` guardrails (`ui-no-direct-data`, `ui-no-direct-ai`, `no-public-secret-env`, `no-raw-hex-in-ui`, `no-100vh-mobile-clipping`).
- Complete worked example blueprint at [`examples/reading-log/`](examples/reading-log/README.md) (Next.js + PWA + Supabase + Gemini AI) and custom 8-bit Cozy Sunset Harbor banner (`assets/keel-solo-banner.jpg`).
