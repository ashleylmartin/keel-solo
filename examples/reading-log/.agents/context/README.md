# Memory Conventions

## Key Principle

> If it can be derived from canonical docs or the codebase itself, it does NOT
> belong in memory. Memory stores only ephemeral state — current session, active
> work, and non-obvious gotchas.

## Structure

- `.agents/context/memory.md` (max 80 lines, mode: `tracked`) — the only memory file.

## Rules

1. One file. One Session State bullet (replaced each wrap), max 300 chars per bullet.
2. Ownership of everything else: see `docs/KNOWLEDGE_MAP.md` or `.agents/context/config.json`.
3. History lives in git log; this directory holds no changelog.
4. Run `node .agents/context/keel.mjs check` (or `/keel-solo:wrap-up`) to verify budget and drift.

This file is separate from any harness's built-in memory tool. Write project state here.
