# Config Schema — `.agents/context/config.json`

Single configuration seam for Keel Solo. Every skill and `keel.mjs` reads this
file instead of hardcoding paths, commands, or project names.

Confirm every write with the user first.

| Writer | Fields owned |
|---|---|
| `setup` | all fields on initial creation |
| `doctor` | `configVersion`, `planSources`, dangling path cleanup, CLI refresh via `upgrade` |
| `domain-vocabulary` | adds `canonicalDocs` entry with `kind: "vocabulary"` on opt-in |
| `codebase-design` | adds `canonicalDocs` entry with `kind: "architecture"` on opt-in |
| `design-soul` | adds `canonicalDocs` entry with `kind: "design"` on opt-in |
| `drift-guard` | `driftRegistry` plus `"node .agents/context/keel.mjs check"` in `qualityGate` |

## Example

```json
{
  "projectName": "my-app",
  "configVersion": "<KIT_VERSION>",
  "memoryMode": "tracked",
  "memoryFile": ".agents/context/memory.md",
  "memoryReadme": ".agents/context/README.md",
  "budgetLines": 80,
  "ownershipDoc": "docs/KNOWLEDGE_MAP.md",
  "canonicalDocs": [
    { "path": "AGENTS.md", "owns": "commands, conventions, standing discipline" },
    { "path": "CONTEXT.md", "owns": "domain vocabulary, glossary, ADR-lite decisions", "kind": "vocabulary" },
    { "path": "ARCHITECTURE.md", "owns": "module seams, contracts, dependency direction", "kind": "architecture" },
    { "path": "DESIGN.md", "owns": "aesthetic thesis, semantic token rules, primitives, anti-patterns", "kind": "design" },
    { "path": "docs/KNOWLEDGE_MAP.md", "owns": "doc ownership routing" }
  ],
  "planSources": [".agents/plans/*.plan.md"],
  "qualityGate": [
    "npm run lint",
    "npm test",
    "node .agents/context/keel.mjs check",
    "node .agents/context/keel.mjs doctor --ci"
  ],
  "driftRegistry": ".agents/context/drift-registry.json",
  "patternPromotionTarget": "AGENTS.md",
  "neverStage": [".env", ".env.local", ".npmrc", ".next/", "node_modules/", "*.tsbuildinfo"],
  "releaseNotesFile": null,
  "commitFooter": null
}
```

## Field Reference

| Field | Type | Meaning |
|---|---|---|
| `projectName` | string | Heading and report label. |
| `configVersion` | semver string | `KIT_VERSION` recorded at setup/upgrade (visibility for `doctor`). |
| `memoryMode` | `"tracked"` \| `"local"` | `"tracked"` commits `.agents/context/memory.md` (solo repos). `"local"` uses gitignored `.agents/context/memory.local.md` plus PR handoff notes (collaborators/PRs). |
| `memoryFile` | repo-relative path | Single flat memory file. |
| `memoryReadme` | repo-relative path | Short conventions doc beside the memory file. |
| `budgetLines` | positive number | Line ceiling (default `80`). `keel.mjs check` also enforces max 1 Session State bullet and max 300 chars per bullet. |
| `ownershipDoc` | path \| `null` | Knowledge map routing doc (`docs/KNOWLEDGE_MAP.md`). |
| `canonicalDocs` | array of `{path, owns, kind?}` | Authoritative docs memory defers to. Optional `kind`: `"vocabulary"`, `"architecture"`, `"design"`. At most one entry per `kind`. |
| `planSources` | string array (globs) | Active plan/spec locations scanned by `status` and `wrap-up`. |
| `qualityGate` | string array (shell commands) | Run in order by `wrap-up`. Use `"node .agents/context/keel.mjs check"` so CI and agents run offline. |
| `driftRegistry` | path \| `null` | Path to `.agents/context/drift-registry.json`. |
| `patternPromotionTarget` | path | Default destination for cross-cutting patterns promoted during `wrap-up`. |
| `neverStage` | string array | Paths/globs `wrap-up` leaves unstaged. |
| `releaseNotesFile` | path (`.md`/`.html`) \| `null` | Optional stakeholder-facing living changelog maintained by `wrap-up`. |
| `commitFooter` | string \| `null` | Optional commit trailer. Defaults to `null`. |

## Validation Rules

- `projectName`, `memoryFile`, and positive `budgetLines` are required.
- In `"local"` mode, `memoryFile` must be gitignored and untracked; in `"tracked"` mode, keep it git-tracked.
- Every `canonicalDocs[].path`, `ownershipDoc`, and `driftRegistry` must exist on disk.
- Prefer `"node .agents/context/keel.mjs check"` in `qualityGate` so CI runs offline with zero installs.
