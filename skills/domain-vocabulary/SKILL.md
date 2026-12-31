---
name: domain-vocabulary
description: "Active discipline for naming and domain clarity — sharpens fuzzy terms with concrete examples, prevents synonym drift, records 3-part ADR-lite decisions in CONTEXT.md, and optionally adds safe bannedSynonyms rules to drift-registry.json. Includes plain-English explanations and 1-line 'why' notes. Triggers: domain vocabulary, glossary, naming, what should we call this, rename concept, ambiguous term, CONTEXT.md, ADR-lite."
---

# Keel Solo — Domain Vocabulary (`CONTEXT.md`)

An **active discipline**: update `CONTEXT.md` inline the moment a naming
decision settles — never wait until end-of-day wrap-up.

*Why: inconsistent names (calling the same thing a `Book`, an `Item`, and a
`Title` across different files) confuse both humans and AI agents and cause
subtle bugs when schemas drift apart.*

## Step 1: Spot the frontier term

Read `CONTEXT.md` (or check `.agents/context/config.json` for the doc with
`kind: "vocabulary"`). If missing, ask before creating it and adding a
`kind: "vocabulary"` entry to `canonicalDocs`.

Stop and clarify when:
- Two words are used interchangeably for the same thing.
- One word means two different things (e.g., `Account` for both a login and a billing plan).
- A core noun is still `[to sharpen before coding]`.

## Step 2: Stress-test with concrete examples

Ask 1–3 plain-English questions using real user scenarios instead of abstract
jargon:
- *"If a user saves two highlights from the same chapter, are those two separate `Highlight` records or one `Note` with bullets?"*
- *"If someone edits a saved title, should old links or tags follow it, or is it a new record?"*

Explain the trade-off in 1 crisp line (*"Why: choosing one clear noun keeps
database columns, API routes, and UI labels saying the exact same thing."*).

## Step 3: Update `CONTEXT.md` inline

Add or update the Glossary table row and (when non-obvious or hard to reverse)
append a **3-part ADR-lite**:

```markdown
### <Decision title> — <YYYY-MM-DD>
- **Context:** <the confusion or scenario that triggered the decision>
- **Decision:** <exact term or boundary chosen, and what to avoid>
- **Why:** <1–2 plain-English sentences on the trade-off>
```

Keep glossary definitions to **one crisp sentence**.

## Step 4: Optional `drift-guard` rule

Only propose a `bannedSynonyms` entry in `.agents/context/drift-registry.json`
when the avoided word is **specific enough** not to false-positive in normal
English prose or unrelated code comments. Example: prefer banning
`ReadingMemo` over banning `memo` if React's `useMemo` or general prose uses
`memo`.

```json
{
  "term": "Highlight",
  "avoid": ["SavedQuote"],
  "sourceDoc": "CONTEXT.md"
}
```

Confirm before modifying `drift-registry.json`, then run:

```bash
node .agents/context/keel.mjs check
```

## Completion criteria

- `CONTEXT.md` reflects the settled term in `## Glossary` (and ADR-lite when warranted).
- Any new `bannedSynonyms` rule sets `sourceDoc: "CONTEXT.md"` and passed `keel.mjs check`.
- User got a plain-English 1-line "why" for the naming choice.
