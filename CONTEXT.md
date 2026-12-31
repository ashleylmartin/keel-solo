# Keel Solo — Domain Vocabulary

## Glossary

| Term | Definition | Avoid |
|---|---|---|
| **frontier** | The small set of unresolved, high-impact decisions worth clarifying before writing code. | `backlog`, `parking lot` |
| **canonical doc** | The single authoritative tracked markdown file for one concern (`AGENTS.md`, `CONTEXT.md`, `ARCHITECTURE.md`, `DESIGN.md`). | `master doc`, `wiki` |
| **ADR-lite** | A compact 3-part inline decision record (`Context`, `Decision`, `Why`) stored inside the owning canonical doc. | `RFC`, `design essay` |
| **active discipline** | A rule updated inline the moment a decision settles (`domain-vocabulary`, `codebase-design`, `design-soul`), not saved for wrap-up. | `post-hoc doc pass` |
| **seam** | One folder or module interface wrapping an external system (database, auth, or AI API) so the rest of the app stays decoupled and testable. | `helper dump` |
| **drift-guard** | The 5 deterministic zero-AST checks plus tracked secret-file protection executed by `keel.mjs check`. | `prompt lint` |
| **memoryMode** | Either `"tracked"` (solo repos committing `.agents/context/memory.md`) or `"local"` (PR/collaborator repos using gitignored `.agents/context/memory.local.md`). | `sync flag` |

## Decisions

### Separate plugin namespace `keel-solo` — 2026-12-31
- **Context:** Solo builders may install both a personal public edition and another Keel edition on the same computer.
- **Decision:** Use plugin name `keel-solo` and `/keel-solo:*` commands while keeping the marker block `<!-- keel:pointers:start -->` and vendored CLI filename `.agents/context/keel.mjs` clean and standard.
- **Why:** Distinct plugin IDs eliminate command collisions while keeping every project's repo layout familiar.
