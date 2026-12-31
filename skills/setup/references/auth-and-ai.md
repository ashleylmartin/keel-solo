# Flexible Personal Auth & AI API Safety Seam

Loaded by `setup` whenever a personal project stores user accounts/private
data or calls an AI/LLM API. Explains every boundary in plain English with a
quick "why" so indie apps stay safe without enterprise complexity.

---

## 1. Flexible Personal Auth (Q5 — "Do people sign in?")

| Option | Pick it when... | Notes |
|---|---|---|
| **No login / local-first** *(Default for solo tools)* | Only you use it locally or it's a public read-only site/calculator. | Record explicitly in `ARCHITECTURE.md` so no agent adds login walls unprompted. |
| **Supabase Auth** | You already use Supabase Postgres. | Pair with Postgres **Row Level Security (RLS)** so users can only read/write their own rows. |
| **Firebase Auth** | You already use Firebase / Firestore. | Pair with Firestore Security Rules checking `request.auth.uid`. |
| **Clerk** | Fastest polished sign-in UI for Next.js or React apps. | Verify sessions on the server in API routes and Server Actions. |
| **Better Auth** | Self-hosted auth inside your own Postgres/SQLite database. | Great open-source default when you want zero per-user SaaS pricing. |

> **Hard rule (and why):** Never roll custom password tables, custom JWT
> signing, or `localStorage` session tokens. Auth bugs quietly expose user data;
> established providers handle hashing, CSRF, rotation, and edge cases for you.

**Server-side check invariant:** always read user IDs and roles from the
verified server session — never trust a `userId` sent from the browser body or
query string.

---

## 2. AI API & Spend Safety Seam (Q6 — "Does this project call an AI API?")

Whenever an app calls **Gemini** (`@google/genai`), **OpenAI** (`openai`), or
**Anthropic** (`@anthropic-ai/sdk`), isolate every call behind one **`src/ai/`**
folder:

1. **Server-only keys:** store `GEMINI_API_KEY`, `OPENAI_API_KEY`, and
   `ANTHROPIC_API_KEY` strictly in server env vars (or local `.env` for CLIs) —
   never in browser bundles or `NEXT_PUBLIC_` / `VITE_` variables.
   *Why: anyone can steal a browser-exposed key and run up charges in minutes.*
2. **Bound cost & latency:** set explicit `maxOutputTokens` / token limits,
   request timeouts, and capped retry/agent loops (max 2–3 attempts) plus basic
   per-route rate limiting on public endpoints.
   *Why: an accidental infinite retry loop or bot hit can blow past a free tier
   overnight.*
3. **Validate & fail honestly:** parse/validate structured LLM outputs before
   saving them to `src/data/`, and never silently fabricate fake AI answers
   when an API call errors out — show a clear error state with a retry button.
4. **Seed `.env.example`:** list required variable names with empty values
   (e.g., `GEMINI_API_KEY=`) so hosting dashboards stay aligned with local dev.

---

## 3. One-Click Starter `drift-registry.json` Guardrails

Glob syntax uses `*`, `**`, and `?` without `{a,b}` braces.

### Hardened AI seam (`seamBoundaries`)

```json
{
  "name": "ui-no-direct-ai",
  "from": ["src/components/**", "src/ui/**"],
  "forbid": ["src/ai", "@google/genai", "openai", "@anthropic-ai/sdk", "ai"],
  "allow": [],
  "reason": "Route AI/LLM calls through src/server/ or API routes calling src/ai/ so keys stay server-only and retries/token limits stay centralized."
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
