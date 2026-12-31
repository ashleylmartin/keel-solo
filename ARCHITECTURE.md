# Keel Solo — Architecture & Seams

## System Overview
Keel Solo is a zero-dependency **Agent Plugins v1.0** (`plugin.json`,
`.claude-plugin/plugin.json`) skill collection paired with a single-file
vendored Node.js CLI (`scripts/keel.mjs`). Skills stay 100% self-contained so
individual skill folders can be installed by any compatible coding agent, while
deterministic checks, locking, hygiene guards, and upgrades live in
`scripts/keel.mjs`.

## Module Seams & Contracts

| Seam | Interface | Owns / Invariants | Adapters | Forbidden Direct Imports |
|---|---|---|---|---|
| CLI Runtime (`cli-zero-external-deps`) | `scripts/keel.mjs` exports `KIT_VERSION`, `globToRegExp`, `loadConfig`, `lintMemory`, `lintEnvHygiene`, `runDriftChecks`, `buildPointerBlock` | Built-in `node:*` modules only (Node `>= 18`); runs offline with zero installs; tracked-file scope for `check`; blocks tracked `.env`/`.npmrc`. | Vendored mirrors in `.agents/context/keel.mjs`, `skills/setup/scripts/keel.mjs`, `skills/doctor/scripts/keel.mjs` | Any non-`node:*` npm import |
| Version & Mirror Sync | `scripts/sync-plugin-version.mjs` (`--check` mode read-only) | Keeps `package.json`, `plugin.json`, `.claude-plugin/plugin.json`, `KIT_VERSION`, dogfooded & example `configVersion`, and 3 `keel.mjs` mirrors byte-identical. | Called by `npm run sync`, `npm run version`, and CI `npm run check` | Manual copy-edits to mirrored `keel.mjs` files |
| Self-Contained Skills | `skills/<name>/SKILL.md` + optional `./references/` and `./scripts/` | YAML frontmatter contains `name` + `description` only; `name` matches folder; zero cross-skill `../` markdown links. | 11 skills across lifecycle, active disciplines, enforcement, and primitives | Relative `../` links to sibling skills |
| Worked Example Blueprint | `examples/reading-log/` | Realistic Next.js + PWA + Supabase + Gemini AI solo blueprint validated by `keel.mjs check` and `keel.mjs doctor --ci`. | Tested directly in `test/keel.test.mjs` | Secret values or banned synonym terms outside `CONTEXT.md` |

## Dependency Direction Rules
- `scripts/keel.mjs` imports only `node:*` standard library modules.
- `scripts/sync-plugin-version.mjs` copies `scripts/keel.mjs` outward to mirrors — never edit mirrors directly.
- Skills invoke `node .agents/context/keel.mjs` (or their own bundled `./scripts/keel.mjs` during `setup`/`doctor`).
- `test/keel.test.mjs` imports `scripts/keel.mjs` and spawns it in temp git repos using `node:test` only.

## Decisions

### Clean `v1.0.0` without legacy migration shims — 2026-12-31
- **Context:** Starting a public personal edition creates a chance to avoid carrying old v1 migration shims or vendor-specific manifests.
- **Decision:** Ship only root `plugin.json` (Agent Plugins `1.0.0`), `.claude-plugin/plugin.json`, clean `scripts/keel.mjs`, and 11 self-contained skills — zero deprecated shims.
- **Why:** Smaller surface area means faster installs, fewer moving parts for solo builders, and cleaner tests.
