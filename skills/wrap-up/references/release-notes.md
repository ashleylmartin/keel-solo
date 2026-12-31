# Release Notes & Milestone Summary Template

Used only in **`sprint wrap`** mode. Write for a future human (including your
future self 3 months from now) — plain English first, file paths second.

## Steps

1. Review commits since the last tag (or initial commit if none exists):
   ```bash
   git describe --tags --abbrev=0 2>/dev/null || echo "NO_TAGS"
   git log <last-tag>..HEAD --oneline
   ```
   (If `NO_TAGS`, inspect `git log --oneline -n 30`.)
2. Group changes under only the headings that have real entries:
   - **Added** — new user-facing features or capabilities
   - **Changed** — noticeable behavior or architecture improvements
   - **Fixed** — bugs resolved
   - **Security / Safety** — secret handling, auth, RLS, AI spend caps
3. If the repo uses Changesets (`.changeset/`), remind the user or run
   `npx changeset` only on confirmation.
4. Keep each bullet 1 line: **what changed** + optional 1-clause *why*. Never
   claim a feature shipped if its test or build failed.
