# Reading Log — project memory

> If it can be derived from a `canonicalDocs` entry or the codebase, it does
> NOT belong here. Memory stores ephemeral state only.

## Session State
- 2026-12-31 (`main`): initialized Keel Solo blueprint for Next.js + PWA + Supabase + Gemini Reading Log; ready to scaffold `src/data/` and `src/ai/`.

## Gotchas
- Keep `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` server-only; never prefix with `NEXT_PUBLIC_`.

## Next Session
- Scaffold `src/data/library.ts` (Supabase adapter + contract tests).
- Scaffold `src/ai/summarize.ts` (Gemini wrapper with token/retry/timeout caps).
- Add `src/styles/tokens.css` and native `<dialog>` quick-capture drawer.
