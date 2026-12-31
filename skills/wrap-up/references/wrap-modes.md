# Wrap Modes

Pick the lightest mode that keeps the repo honest and safe.

| Mode | When to use | Checks | Docs & Memory | Git |
|---|---|---|---|---|
| **`wrap lite`** | Quick mid-feature pause, checkpoint before stepping away | Fast `node .agents/context/keel.mjs check` (drift + memory + tracked-secret guard) | Replace the 1 `Session State` bullet + update `Next Session` | Optional local checkpoint commit; skip push unless asked |
| **`full wrap`** | End of coding session (`"wrap up"`, `"done for today"`) | Every command in `qualityGate` (includes `keel.mjs check`) | Check if any term/seam/design rule settled and promote to canonical docs; rewrite memory within budget | Stage explicitly, commit cleanly, ask before pushing |
| **`sprint wrap`** | Milestone, launch, or version bump | Full `qualityGate` (plus `npm audit` / CI check when present) | Same as `full wrap`, plus draft plain-English release notes / changelog entry | Commit + release tag/PR summary on confirmation |

## Day 1 note

If the user just ran `/keel-solo:setup`, built something, and asks to wrap up
**without** ever running `/keel-solo:session-start`:
- Do not complain or ask them to run `session-start` retroactively.
- Proceed straight through wrap-up (there is simply no lock to release).
