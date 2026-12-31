# Reading Log

<!-- keel:pointers:start -->
## Project Context & Standing Discipline (Keel Solo)

- **Session memory (tracked):** `.agents/context/memory.md` (max 80 lines; single Session State bullet).
- **Knowledge map:** `docs/KNOWLEDGE_MAP.md`.
- **vocabulary: `CONTEXT.md`** — domain vocabulary, glossary, ADR-lite decisions.
- **architecture: `ARCHITECTURE.md`** — module seams, contracts, dependency direction.
- **design: `DESIGN.md`** — aesthetic thesis, semantic token rules, primitives, anti-patterns.
- **CLI checks (no plugin needed):** `node .agents/context/keel.mjs status` | `node .agents/context/keel.mjs check`

Standing discipline: read relevant canonical docs before building UI, domain models, or integrations; route all data access through the data seam in `ARCHITECTURE.md` (never silently fall back to fake data on live errors), route AI/LLM calls through the AI seam (`src/ai/`) with server-only keys and bounded retries/tokens, and verify auth on the server when login is enabled (never roll custom auth). Explain any new seam, security boundary, or trade-off in 1–2 plain-English sentences ("the why"). If a doc is still a skeleton, a request crosses an undeclared boundary/term/token rule, or a fix fails twice and risks bending a seam, pause, explain in plain English, and clarify before editing more files. Add or update contract tests at data/auth/AI seams when behavior changes, and run `node .agents/context/keel.mjs check` after edits touching UI, imports, or domain terms.
<!-- keel:pointers:end -->

## Commands
- `npm run dev` — start local Next.js dev server
- `npm test` — run unit and seam contract tests
- `node .agents/context/keel.mjs check` — run drift-guard, secret-file guard, and memory lints

## Conventions
- Keep server-only keys (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) strictly inside server modules.
- Explain any new seam or security rule in 1–2 plain-English sentences.
