---
name: session-start
description: "Resume a Keel Solo project session — optionally syncs git (fast-forward only), checks or acquires the advisory session lock, reads the single memory file and active plans, and gives a tight 5-line recap with plain-English next steps. Optional on Day 1 right after setup. Triggers: session start, start session, resume session, pick up where we left off, what were we doing, sync context, morning brief, check in."
---

# Keel Solo — Session Start

Optional on Day 1 right after `/keel-solo:setup` — you can jump straight into
building and run `/keel-solo:wrap-up` when you finish. Use `session-start` when
returning to a project after a break or switching computers.

## Step 1: Read state & check config

Run:

```bash
node .agents/context/keel.mjs status
```

- If `.agents/context/config.json` is missing, stop and suggest
  `/keel-solo:setup` (do not fabricate config).
- If `keel.mjs` is missing or stale compared to the plugin, note it in one line
  and suggest `/keel-solo:doctor` (or `keel.mjs upgrade --plan`) after resuming.

## Step 2: Safe git sync (only when an `origin` remote exists)

If `status` shows an `origin` remote and a committed branch:

1. Run `git fetch origin --quiet`.
2. If behind with a clean working tree, fast-forward only:
   `git merge --ff-only origin/<branch>`.
3. If diverged, local-ahead, or dirty, **do not force, rebase, or stash
   silently** — tell the user in plain English what differs and ask how to
   proceed.
4. If the repo is local-only (no `origin`) or on an unborn branch (no commits
   yet), skip sync cleanly with a single-line note.

## Step 3: Advisory session lock

```bash
node .agents/context/keel.mjs lock acquire
```

- Record the printed `SESSION_ID=...` so `wrap-up` can release the exact lock
  you acquired.
- If a `NOTICE:` reports another live session on this machine, surface it to
  the user before making overlapping edits (it is advisory, never a blocker).
  *Why: two open agent tabs editing the same memory file at once can overwrite
  each other's notes.*

## Step 4: Load memory & seed local mode if absent

Read the configured `memoryFile` (from `config.json`).

- If `memoryMode` is `"local"` and `memoryFile` does not exist yet (for example,
  on a fresh computer clone), create it from the repo's context README / minimal
  template (`## Session State`, `## Gotchas`, `## Next Session`) and verify it is
  gitignored before continuing.
- If `memoryFile` exists, read it once — do **not** bulk-load every canonical
  doc yet; let the user's actual task decide which canonical doc to open
  (`CONTEXT.md`, `ARCHITECTURE.md`, or `DESIGN.md`).
- Check active plans listed by `keel.mjs status` (if `planSources` is set).

## Step 5: Tight orientation recap (max 8 lines)

Reply with:
1. **Branch & sync:** `<branch> @ <short-head>` (`up to date` / `fast-forwarded` / `local-only` / `unborn`).
2. **Last session:** copy/summarize the single `Session State` bullet.
3. **Gotchas:** only non-empty real gotchas (omit `[none yet]`).
4. **Active plans / Next:** 1–3 concrete items from `Next Session` or active plans.
5. **Lock:** `SESSION_ID` acquired (or note contention if another tab is active).
6. **Ready prompt:** ask what to work on first.

## Completion criteria

- `status` ran cleanly and no destructive git action occurred.
- Advisory lock was checked/acquired (or skipped cleanly outside git).
- Local-mode memory file exists and is gitignored if `memoryMode` is `"local"`.
- User received a crisp recap without wasting context window on unused docs.
