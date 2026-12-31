---
name: drift-guard
description: "Configure and run Keel Solo's 5 deterministic zero-dependency drift checks (bannedSynonyms, codeReferences, valueAgreement, seamBoundaries, forbiddenPatterns) plus tracked secret-file protection via keel.mjs check. Works offline in any repo or CI job. Triggers: drift guard, check for drift, run check, add guardrail, block import, ban raw hex, protect API key, drift-registry.json."
---

# Keel Solo — Drift Guard

Enforces canonical decisions mechanically with zero AST dependencies and zero
external packages via `.agents/context/keel.mjs check`.

*Why: markdown reminders help, but automated checks catch mistakes every single
time — before a stray import, raw hex color, or browser-exposed API key sneaks
into `main`.*

## Step 1: Run the current check

```bash
node .agents/context/keel.mjs check
```

> **Tracked-file scope note:** `keel.mjs check` scans **git-tracked files**
> (`git ls-files`) so it runs fast and ignores `node_modules/` and build
> folders. Newly created untracked files are checked once you stage or commit
> them (e.g., `git add <file>`).

## Step 2: The 5 declarative check types (`.agents/context/drift-registry.json`)

Glob syntax supports `*`, `**`, and `?` (no `{a,b}` braces — list separate
entries in arrays). Use `ignore` at the top level for generated/vendor paths.

1. **`bannedSynonyms`** — flags avoided terms across tracked files (skipping `sourceDoc`):
   ```json
   { "term": "Highlight", "avoid": ["SavedQuote"], "sourceDoc": "CONTEXT.md" }
   ```
2. **`codeReferences`** — verifies an identifier named in a canonical doc still exists in tracked files:
   ```json
   { "term": "MAX_RETRIES", "symbol": "MAX_RETRIES", "sourceDoc": "ARCHITECTURE.md" }
   ```
3. **`valueAgreement`** — verifies matching values (like a version string or schema name) agree across files:
   ```json
   { "name": "app-version", "files": [{ "path": "package.json", "pattern": "\"version\"\\s*:\\s*\"([^\"]+)\"" }, { "path": "src/version.ts", "pattern": "APP_VERSION = \"([^\"]+)\"" }] }
   ```
4. **`seamBoundaries`** — blocks forbidden direct imports across JS/TS, Python, Go, and Rust:
   ```json
   { "name": "ui-no-direct-data", "from": ["src/components/**", "src/ui/**"], "forbid": ["src/data", "@supabase/supabase-js", "firebase/firestore", "pg"], "allow": [], "reason": "Route UI data access through src/services/ or src/server/." }
   ```
5. **`forbiddenPatterns`** — blocks banned regexes (raw hex outside tokens, `100vh` clipping, public secret env vars):
   ```json
   { "name": "no-raw-hex-in-ui", "files": ["src/**/*.tsx", "src/**/*.css"], "exclude": ["src/styles/tokens.css"], "pattern": "#[0-9a-fA-F]{3,8}\\b", "reason": "Use semantic tokens instead of raw hex colors." }
   ```

Plus built-in **tracked secret-file guard**: `keel.mjs check` always flags
git-tracked `.env`, `.env.*` (except `.env.example`, `.env.sample`,
`.env.template`), and `.npmrc` files — even when `drift-registry.json` is empty.

## Step 3: Add or tune rules safely

- Confirm every edit to `.agents/context/drift-registry.json` with the user.
- **Honest tuning rule:** when a rule flags real code, fix the code first. Only
  add an `exclude` or `allow` entry when the exception is genuinely intentional
  — and explain why in plain English (and record an ADR-lite if architectural).
- Ensure `"node .agents/context/keel.mjs check"` is present in `qualityGate`
  inside `.agents/context/config.json`.

## Step 4: Verify

```bash
node .agents/context/keel.mjs check
```

## Completion criteria

- Rules use valid JSON and non-brace globs (`*`, `**`, `?`).
- `keel.mjs check` ran and its exact output was reported honestly.
- Any new exception was confirmed and explained in plain English.
