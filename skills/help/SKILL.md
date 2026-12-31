---
name: help
description: "State-aware guide and command cheat sheet for Keel Solo — inspects whether the current repo is configured, shows the exact next command to run, lists all 11 skills with plain-English triggers, and answers beginner questions without editing files. Triggers: help, keel-solo help, what can you do, how does keel-solo work, what should I do next, commands, cheat sheet, FAQ."
---

# Keel Solo — Help

Read-only helper. Inspect the repo first so every answer matches what is
actually in front of the user.

## Step 1: Check repo state silently

```bash
node .agents/context/keel.mjs status 2>/dev/null || echo "NOT_CONFIGURED"
```

- If `NOT_CONFIGURED`: put `/keel-solo:setup` right at the top and explain in
  2 plain-English lines what it sets up.
- If configured: show the current project name, `memoryMode`, line budget, and
  the single most useful next command (`wrap-up`, `session-start`, or `doctor`
  if warnings look likely).

## Step 2: Command cheat sheet (11 skills)

| Skill | Slash / Phrase | Plain-English purpose |
|---|---|---|
| `setup` | `/keel-solo:setup` | Guided first-time setup (app shape, hosting, data/auth/AI seams, vibe, v1 scope) |
| `session-start` | `/keel-solo:session-start` | Resume after a break (optional on Day 1) — safe git sync, lock, 5-line recap |
| `wrap-up` | `/keel-solo:wrap-up` / `"wrap lite"` | Check drift & secrets, update memory, promote decisions, prepare commit |
| `doctor` | `/keel-solo:doctor` | Audit setup, shadow files, secret hygiene, and run safe `keel.mjs upgrade` |
| `help` | `/keel-solo:help` | State-aware guide and cheat sheet (read-only) |
| `domain-vocabulary` | `/keel-solo:domain-vocabulary` | Sharpen core terms, kill confusing synonyms, record ADR-lite decisions in `CONTEXT.md` |
| `codebase-design` | `/keel-solo:codebase-design` | Design hardened `src/data/`, auth, and `src/ai/` seams + contract tests in `ARCHITECTURE.md` |
| `design-soul` | `/keel-solo:design-soul` | Lock in visual thesis, semantic tokens, Modern Web/PWA ergonomics & anti-patterns in `DESIGN.md` |
| `drift-guard` | `/keel-solo:drift-guard` | Add or run 5 deterministic checks (`keel.mjs check`) plus tracked secret-file protection |
| `frontier-interview` | `/keel-solo:frontier-interview` | Clarify fuzzy decisions before building (report-only or inline-record mode) |
| `writing-for-agents` | `/keel-solo:writing-for-agents` | Keep `AGENTS.md` and custom `SKILL.md` files lean, self-contained, and universal |

*(In agents without slash prefixes, just describe what you want in plain English — e.g. `"set up keel-solo"`, `"wrap up"`, `"check for drift"`.)*

## Step 3: Quick plain-English FAQ

- **Do I need to run `session-start` on Day 1?** No. After `/keel-solo:setup`, start building right away and run `/keel-solo:wrap-up` when you finish.
- **Does Keel Solo work if I switch coding agents?** Yes. Everything lives in tracked markdown (`AGENTS.md`, `CONTEXT.md`, `ARCHITECTURE.md`, `DESIGN.md`) and `.agents/context/keel.mjs` — no vendor lock-in.
- **Will it ever touch my API keys or commit `.env`?** No. `keel.mjs check` blocks tracked `.env`/`.env.local`/`.npmrc` files, and starter guardrails keep `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` out of browser bundles.
- **Can I work without a GitHub remote?** Yes — local-only repos work cleanly; cross-computer sync turns on once you add `origin`.
- **What is a "seam" in plain English?** One clean folder (like `src/data/` or `src/ai/`) that talks to an outside service so the rest of your app stays simple, testable, and safe to swap later.
- **Can I install Keel Solo alongside another Keel edition?** Yes — its plugin name and commands use `/keel-solo:*`, completely separate.

## Completion criteria

- No files were modified.
- Response matched the actual repo state (`NOT_CONFIGURED` vs configured).
