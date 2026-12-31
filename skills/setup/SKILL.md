---
name: setup
description: "Set up Keel Solo in a new or existing personal repo — plain-English guided setup for solo/indie web, PWA, database, and AI tool/CLI apps (app shape, hosting, data seam, auth & AI API safety, domain terms, visual vibe, v1 scope) or fast discovery for existing codebases. Creates AGENTS.md pointers, .agents/context/ config, vendored keel.mjs CLI, memory file, and starter docs. Triggers: setup, set up keel-solo, get started, help me start an app, I have an app idea, new app, new script, I don't know where to start, start a new project, initialize project context."
---

# Keel Solo — Setup

Run once per repository. Creates a self-contained `.agents/context/` setup
plus an `AGENTS.md` Context Pointer & Standing Discipline Block so any coding
agent, teammate, or CI job stays grounded even with zero plugins installed.

## When already configured

Check for `.agents/context/config.json`. If it exists, leave it untouched and
route instead:
- Updating vendored `keel.mjs` or fixing one field → `doctor`
- Understanding the setup → `help`

## Step 1: Inspect repo & zero-friction `git init`

```bash
git rev-parse --is-inside-work-tree 2>/dev/null || echo "NOT_A_GIT_REPO"
git remote -v 2>/dev/null
find . -maxdepth 2 -type f ! -path './.git/*' ! -name '.gitignore' ! -iname 'readme*' 2>/dev/null | head -25
ls AGENTS.md CLAUDE.md GEMINI.md CONTEXT.md ARCHITECTURE.md DESIGN.md docs/KNOWLEDGE_MAP.md package.json pyproject.toml Cargo.toml go.mod 2>/dev/null
```

- **Not a git repo yet:** ask once: *"This folder isn't tracked with git yet — want me to run `git init -b main` for you?"* On yes, run `git init -b main` and continue.
- **No `origin` remote:** completely valid (local-only mode); cross-machine sync turns on whenever a remote is added later.
- Check plan directories (`ls -d .agents/plans specs changes docs/plans 2>/dev/null`).

## Step 2: Infer the track quietly

- **Guided Solo Setup (default for empty or very early repos):** loads
  `./references/novice-interview.md`, `./references/app-shapes.md`, and
  `./references/auth-and-ai.md` (when users sign in or AI APIs are used).
  Translate plain-English answers into real canonical docs, seams, and
  guardrails behind the scenes, adding a crisp 1-line *"why"* whenever a seam
  or security boundary is chosen.
- **Existing codebase:** preserves all existing docs, scripts, and conventions;
  merges the `AGENTS.md` pointer block without overwriting existing content;
  asks only what cannot be inferred from disk.
- **Lean Core (tiny script / throwaway experiment):** just `AGENTS.md`
  (minimal pointer block) and `.agents/context/` (`config.json`, `keel.mjs`,
  `memory.md`, `README.md`).

## Step 3: Run the right interview

- **Greenfield / early repos:** follow `./references/novice-interview.md` (2
  plain-English rounds covering idea/solo-vs-team/auth/AI/devices, then core
  nouns, #1 flow & scariest mistake, data source, visual vibe, and v1
  must-haves / not-yets). Reassure the user that *"not sure yet"* is always okay.
- **Existing codebases:** infer project name, stack, scripts, and UI/auth/data/AI
  signals from disk first. Ask only genuinely missing questions with clear
  recommended defaults:
  1. Solo (`tracked`) vs. collaborators/PRs (`local` + CI)
  2. UI/data/auth/AI guardrails to enable (see `./references/app-shapes.md` and
     `./references/auth-and-ai.md`)
  3. Any missing canonical doc ownership or quality-gate commands

## Step 4: Plain-English Blueprint Preview & confirm

Read `./references/config-schema.md` and `./references/templates.md`.

- For **greenfield repos**, show the 8-line **Project Blueprint** from
  `./references/novice-interview.md` instead of dumping raw JSON (and offer
  *"say 'show raw config' if you want to inspect `.agents/context/config.json`"*).
- For **existing repos**, show a concise summary of every file to create or
  update plus any starter guardrails or CI file.

Write nothing until the user confirms.

## Step 5: Write files & vendor `keel.mjs`

1. Create `.agents/context/` and copy this skill's bundled `./scripts/keel.mjs`
   to `.agents/context/keel.mjs` (`chmod +x`).
2. Write `.agents/context/config.json` (`configVersion` matching `KIT_VERSION`
   in `keel.mjs`, `commitFooter: null`, `qualityGate` including
   `"node .agents/context/keel.mjs check"`, and `"node .agents/context/keel.mjs doctor --ci"`
   if CI was enabled). Include stack `neverStage` defaults (`.next/` or `dist/`,
   `.env`, `.env.local`, `.npmrc`).
3. Write `.agents/context/README.md`, `.agents/context/drift-registry.json`
   (with confirmed starter rules — only add `bannedSynonyms` that won't
   false-positive on normal prose), and `memoryFile`:
   - In `"local"` mode, ensure `.agents/context/memory.local.md` is listed in
     `.gitignore` before creating it.
   - Seed `Next Session` with v1 must-haves from Round 2 (when provided).
   - If server-only DB keys, auth secrets, or AI API keys (`GEMINI_API_KEY`,
     `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) are used, create/update
     `.env.example` with variable names only (empty values) and verify `.env`,
     `.env.local`, and `.npmrc` are in `.gitignore` and `neverStage`.
4. Insert or create the `AGENTS.md` Context Pointer & Standing Discipline Block.
5. Write selected canonical docs (`docs/KNOWLEDGE_MAP.md`, `CONTEXT.md`,
   `ARCHITECTURE.md`, and `DESIGN.md` if UI-facing), populated directly from
   the confirmed answers (use honest `[to sharpen before coding]` placeholders
   wherever the user said *"not sure yet"* — never fabricate).
6. If the user named v1 "not-yets", seed `.agents/out-of-scope.md` with those
   deferred items so agents don't over-build.
7. If opted in, write `.github/workflows/keel.yml` (see `./references/ci-and-hooks.md`).

## Step 6: Verify & "Bridge to First Run" handoff

Run:

```bash
node .agents/context/keel.mjs check
node .agents/context/keel.mjs doctor --ci
```

Stage tracked files explicitly (never `memory.local.md`, `.env`, `.env.local`, or `.npmrc`), then
offer two clear next clicks in one concise message:

1. **Initial checkpoint commit:** *"Save this setup now as `chore(context): initialize keel-solo`?"* (or leave staged — `wrap-up` handles uncommitted setup files cleanly either way).
2. **Bridge to starter app code (greenfield repos):** *"Your blueprints and guardrails are locked in. Want me to scaffold the starter `<Next.js / Vite+React / CLI>` app folders (`src/data/`, `src/ai/` if using AI, `src/styles/tokens.css`, `.env.example`, and a starter seam contract test) so you can run it right now?"*

Close warmly: *"You're ready to build — you do not need to run `session-start` first. Say `wrap up` (or `/keel-solo:wrap-up`) when you finish, and `/keel-solo:help` anytime."* Mention optional portable hooks in `./references/ci-and-hooks.md`.

## Completion criteria

- `.agents/context/keel.mjs check` and `doctor --ci` both exit `0`.
- `memory.local.md`, `.env`, `.env.local`, and `.npmrc` are gitignored and unstaged.
- Every file written was confirmed in Step 4; initial commit happens only on explicit yes.
- User received the plain-English "Bridge to First Run" handoff.
