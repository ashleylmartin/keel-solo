# Setup Templates

Fill `<placeholders>` from confirmed config values. Leave sections sparse rather
than inventing fake content — an honest `[to sharpen before coding]`
placeholder beats fabricated docs.

## Universal `AGENTS.md` Context Pointer & Standing Discipline Block

Embed between the markers below in `AGENTS.md` (creating `AGENTS.md` if absent,
or inserting cleanly under its H1 if it already exists):

```markdown
<!-- keel:pointers:start -->
## Project Context & Standing Discipline (Keel Solo)

- **Session memory (<memoryMode>):** `<memoryFile>` (max <budgetLines> lines; single Session State bullet).
- **Knowledge map:** `docs/KNOWLEDGE_MAP.md`.
- **vocabulary:** `CONTEXT.md` — domain terms, glossary, naming decisions.
- **architecture:** `ARCHITECTURE.md` — module seams, contracts, dependency direction.
- **design:** `DESIGN.md` — aesthetic thesis, semantic token rules, primitives, anti-patterns. (omit if not UI-facing)
- **CLI checks (no plugin needed):** `node .agents/context/keel.mjs status` | `node .agents/context/keel.mjs check`

Standing discipline: read relevant canonical docs before building UI, domain models, or integrations; route all data access through the data seam in `ARCHITECTURE.md` (never silently fall back to fake data on live errors), route AI/LLM calls through the AI seam (`src/ai/`) with server-only keys and bounded retries/tokens, and verify auth on the server when login is enabled (never roll custom auth). Explain any new seam, security boundary, or trade-off in 1–2 plain-English sentences ("the why"). If a doc is still a skeleton, a request crosses an undeclared boundary/term/token rule, or a fix fails twice and risks bending a seam, pause, explain in plain English, and clarify before editing more files. Add or update contract tests at data/auth/AI seams when behavior changes, and run `node .agents/context/keel.mjs check` after edits touching UI, imports, or domain terms.
<!-- keel:pointers:end -->
```

For Lean Core repos, omit the discipline bullets (`CONTEXT.md`, `ARCHITECTURE.md`, `DESIGN.md`) and `docs/KNOWLEDGE_MAP.md`.

## Minimal `AGENTS.md` (when none exists yet)

```markdown
# <Project Name>

<insert Context Pointer & Standing Discipline Block here>

## Commands
- [Add build, test, and dev commands as the stack settles]

## Conventions
- [Record cross-cutting conventions promoted during wrap-up]
```

## Knowledge Map (`docs/KNOWLEDGE_MAP.md`)

```markdown
# Knowledge Map

Where does new knowledge go? Check this table before creating a new doc.

| Concern | Canonical source | Discipline |
|---|---|---|
| Commands, conventions, standing rules | `AGENTS.md` | static — updated on pattern promotion |
| Domain terms, glossary, naming decisions | `CONTEXT.md` | active — `domain-vocabulary` |
| Module seams, contracts, dependency rules | `ARCHITECTURE.md` | active — `codebase-design` |
| Aesthetic rules, semantic tokens, UI primitives | `DESIGN.md` | active — `design-soul` (omit if not UI-facing) |
| Ephemeral session state, active work, gotchas | `<memoryFile>` | active — `wrap-up` / `session-start` |

One concept, one home. Active disciplines update inline the moment a decision settles.
```

## `CONTEXT.md` skeleton (`kind: "vocabulary"`)

```markdown
# <Project Name> — Domain Vocabulary

## Glossary

| Term | Definition | Avoid |
|---|---|---|
| [to sharpen before coding] | [one-sentence meaning in this project] | [synonyms to avoid] |

## Decisions

[ADR-lite entries land here as naming or hard-to-reverse decisions settle.]
```

## `ARCHITECTURE.md` skeleton (`kind: "architecture"`)

```markdown
# <Project Name> — Architecture & Seams

## System Overview
[to sharpen before coding: 2–3 sentences on what this project does and its main layers.]

## Module Seams & Contracts

| Seam | Interface | Owns / Invariants | Adapters | Forbidden Direct Imports |
|---|---|---|---|---|
| [Data Seam — sharpen before coding] | `src/data/` repository functions | Translates raw DB/API schemas into `CONTEXT.md` objects; fails honestly; keeps private keys server-only | [Supabase / Firebase / Neon / SQLite / in-memory fake] | Direct SDK imports from `src/components/` or `src/ui/` |
| [AI Seam — if calling LLMs] | `src/ai/` helpers (via server route/action) | Server-only API keys, `maxOutputTokens`, timeouts, capped retries/loops, validated output | [Gemini / OpenAI / Anthropic / mock] | Direct AI SDK imports from `src/components/` or `src/ui/` |
| [Auth Seam — if users sign in] | Server session check / middleware | Verified server session + ownership/RLS checks; never trust client `userId` | [No login / Supabase Auth / Firebase Auth / Clerk / Better Auth] | Custom password/JWT/localStorage auth |

## Dependency Direction Rules
- [to sharpen before coding: e.g., UI calls server/service modules; services call `src/data/` and `src/ai/`.]

## Decisions

[ADR-lite entries land here for hard-to-reverse architecture trade-offs.]
```

## `DESIGN.md` skeleton (`kind: "design"`, UI-facing projects only)

```markdown
# <Project Name> — Design Soul

## Token Source of Truth
- [to sharpen before coding: link code token file (e.g. `src/styles/tokens.css`, Tailwind `@theme`, or `tokens.json`) — keep raw values in code, organize literal -> semantic tiers, and declare explicit `@layer` order + `:where()` defaults over global `*` resets.]

## Aesthetic Thesis
- [to sharpen before coding: 2–3 principles for tone, density, and visual hierarchy.]

## Semantic Token Usage Rules
- [to sharpen before coding: roles for surface/accent/danger, `color-scheme` paired with `prefers-color-scheme`, Forced Colors Mode, `4.5:1` text / `3:1` UI contrast with non-color state cues, and `color-mix(in oklab, ...)` for dynamic tints.]

## Component Primitives & Recipes
- [to sharpen before coding: shared primitives callers must reuse; prefer native `<dialog>`, `[popover]`, `<details>`/`<summary>`, `inert`, `<button>` vs `<a>`, and `width`/`height` + `fetchpriority="high"` on LCP images.]

## Interaction & Accessibility Contracts
- [to sharpen before coding: `@container` for components + `@media` for `pointer: coarse` (`44×44px` touch / `24×24px` desktop), `100dvh`, `env(safe-area-inset-*)` + `scroll-padding-*`, no `overflow-x: hidden` on `html`/`body`, `text-wrap: balance`/`pretty`, reduced motion, loading/empty/error/offline states, optional Browser Support line.]

## Anti-Patterns (Do Not Ship)
- [e.g., No raw hex outside tokens, `100vh` clipping, global `*` resets, `overflow-x: hidden` on `html`/`body`, `box-shadow`-only borders/state, custom JS modal/popover re-inventions, or `in oklch` color-mix with neutrals.]

## Decisions

[ADR-lite entries land here for debated design trade-offs.]
```

## Memory file (`memoryFile`)

```markdown
# <Project Name> — project memory

> If it can be derived from a `canonicalDocs` entry or the codebase, it does
> NOT belong here. Memory stores ephemeral state only.

## Session State
- <YYYY-MM-DD> (`<branch>`): initialized Keel Solo (<memoryMode> memory); ready to build.

## Gotchas
- [none yet]

## Next Session
- [start building, or sharpen skeleton docs inline as decisions arise]
```

## Memory README (`.agents/context/README.md`)

```markdown
# Memory Conventions

## Key Principle

> If it can be derived from canonical docs or the codebase itself, it does NOT
> belong in memory. Memory stores only ephemeral state — current session, active
> work, and non-obvious gotchas.

## Structure

- `<memoryFile>` (max <budgetLines> lines, mode: `<memoryMode>`) — the only memory file.

## Rules

1. One file. One Session State bullet (replaced each wrap), max 300 chars per bullet.
2. Ownership of everything else: see `docs/KNOWLEDGE_MAP.md` or `.agents/context/config.json`.
3. History lives in git log; this directory holds no changelog.
4. Run `node .agents/context/keel.mjs check` (or `/keel-solo:wrap-up`) to verify budget and drift.

This file is separate from any harness's built-in memory tool. Write project state here.
```

## Empty `drift-registry.json`

```json
{
  "ignore": [],
  "bannedSynonyms": [],
  "codeReferences": [],
  "valueAgreement": [],
  "seamBoundaries": [],
  "forbiddenPatterns": []
}
```
