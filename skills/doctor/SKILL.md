---
name: doctor
description: "Audit and safely repair a Keel Solo project setup — checks config schema, vendored keel.mjs version drift, AGENTS.md pointers, CLAUDE.md/GEMINI.md shadow files, secret-file and .env.example hygiene, memory budget, stale locks, and starter guardrail hints. Runs safe upgrades via keel.mjs upgrade --plan / --apply. Triggers: doctor, health check, audit context, upgrade keel-solo, update keel-solo, something feels off, fix context, check config, stale keel."
---

# Keel Solo — Doctor

Audits a repository's Keel Solo setup in read-only mode first, explains every
finding in plain English (with a quick *"why"*), and proposes safe, minimal
fixes — applying edits only after confirmation.

## Step 1: Run the deterministic CLI audit

```bash
node .agents/context/keel.mjs doctor --json
```

(If `.agents/context/keel.mjs` is missing or broken, run this skill's bundled
copy instead: `node <skill-dir>/scripts/keel.mjs doctor`.)

Also run drift-guard if config is valid:

```bash
node .agents/context/keel.mjs check
```

## Step 2: Check for CLI / `configVersion` updates

Compare the plugin's bundled `./scripts/keel.mjs` against the repo's vendored
`.agents/context/keel.mjs`:

```bash
node <skill-dir>/scripts/keel.mjs upgrade --plan
```

Follow `./references/upgrading.md` whenever an upgrade is available. Never
overwrite `drift-registry.json`, `CONTEXT.md`, `ARCHITECTURE.md`, `DESIGN.md`,
or `memoryFile` during an upgrade.

## Step 3: Present findings by severity (plain English)

Group results cleanly:
- **Errors** (fix now): missing config, invalid JSON, dangling `canonicalDocs`
  paths, `memoryMode: "local"` file accidentally tracked, tracked secret files
  (`.env`, `.env.local`, `.npmrc`), missing `AGENTS.md` pointer block, or a
  `CLAUDE.md` shadow file overriding `AGENTS.md`.
- **Warnings** (worth fixing): `configVersion` or `keel.mjs` behind the plugin,
  missing `.env.example` keys, unignored `.env` files, `GEMINI.md` without an
  `AGENTS.md` reference, stale advisory lock, memory over budget.
- **Info / hints** (optional upgrades): `ARCHITECTURE.md` lists seams while
  `seamBoundaries` is empty; `DESIGN.md` references token files while
  `forbiddenPatterns` is empty; clean `@AGENTS.md` shim confirmed.

For every Error or Warning, add a 1-line *"Why it matters"* + exact proposed fix.

## Step 4: Apply approved fixes safely

Ask before editing any files, then apply only approved fixes:
- **CLI / config version refresh:** run
  `node <skill-dir>/scripts/keel.mjs upgrade --apply` (updates both
  `.agents/context/keel.mjs` and `configVersion` in `config.json`).
- **Missing `AGENTS.md` pointer block:** insert or update only the text
  between `<!-- keel:pointers:start -->` and `<!-- keel:pointers:end -->`.
- **`CLAUDE.md` shadow:** confirm before merging any unique rules into
  `AGENTS.md` and replacing `CLAUDE.md` with `@AGENTS.md`.
- **Tracked secret file (`.env` / `.npmrc`):** remove from git index with
  `git rm --cached <file>`, add to `.gitignore`, and warn the user in plain
  English to **rotate any key that was ever committed**.
- **Skeleton doc hints:** offer to route into `domain-vocabulary`,
  `codebase-design`, `design-soul`, or `drift-guard` rather than guessing rules.

## Step 5: Verify

Re-run:

```bash
node .agents/context/keel.mjs doctor --ci
node .agents/context/keel.mjs check
```

## Completion criteria

- Read-only audit ran before any edit.
- Every finding was explained in plain English with a clear fix.
- No canonical doc or custom drift rule was overwritten by an upgrade.
- Re-verification output was reported honestly.
