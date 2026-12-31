---
name: frontier-interview
description: "Structured clarifying interview to resolve fuzzy product, domain, architecture, or design decisions before coding. Runs in two modes: report-only (prints a clean summary of settled decisions and open risks without touching files) or inline-record (updates CONTEXT.md, ARCHITECTURE.md, or DESIGN.md on confirmation). Triggers: interview me, grill me, frontier interview, clarify requirements, help me decide, stress-test my plan, resolve open questions."
---

# Keel Solo — Frontier Interview

Resolves the **frontier** — the handful of genuinely fuzzy decisions that
could force a painful rewrite if guessed wrong — before writing code.

*Why: five minutes of sharp, plain-English questions beats spending an hour
refactoring the wrong database table, login flow, or UI layout.*

## Step 1: Pick the mode

- **Report-only mode** (default when exploring or comparing options): writes
  **zero** files. Ends with a crisp summary of settled choices, deferred items,
  and remaining risks.
- **Inline-record mode** (when the user asks to lock decisions into the repo):
  after confirming, writes settled choices straight to the right canonical doc
  (`CONTEXT.md`, `ARCHITECTURE.md`, or `DESIGN.md`) as concise entries or
  3-part ADR-lites.

## Step 2: Inspect existing truth first

Before asking anything, skim the relevant canonical docs (`CONTEXT.md`,
`ARCHITECTURE.md`, `DESIGN.md`, `.agents/out-of-scope.md`). Never re-ask
questions the repo already settled.

## Step 3: Ask in crisp, plain-English rounds (max 4 questions per round)

- Use **multiple-choice** or **concrete either/or scenarios** whenever possible,
  putting your recommended option first.
- Add a 1-line **plain-English "why"** so a solo/novice builder learns the
  reason behind each trade-off (e.g., *"Why: putting AI calls behind a server
  route keeps your API key secret so nobody else can spend your credits."*).
- Cover the highest-leverage frontier items first:
  1. **Scope & users:** solo vs multi-user, v1 must-haves vs explicit not-yets
  2. **Core nouns & edge cases:** concrete scenarios that test naming
  3. **Data, auth & AI seams:** storage, server-only secrets, error behavior, spend caps
  4. **Devices & states:** desktop/mobile/PWA, loading/empty/error/offline views
- Accept *"not sure yet"* honestly and mark it as an explicit open item — never
  invent fake certainty.

## Step 4: Deliver the output

- **Report-only:** print **Settled Decisions**, **Still Open / To Sharpen**,
  **Deferred to Later (`out-of-scope`)**, and **Recommended First Slice**.
- **Inline-record:** show the exact doc lines to add, wait for confirmation,
  write them to the owning canonical doc (and `.agents/out-of-scope.md` if
  items were declined), then run `node .agents/context/keel.mjs check`.

## Completion criteria

- No settled repo fact was re-asked unnecessarily.
- No files were modified in report-only mode.
- Inline-record updates were confirmed and verified with `keel.mjs check`.
