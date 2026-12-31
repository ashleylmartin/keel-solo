# Reading Log — Architecture & Seams

## System Overview
Reading Log is a personal Next.js App Router + PWA app backed by Supabase
Postgres and optional Gemini AI summarization. Users browse their `Book`
library on desktop or phone, save `Highlight` passages offline-friendly, and
generate concise `ReadingNote` summaries through a hardened server-only AI seam.

## Module Seams & Contracts

| Seam | Interface | Owns / Invariants | Adapters | Forbidden Direct Imports |
|---|---|---|---|---|
| Data Seam | `src/data/library.ts` | Translates Supabase rows into `Book`, `Highlight`, and `ReadingNote` domain types; surfaces DB errors honestly without fake fallbacks; enforces server-only `SUPABASE_SERVICE_ROLE_KEY`. | Supabase (`@supabase/supabase-js`) / in-memory test fake | Direct `@supabase/supabase-js` or `src/data` imports from `src/components/` or `src/ui/` |
| AI Seam | `src/ai/summarize.ts` (called only by server routes/actions) | Keeps `GEMINI_API_KEY` server-only; enforces `maxOutputTokens: 512`, `10_000ms` timeout, max 2 retries, per-route rate limit, and schema validation before returning a draft `ReadingNote`. | Gemini (`@google/genai`) / deterministic test fake | Direct `@google/genai`, `openai`, `@anthropic-ai/sdk`, or `src/ai` imports from `src/components/` or `src/ui/` |
| Auth Seam | `src/server/auth.ts` (optional multi-user toggle) | Defaults to single-owner local/private deployment; when enabled, verifies Supabase Auth session on the server and pairs with Postgres RLS policies (`auth.uid() = owner_id`). Never trusts client `ownerId`. | Single-owner default / Supabase Auth | Custom password tables, custom JWT signing, or `localStorage` tokens |

## Contract Tests (run in `qualityGate`)
- **`src/data/library.test.ts`:** happy-path CRUD for `Book`/`Highlight`/`ReadingNote`, invalid input rejected before DB call, Supabase error propagated honestly (no silent empty array fallback).
- **`src/ai/summarize.test.ts`:** output validated against `ReadingNote` draft schema, timeout and retry cap enforced (max 2 retries), upstream failure surfaced as retryable error.
- **`src/server/auth.test.ts`:** unauthenticated mutation rejected with `401` when multi-user mode is active.

## Dependency Direction Rules
- `src/components/` and `src/ui/` talk only to server actions / API routes and pure view helpers.
- Server actions / API routes call `src/server/auth.ts`, `src/data/library.ts`, and `src/ai/summarize.ts`.
- `src/ai/summarize.ts` never writes directly to Supabase — routes validate and pass approved drafts to `src/data/library.ts`.

## Decisions

### App shape, hosting, data, and AI seam — 2026-12-31
- **Context:** Wanted a phone-installable personal reading tracker with AI book-note summaries and zero risk of leaking API keys to browser DevTools.
- **Decision:** Use Next.js App Router (+ PWA manifest) hosted on Vercel, Supabase behind `src/data/`, and Gemini (`@google/genai`) behind `src/ai/` with strict token/retry/timeout caps and single-owner mode by default (upgradable to Supabase Auth + RLS).
- **Why:** Next.js server routes keep `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` completely off client devices while keeping both providers easy to swap inside single folders.
