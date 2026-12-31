# Optional CI Workflow & Portable Hooks

Keel Solo vendors `.agents/context/keel.mjs` directly into the repo so CI, git
hooks, and every agent harness call the exact same zero-dependency script.

## GitHub Actions CI (`.github/workflows/keel.yml`)

```yaml
name: Keel Solo Context Checks

on:
  pull_request:
  push:
    branches:
      - main

jobs:
  keel:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: node .agents/context/keel.mjs check
      - run: node .agents/context/keel.mjs doctor --ci
```

## Portable Agent Hooks (opt-in)

Both hook subcommands silently no-op outside configured repos, never rebase,
and never auto-commit or push (preserving confirm-before-push diff review).

### Claude Code (`.claude/settings.json`)

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "",
        "hooks": [{ "type": "command", "command": "node .agents/context/keel.mjs hook session-start", "timeout": 15 }]
      }
    ],
    "PreCompact": [
      {
        "matcher": "",
        "hooks": [{ "type": "command", "command": "node .agents/context/keel.mjs hook pre-compact", "timeout": 5 }]
      }
    ]
  }
}
```

### Antigravity / Codex / Cursor (`hooks.json` / `.agents/hooks.json`)

Bind session-start or pre-compact shell events to:
- `node .agents/context/keel.mjs hook session-start`
- `node .agents/context/keel.mjs hook pre-compact`

### Git `pre-push` hook (harness-agnostic fallback)

```bash
#!/bin/sh
node .agents/context/keel.mjs check && node .agents/context/keel.mjs doctor --ci
```

Always leave hook installation to the user's explicit confirmation — never
modify workspace harness settings silently.
