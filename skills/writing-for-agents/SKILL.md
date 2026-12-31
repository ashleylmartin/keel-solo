---
name: writing-for-agents
description: "Standards for writing lean, reliable AGENTS.md instructions and self-contained universal SKILL.md files (Agent Plugins v1.0 / agentskills.io). Prevents bloated instruction files, cross-skill relative path breakage, and prompt-embedded bash fragility. Triggers: write a skill, edit SKILL.md, update AGENTS.md, agent instructions, review skill, new skill, skill conventions."
---

# Keel Solo — Writing for Agents

Keeps `AGENTS.md` and `SKILL.md` files sharp, universal across coding agents,
and maintainable over time.

*Why: bloated instruction files burn context window and dilute the rules that
actually matter; self-contained skills work identically across Antigravity,
Claude Code, Codex, Cursor, VS Code, Gemini CLI, and OpenCode.*

## 1. Rules for `AGENTS.md` (repo root)

- **Universal source of truth:** keep commands, standing discipline, and doc
  pointers inside `AGENTS.md`. If a tool expects `CLAUDE.md`, make it a
  one-line `@AGENTS.md` shim — never duplicate content.
- **Short & high-signal:** link to canonical docs (`CONTEXT.md`,
  `ARCHITECTURE.md`, `DESIGN.md`, `docs/KNOWLEDGE_MAP.md`) instead of pasting
  whole specs into `AGENTS.md`.
- **Keep the Keel Solo marker block intact:** never delete
  `<!-- keel:pointers:start -->` / `<!-- keel:pointers:end -->`.
- **Public-repo safety:** never paste private keys, internal URLs, or personal
  emails into tracked instruction files.

## 2. Rules for every `SKILL.md`

1. **100% self-contained folder:** keep all supporting docs inside that
   skill's own `./references/` and `./scripts/` subdirectories. **Never** use
   cross-skill `../` relative links (some installers copy one skill folder at
   a time).
2. **Minimal YAML frontmatter:** include **only** `name` (exact match to the
   folder name, lowercase kebab-case) and `description` (plain-English intent +
   trigger phrases). Do not add vendor-specific frontmatter keys.
3. **Deterministic logic belongs in scripts:** put repeatable checks, parsing,
   and version syncing in testable scripts (like `scripts/keel.mjs`), not
   fragile multi-line bash snippets pasted inside markdown.
4. **Progressive disclosure:** keep `SKILL.md` focused on the crisp step-by-step
   workflow (`~50–150` lines); push deep tables, templates, and reference lists
   into `./references/*.md`.
5. **Clear completion criteria:** end every skill with concrete, verifiable
   checks (and an honest-failure rule — never fabricate a pass).
6. **Consistent leading words:** reuse Keel Solo's vocabulary: **frontier**,
   **canonical doc**, **ADR-lite**, **active discipline**, **seam**,
   **drift-guard**, **memoryMode**.

## 3. Quick review checklist

- [ ] Frontmatter has `name` + `description` only, and `name` matches folder.
- [ ] Zero `../` links anywhere inside `SKILL.md` or `./references/`.
- [ ] Every referenced `./references/...` or `./scripts/...` file exists.
- [ ] No hardcoded secrets, employer details, or vendor-only assumptions.
- [ ] Ends with concrete completion criteria.

## Completion criteria

- Reviewed or edited `AGENTS.md` / `SKILL.md` passes all 5 checklist items.
- When editing inside a Keel Solo repo itself, `keel.mjs check` (and any test suite) passed.
