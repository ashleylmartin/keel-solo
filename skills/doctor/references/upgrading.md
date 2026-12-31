# Upgrading Vendored Keel Solo

Keel Solo vendors a zero-dependency copy of `keel.mjs` into each repository at
`.agents/context/keel.mjs` so CI and plugin-free coding agents keep working.
When you update the **Keel Solo plugin** itself, run `upgrade` to refresh the
vendored CLI and `configVersion` in `config.json`.

## Safe two-step workflow

1. **Preview (read-only):**
   ```bash
   node <path-to-plugin-skill>/scripts/keel.mjs upgrade --plan
   ```
   Shows the current vendored `KIT_VERSION`, `configVersion`, and plugin version
   without touching any files.

2. **Apply (after user confirms):**
   ```bash
   node <path-to-plugin-skill>/scripts/keel.mjs upgrade --apply
   ```
   Updates:
   - `.agents/context/keel.mjs` (byte-identical copy of plugin `keel.mjs`, `chmod +x`)
   - `.agents/context/config.json` (`configVersion` only — all custom fields untouched)

3. **Verify:**
   ```bash
   node .agents/context/keel.mjs doctor --ci
   node .agents/context/keel.mjs check
   ```

## Guarantees

- **Idempotent:** running `upgrade` when both versions already match prints
  `Nothing to do.` and exits `0`.
- **Non-destructive:** never overwrites `CONTEXT.md`, `ARCHITECTURE.md`,
  `DESIGN.md`, `AGENTS.md`, `drift-registry.json`, or your memory file.
- **No silent edits:** always preview with `--plan` before `--apply`.
