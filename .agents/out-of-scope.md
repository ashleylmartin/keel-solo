# Out of Scope

Decisions explicitly declined for Keel Solo to keep it lean, universal, and beginner-friendly:

- **Enterprise / vendor-specific plugin manifests or legacy v1 migration shims** — Keel Solo starts clean on Agent Plugins `1.0.0` + `.claude-plugin/plugin.json`.
- **Mandatory login walls or SaaS backends** — Keel Solo runs 100% offline with zero accounts, zero telemetry, and built-in `node:*` modules only.
- **AST-heavy parser dependencies in `scripts/keel.mjs`** — declarative zero-dependency checks keep vendored installs instant across every repo and CI runner.
- **Cross-skill `../` references** — every skill folder stays 100% self-contained for single-skill installers.
