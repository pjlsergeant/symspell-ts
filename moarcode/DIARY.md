# Development Diary

Progress log for development. Updated after each session.

---

## Session 1 — 2026-02-06

### What was implemented
- Complete TypeScript port of SymSpell v6.7.3 under `/workspace/symspell-ts/`
- All core features: Lookup, LookupCompound, WordSegmentation
- Edit distance algorithms: Levenshtein + Damerau-Levenshtein OSA (faithful ports of SoftWx.Match)
- Dictionary loading from string content (frequency dict + bigram dict)
- Internal data structures: ChunkArray, SuggestionStage, FNV-1a hashing with compact mask
- 47 tests passing (21 edit distance + 26 SymSpell core/integration)
- README with usage examples

### Discoveries / Surprises
- The C# frequency dictionary file starts with a UTF-8 BOM. This caused "the" (the most common English word) to be stored as "\uFEFFthe" and never matched. Fixed by stripping BOM on load.
- C# `\w-[_]` regex character class subtraction has no JS equivalent. Used `\p{L}\p{N}\p{M}` with Unicode flag instead.
- C# `Char.IsPunctuation` maps cleanly to JS `\p{P}` Unicode property escape.
- C# `startsWith("'")` in the segmentation code uses U+2019 (right single quotation mark), not ASCII apostrophe.

### Decisions made
- ESM-only output (dropped CJS from plan). Modern TS consumers use ESM.
- Dictionary loading accepts string content rather than file paths — more flexible for a library.
- Accepted connector punctuation gap (\p{Pc} other than `_`) as negligible real-world impact.

### Code review feedback addressed
- Round 1: Empty input guard for wordSegmentation, ESM `__dirname` fix, export WordSegmentationResult
- Round 2: parseWords underscore handling, apostrophe U+2019 faithfulness
- Round 3: Unicode-aware parseWords with `\p{L}\p{N}\p{M}`, Unicode whitespace check, isPunctuation via `\p{P}`
- Round 4: JSDoc on SuggestItem methods, .gitignore
- Round 5: Accepted connector punctuation gap as won't-fix

### What's next
- Package could be published to npm
- Could vendor dictionary files into the package for standalone use
