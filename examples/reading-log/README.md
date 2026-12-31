# Reading Log — Worked Keel Solo Example

A realistic solo-builder blueprint generated with `/keel-solo:setup` for a
**Next.js + PWA + Supabase + Gemini AI** personal reading and notes app
(`memoryMode: "tracked"`).

Inspect these files to see how Keel Solo translates plain-English answers into
concrete guardrails — with zero bloat:

- [`AGENTS.md`](AGENTS.md) — universal context pointers & standing discipline
- [`CONTEXT.md`](CONTEXT.md) — domain glossary + 1 ADR-lite
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — hardened Supabase `src/data/` seam, Gemini `src/ai/` seam, optional Supabase Auth seam, and seam contract tests
- [`DESIGN.md`](DESIGN.md) — Modern Web Guidance design rules & PWA ergonomics
- [`docs/KNOWLEDGE_MAP.md`](docs/KNOWLEDGE_MAP.md) — doc ownership table
- [`.agents/out-of-scope.md`](.agents/out-of-scope.md) — deferred v2 features
- [`.agents/context/config.json`](.agents/context/config.json) — config schema
- [`.agents/context/drift-registry.json`](.agents/context/drift-registry.json) — 5 declarative check families in action
- [`.agents/context/memory.md`](.agents/context/memory.md) — compact session memory (`<= 80` lines)
- [`.env.example`](.env.example) — server-only key names with empty values

Try running Keel Solo against this folder directly from the repository root:

```bash
node scripts/keel.mjs status examples/reading-log
node scripts/keel.mjs check examples/reading-log
node scripts/keel.mjs doctor examples/reading-log --ci
```
