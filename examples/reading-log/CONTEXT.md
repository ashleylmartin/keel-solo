# Reading Log — Domain Vocabulary

## Glossary

| Term | Definition | Avoid |
|---|---|---|
| `Book` | A single title in the reader's personal library with author, status, and optional finish date. | `Item` |
| `Highlight` | A verbatim passage saved from a `Book` along with its page or chapter location. | `Quote` |
| `ReadingNote` | The reader's own reflection or AI-assisted summary attached to a `Book` or `Highlight`. | `Memo` |

## Decisions

### Separate `Highlight` from `ReadingNote` — 2026-12-31
- **Context:** Readers often copy a book passage and later write personal thoughts or ask Gemini to summarize themes. Mixing both into one text field blurs what the author wrote vs. what the reader thought.
- **Decision:** Model copied passages as `Highlight` records and personal/AI reflections as `ReadingNote` records linked to a `Book` (and optionally a `Highlight`). Avoid `Quote`, `Memo`, or generic `Item` labels.
- **Why:** Distinct nouns keep Supabase table columns, TypeScript types, and UI screens unambiguous as summaries and search grow.
