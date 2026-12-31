---
name: wrap-up
description: "Close out a Keel Solo coding session cleanly — runs drift-guard and quality checks, updates the single Session State bullet in the memory file within budget, promotes settled decisions to canonical docs, releases the advisory lock, and prepares an explicit commit (or lightweight checkpoint in wrap lite mode). Also handles sprint/release notes. Triggers: wrap up, wrap-up, wrap lite, done for today, end session, save progress, commit my changes, sprint wrap, release notes."
---

# Keel Solo — Wrap-Up

Ends a coding session with clean state, verified guardrails, and zero secret
leaks — even if you jumped straight into coding without running `session-start`
first (Day 1 friendly).

## Step 1: Pick the wrap mode

Read `./references/wrap-modes.md` to match the user's phrasing:
- **`wrap lite`** (default for quick mid-project pauses): fast `keel.mjs check`,
  compact memory update, release lock, optional commit.
- **`full wrap`** (default for `"wrap up"` / end of day): quality gate +
  `keel.mjs check`, canonical doc promotion check, memory rewrite within budget,
  lock release, explicit staging & commit, optional push.
- **`sprint wrap`** (release / milestone): full wrap plus release-note draft
  using `./references/release-notes.md`.

If `.agents/context/config.json` is missing, say so plainly and offer
`/keel-solo:setup` before writing memory files — never invent config.

## Step 2: Inspect working tree & secrets before staging

```bash
git status --short
git diff --stat
```

- Check for any accidental secret files (`.env`, `.env.local`, `.npmrc`) or
  `neverStage` build artifacts (`.next/`, `dist/`, `memory.local.md`).
  *Why: pushing an API key or `.env` to a public repo exposes it immediately —
  treat anything committed as leaked.*
- If a tracked secret file or unignored `.env` appears, stop and alert the user
  before committing.

## Step 3: Run drift-guard & quality checks

- In **`wrap lite`**: run `node .agents/context/keel.mjs check`.
- In **`full wrap`** / **`sprint wrap`**: run every command in `qualityGate`
  from `.agents/context/config.json` (which includes
  `node .agents/context/keel.mjs check`).
- **Honest failure rule:** if a check fails, report the real output and fix the
  root cause (or ask the user). Never silence a drift rule, fake a passing test,
  or edit `drift-registry.json` just to turn a red check green without saying so.

## Step 4: Promote settled knowledge & update memory

Read `./references/memory-budget.md`.

1. **Promote durable decisions first:** if a new term settled (`CONTEXT.md`),
   a seam or auth/AI boundary changed (`ARCHITECTURE.md`), a design token rule
   settled (`DESIGN.md`), or a reusable command/convention emerged (`AGENTS.md`),
   update that canonical doc instead of dumping it into memory.
2. **Rewrite `memoryFile`** (creating it from minimal template if `local` mode
   and missing):
   - Replace the single bullet under `## Session State` (max 300 chars):
     `- <YYYY-MM-DD> (<branch>): <what changed + verification status>.`
   - Keep only active, non-obvious entries in `## Gotchas`.
   - Update `## Next Session` with 1–3 concrete starting points.
   - Delete stale completed noise — git log keeps history.
   - Verify total line count stays `<= budgetLines` (default `80`).
3. Re-run `node .agents/context/keel.mjs check` after editing memory if memory
   was changed after Step 3.

## Step 5: Release lock, commit explicitly & confirm push

1. Release the advisory lock if this session acquired one:
   `node .agents/context/keel.mjs lock release <SESSION_ID>` (or check with
   `lock check` if unknown — never delete another active session's lock).
2. Stage **only** intended tracked files by explicit name (never `git add -A`
   or `git add .` blindly when untracked files exist; never stage
   `memory.local.md`, `.env`, `.env.local`, or `.npmrc`).
3. Propose a concise conventional commit message (`feat:`, `fix:`, `docs:`,
   `chore:`) and show the staged file list before committing if the user hasn't
   already confirmed committing.
4. For **`sprint wrap`**, follow `./references/release-notes.md` to draft
   plain-English release notes / changelog entries.
5. Never push without confirming (or clear user intent to push); check
   `git remote -v` first if pushing. If there is no `origin` remote, note that
   the commit is saved locally.

## Completion criteria

- `keel.mjs check` (and `qualityGate` in full/sprint wrap) passed — or any
  remaining failure was reported honestly and left unhidden.
- `memoryFile` has `1` Session State bullet, `<= 300` chars per bullet, and
  `<= budgetLines` total lines.
- No secret files or `neverStage` entries are staged or committed.
- Lock released (when owned), commit summary shown cleanly.
