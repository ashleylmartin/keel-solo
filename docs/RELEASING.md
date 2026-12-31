# Releasing Keel Solo

Keel Solo uses **Changesets** (`@changesets/cli`) and `scripts/sync-plugin-version.mjs` to keep every manifest, `KIT_VERSION`, config file, and vendored CLI mirror in lockstep.

## Standard Flow

1. Make changes on a branch and add a changeset entry:
   ```bash
   npm run changeset
   ```
   Choose `patch` (bug/docs fixes), `minor` (new skill/rule/CLI capability), or `major` (breaking config/CLI change).
2. Run the full verification gate locally:
   ```bash
   npm run check
   ```
3. Open a PR to `main` and wait for **CI** to pass.
4. Merge to `main`. The **Release** workflow (`.github/workflows/release.yml`) uses `changesets/action@v1` to open a Version Packages PR; merging it publishes the updated `CHANGELOG.md`, git tag, and GitHub Release.

## Manual Fallback (if Actions PR creation is disabled)

```bash
npm run version   # runs changeset version && sync-plugin-version.mjs
npm run check
git add -A && git commit -m "chore: release v<X.Y.Z>"
git push origin main
gh release create v<X.Y.Z> --title "v<X.Y.Z>" --notes-file <notes.md> --latest
```

## Notes

- Never edit `skills/setup/scripts/keel.mjs`, `skills/doctor/scripts/keel.mjs`, or `.agents/context/keel.mjs` by hand — edit `scripts/keel.mjs` and run `npm run sync`.
- Verify `plugin.json` and `.claude-plugin/plugin.json` both match `package.json` (`npm run check-plugin-version`).
