# Memory Budget & Shape Rules

The memory file (`memoryFile` in `.agents/context/config.json`) holds **ephemeral
session state only** — never architecture essays, changelogs, or tutorials.
*Why: short memory keeps every future agent fast, cheap, and focused on facts
that are actually true right now.*

## Hard limits (enforced by `keel.mjs check`)

- **Total lines:** `<= budgetLines` (default `80` lines).
- **One `## Session State` bullet:** replace the previous bullet on every wrap;
  never append a chronological diary.
- **Bullet length:** `<= 300` characters per bullet (if you need more space,
  the detail probably belongs in a canonical doc or git commit message).

## Where each kind of note goes

| Note type | Home |
|---|---|
| Current branch progress / test result | `## Session State` (1 bullet, replaced each wrap) |
| Tricky non-obvious bug or environment quirk | `## Gotchas` (delete once resolved) |
| 1–3 concrete things to do next time | `## Next Session` |
| Domain term or renamed concept | `CONTEXT.md` |
| Module seam, data/auth/AI contract | `ARCHITECTURE.md` |
| Token rule, visual primitive, accessibility rule | `DESIGN.md` |
| Reusable CLI command or repo convention | `AGENTS.md` |
| Past history of what happened when | `git log` (do not duplicate in memory) |

## Minimal template (if seeding `memory.local.md` fresh)

```markdown
# <Project Name> — project memory

> If it can be derived from a `canonicalDocs` entry or the codebase, it does
> NOT belong here. Memory stores ephemeral state only.

## Session State
- <YYYY-MM-DD> (`<branch>`): <concise status>.

## Gotchas
- [none yet]

## Next Session
- <next concrete step>
```
