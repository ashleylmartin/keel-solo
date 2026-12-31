# keel-solo

<!-- keel:pointers:start -->
## Project Context & Standing Discipline (Keel Solo)

- **Session memory (tracked):** `.agents/context/memory.md` (max 80 lines; single Session State bullet).
- **Knowledge map:** `docs/KNOWLEDGE_MAP.md`.
- **vocabulary: `CONTEXT.md`** — domain terms, glossary, ADR-lite decisions.
- **architecture: `ARCHITECTURE.md`** — module seams, contracts, dependency direction.
- **CLI checks (no plugin needed):** `node .agents/context/keel.mjs status` | `node .agents/context/keel.mjs check`

Standing discipline: read relevant canonical docs before building UI, domain models, or integrations; route all data access through the data seam in `ARCHITECTURE.md` (never silently fall back to fake data on live errors), route AI/LLM calls through the AI seam (`src/ai/`) with server-only keys and bounded retries/tokens, and verify auth on the server when login is enabled (never roll custom auth). Explain any new seam, security boundary, or trade-off in 1–2 plain-English sentences ("the why"). If a doc is still a skeleton, a request crosses an undeclared boundary/term/token rule, or a fix fails twice and risks bending a seam, pause, explain in plain English, and clarify before editing more files. Add or update contract tests at data/auth/AI seams when behavior changes, and run `node .agents/context/keel.mjs check` after edits touching UI, imports, or domain terms.
<!-- keel:pointers:end -->

This repo is **Keel Solo** — the public, personal/indie edition of Keel: a universal Agent Plugins v1.0 / `agentskills.io` skill plugin paired with a zero-dependency vendored Node CLI (`scripts/keel.mjs`).

## Commands

- `npm run sync` — sync `package.json`'s version across `plugin.json`, `.antigravity-plugin/plugin.json`, `.claude-plugin/plugin.json`, `KIT_VERSION`, `.agents/context/config.json`, `examples/reading-log/.agents/context/config.json`, and byte-identical mirrors of `scripts/keel.mjs` (`skills/setup/scripts/keel.mjs`, `skills/doctor/scripts/keel.mjs`, `.agents/context/keel.mjs`).
- `npm run check-plugin-version` — verify all versions and mirrors agree without modifying files.
- `npm test` — run the zero-dependency `node:test` suite (`test/*.test.mjs`).
- `npm run check` — full gate (`check-plugin-version`, `test`, `keel.mjs check`, `keel.mjs doctor --ci`).
- `npm run changeset` / `npm run version` — Changesets release workflow (see `docs/RELEASING.md`).

## Conventions

### Writing a skill
Read `skills/writing-for-agents/SKILL.md` before authoring or editing any `SKILL.md`:
- Keep every skill 100% self-contained (`./references/` and `./scripts/` inside that skill's folder; zero cross-skill `../` links).
- Frontmatter is `name` (matches folder name) + `description` (plain-English intent triggers) only.
- Reuse Keel Solo's leading words: **frontier**, **canonical doc**, **ADR-lite**, **active discipline**, **seam**, **drift-guard**, **memoryMode**.
- Put repeatable deterministic rules in `scripts/keel.mjs`, not prompt bash snippets.

### Manual checklist when adding, renaming, or removing a skill
- Update `README.md`'s 11-skill table and `skills/help/SKILL.md`.
- Update `skills/setup/references/config-schema.md` if it reads or writes `config.json`.
- Grep `skills/` and `AGENTS.md` for old skill names.
- Run `npm run sync` and `npm run check`, and add a Changeset entry.

## Open-Source Contribution Policy

- **Public & vendor-neutral:** this repository is MIT-licensed and publicly readable. Never commit proprietary employer code, internal packages, private URLs, credentials, or work-specific contact details.
- **Keep it beginner-friendly:** explain new seams, security rules, or breaking changes in plain English with a crisp 1-line *"why"*.
- **Zero runtime dependencies:** `scripts/keel.mjs` must import built-in `node:*` modules only (Node `>= 18`).
- **Verify honestly:** run `npm run check` before opening a PR or cutting a release; never silence a drift rule or test failure to force green CI.

`CONTEXT.md` holds this repo's own glossary and ADR-lite decisions. `.agents/out-of-scope.md` records declined scope — check it before re-proposing a rejected idea.
