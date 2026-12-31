# Guided Solo Setup Interview

Loaded by `setup` on empty, early, or greenfield personal repos. Turns
plain-English product answers into real domain docs, hardened seams, AI/auth
safety rules, UI standards, and scope guardrails — without demanding jargon
up front.

## Tone & pacing (Plain-English + 1-line "Why")

- Speak everyday English. Skip jargon like `memoryMode`, `qualityGate`, or
  `ADR-lite` during the interview — translate answers into config behind the
  scenes.
- Keep defaults fast and concise, and include a **1–2 sentence plain-English
  "why"** whenever introducing a seam, security boundary, or trade-off so the
  repo teaches best practices naturally as you build.
- Reassure the user up front: *"It's 100% fine to say 'not sure yet' on
  anything — I'll pick a safe, easy-to-change default."*
- Lead every multiple-choice question with a clear recommended default.

---

## Round 1 — The Idea, Collaboration, Auth, AI & Devices

1. **Q1 — What are you building & who uses it?**
   - 1–2 plain sentences (plus project name if not obvious from the folder).
2. **Q2 — Just you, or collaborators / PRs too?**
   - *"Just me"* (default for personal projects) → quietly sets
     `memoryMode: "tracked"` (`.agents/context/memory.md`).
   - *"Collaborators / PR branches"* → quietly sets `memoryMode: "local"`
     (gitignored `.agents/context/memory.local.md` + PR handoff) and enables
     `.github/workflows/keel.yml`.
3. **Q3 — Sign-in, AI features & devices:**
   - **Sign-in:** default *No login / local-first* for solo tools; offer **Clerk**,
     **Better Auth**, **Firebase Auth**, or **Supabase Auth** when multi-user
     login is needed (see `./auth-and-ai.md`).
   - **AI features:** ask if it calls Gemini, OpenAI, or Anthropic (triggers
     the `src/ai/` seam + key/spend safety rules in `./auth-and-ai.md`).
   - **Devices:** desktop + mobile browser, installable **PWA**, or terminal
     CLI / script (see `./app-shapes.md`).

---

## Round 2 — 5 Plain-English Questions That Build Solid Engineering Habits

If your harness caps structured questions per call, split Round 2 across two
back-to-back calls in the same turn rather than dropping a question.

1. **N1 — Core nouns & confusing words**
   - Ask: *"What are the 3–5 main 'things' this app tracks, and are there any
     words you don't want mixed up? (Example: Book vs. Item, Highlight vs. Quote,
     Note vs. Task.)"*
   - **Behind the scenes:** Glossary rows in `CONTEXT.md` plus unambiguous
     `bannedSynonyms` rules in `drift-registry.json`.
2. **N2 — The #1 flow & scariest mistake**
   - Ask: *"Walk through the #1 thing a user does start-to-finish, and the
     worst mistake this app must never allow (example: leaking an API key to
     the browser, losing unsaved edits, or an AI retry loop running up a bill)."*
   - **Behind the scenes:** invariants, error-handling expectations, and seam
     contracts in `ARCHITECTURE.md` (with a 1-line "why").
3. **N3 — Data source & read vs. write**
   - Ask: *"Where does data live (local-first / SQLite, Supabase, Firebase,
     Neon/Postgres, or sample data for now) — and is this read-only or saving
     edits?"*
   - **Behind the scenes:** picks **Vite + React** vs **Next.js** vs **CLI**
     via `./app-shapes.md`, seeds `src/data/` (plus `src/ai/` if using LLMs),
     seeds `.env.example` (variable names only, empty values) for server-only
     secrets, records honest-failure & seam-test expectations in
     `ARCHITECTURE.md`, and prepares `ui-no-direct-data` / `ui-no-direct-ai` /
     `no-public-secret-env`.
4. **N4 — Visual vibe & pet peeves** *(skip for CLI/non-UI tools)*
   - Ask: *"Pick a vibe (calm reading log, crisp dashboard, thumb-friendly
     mobile tool) or share colors/references you like — plus any UI pet peeves."*
   - **Behind the scenes:** Aesthetic Thesis, modern CSS/HTML/PWA rules, and
     Anti-Patterns in `DESIGN.md` + `no-raw-hex-in-ui` / `no-100vh-mobile-clipping`.
5. **N5 — v1 must-haves & explicit not-yets**
   - Ask: *"What 2–3 things make v1 fun and useful, and what 1–2 things should
     we deliberately save for later?"*
   - **Behind the scenes:** `Next Session` priorities in memory and a starter
     `.agents/out-of-scope.md` preventing Day-1 scope creep.

---

## Plain-English Project Blueprint Preview (show instead of raw JSON)

Before writing any files, show this crisp summary and ask for confirmation:

```markdown
### Project Blueprint — <Project Name>
- **App Shape & Hosting:** <e.g., Next.js + PWA on Vercel free tier | Local Node CLI>
- **User Auth:** <e.g., No login (solo local-first) | Supabase Auth / Clerk / Better Auth>
- **Data Seam:** <e.g., Supabase behind src/data/ (server-only key) | Local JSON/SQLite fake>
- **AI API Seam:** <e.g., Gemini behind src/ai/ (server-only key, max tokens/retries) | None>
- **Key Terms & Avoided Synonyms:** <list from N1, or "starter skeleton">
- **Never-Allow Rules:** <invariants from N2 + browser secret protection>
- **Visual Vibe:** <thesis + anti-patterns from N4, or "non-UI">
- **v1 Scope & Out-of-Scope:** <must-haves vs. explicit not-yets from N5>

Say **"looks good"** to create these files, tweak anything above, or say
**"show raw config"** if you want to inspect `.agents/context/config.json` first.
```
