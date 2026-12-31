---
name: codebase-design
description: "Active discipline for architecture and hardened seams — defines module boundaries, dependency direction, data seams (Supabase, Firebase, Neon/Postgres, SQLite/local-first), auth seams (local-first default, Supabase Auth, Firebase Auth, Clerk, Better Auth), AI API seams (src/ai/ with server-only keys and spend caps), and contract tests in ARCHITECTURE.md. Triggers: architecture, module seam, data seam, auth seam, AI seam, folder structure, refactor, database adapter, LLM wrapper, ARCHITECTURE.md, contract test."
---

# Keel Solo — Codebase Design (`ARCHITECTURE.md`)

An **active discipline**: keep module boundaries hard in `ARCHITECTURE.md` the
moment a new integration, folder layer, or security boundary appears. Every
new **seam** gets a 1–2 sentence plain-English *"why"* so solo builders grow
real architecture instincts as they build.

## Step 1: Read `ARCHITECTURE.md` & locate the seam

Read the doc with `kind: "architecture"` in `.agents/context/config.json` (if
missing, ask before creating `ARCHITECTURE.md` and registering it).

A **seam** is simply one folder or module that wraps an outside system so the
rest of your app never touches that vendor's SDK directly.

## Step 2: Apply the four hardened seam disciplines

### 1. Hardening the Data Seam (`src/data/`)
- Keep every database or storage call inside `src/data/` (or `src/server/data/`).
  *Why: swapping providers later or renaming a column edits one folder instead
  of breaking every screen.*
- Match the chosen backend:
  - **SQLite / local-first** (`node:sqlite`, `better-sqlite3`, IndexedDB, `localStorage`): wrap reads/writes in typed repository functions so upgrading to Postgres later is a one-folder swap.
  - **Supabase** (`@supabase/supabase-js`): wrap `supabase.from(...)`; enable **Row Level Security (RLS)** on every table before sharing a public URL; keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-only.
  - **Firebase** (`firebase/firestore`, `firebase-admin`): isolate SDK calls; write and test Firestore Security Rules checking `request.auth.uid`; keep Admin credentials server-only.
  - **Neon / PostgreSQL** (`@neondatabase/serverless`, `pg`, `drizzle-orm`, `prisma`): server-only `DATABASE_URL`, parameterized queries only, tracked migrations.
- **Honest failures:** translate raw DB errors into explicit domain results or
  errors. **Never** silently catch a live database failure and return fake mock
  rows — that hides broken production apps.

### 2. Hardening the Auth Seam
- **Default for solo/local tools:** explicitly record **No login / local-first**
  so no agent adds an unrequested login wall.
- **When users sign in:** pick **Supabase Auth**, **Firebase Auth**, **Clerk**,
  or **Better Auth**. Verify sessions on the server in every API route/Server
  Action, and pair with RLS / security rules.
- **Hard rule:** never roll custom password tables, custom JWT signing, or
  `localStorage` session tokens, and never trust a `userId` sent from the
  browser body. *Why: auth bugs quietly expose private user data; established
  providers handle hashing, rotation, and CSRF safely.*

### 3. Hardening the AI API Seam (`src/ai/`)
- Put every **Gemini** (`@google/genai`), **OpenAI** (`openai`), or
  **Anthropic** (`@anthropic-ai/sdk`) call inside `src/ai/`, invoked only from
  server code or local CLIs.
- **Server-only keys:** `GEMINI_API_KEY`, `OPENAI_API_KEY`, and
  `ANTHROPIC_API_KEY` must never use `NEXT_PUBLIC_` or `VITE_` prefixes.
  *Why: browser bundles are readable by anyone, and a leaked AI key can rack up
  charges in minutes.*
- **Spend & reliability caps:** explicit `maxOutputTokens`, request timeouts,
  capped retries/loops (max 2–3 attempts), and basic rate limiting on public
  endpoints. Validate structured outputs before writing to `src/data/`.
- **Honest errors:** surface a clear retryable error instead of inventing fake
  AI responses when the API fails.

### 4. Testing at the Seam
- Whenever a data, auth, or AI seam's behavior changes, add or update a tiny
  **contract test** (e.g., happy path, bad input / validation rejection,
  upstream error surfaced honestly without fake fallback, unauthorized caller
  blocked) and make sure the test command is in `qualityGate` inside
  `config.json`.

## Step 3: Stop before thrashing

**If a fix fails twice and risks bending a seam** (for example, importing a
database client inside a UI component, disabling RLS, weakening a drift rule,
or putting a private key in a client env var), **stop immediately**. Explain
what broke in plain English, show 2 clean options, and wait for the user's call
before editing a third time.

## Step 4: Record in `ARCHITECTURE.md` & enforce with `drift-guard`

Update the **Module Seams & Contracts** table and append a **3-part ADR-lite**
(`Context`, `Decision`, `Why`) for hard-to-reverse choices.

When a boundary is ready to lock down mechanically, propose matching rules in
`.agents/context/drift-registry.json` (`seamBoundaries` and `forbiddenPatterns`,
using `*`, `**`, `?` without `{a,b}` braces), confirm with the user, and run:

```bash
node .agents/context/keel.mjs check
```

## Completion criteria

- `ARCHITECTURE.md` documents the seam, invariants, adapters, forbidden direct imports, and plain-English *"why"*.
- Data, auth, and AI boundaries keep private keys server-only and fail honestly.
- Relevant seam contract test is noted or updated when behavior changed.
- `keel.mjs check` passed (or failures were reported honestly).
