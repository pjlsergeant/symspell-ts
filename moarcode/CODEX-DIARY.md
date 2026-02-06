# CODEX Diary

Code review history and findings. Updated by Codex during each review.

---

## Accepted / Won't Fix

These findings have been reviewed by the developer and are intentional:

- ESM-only output: CJS was dropped intentionally. Plan updated to reflect ESM-only. Modern TS consumers use ESM.
- Connector punctuation (\p{Pc} other than underscore, e.g., U+203F, U+2054) not included in parseWords regex. These characters are extremely rare in real-world text and the practical impact is negligible.
- Test dictionary file paths are relative to monorepo layout. Acceptable for development; would need vendoring for standalone distribution.

---

## 2026-02-06 20:02:32 UTC

Summary: No implementation code exists yet; only planning/docs are present. Review focuses on plan adherence and process gaps.

Findings:
- M0 acceptance criteria not met: `moarcode/IMPLEMENTATION.md` still shows "Get user confirmation on the plan before proceeding" unchecked. This is a process deviation if any implementation were to start before confirmation.
- No `symspell-ts` project scaffolding exists under `/workspace/`, so milestones M1+ are unstarted. If any code is added, it should follow the plan or the plan should be updated.

Risks/Test Gaps:
- No tests or build configuration exist yet, so there is nothing to execute or review. Once implementation begins, ensure test scaffolding matches the plan before adding functional code.

---

## 2026-02-06 20:20:11 UTC

Summary: Full TypeScript port is present with tests. Review focused on algorithm correctness, edge cases, and plan adherence.

Findings:
- Word segmentation can return `undefined` for empty input or when no dictionary has been loaded (so `maxDictionaryWordLength` is `0`). `arraySize` becomes `0`, the loops never run, and `return compositions[circularIndex]` returns `undefined`. This is a runtime crash for inputs like `""` or when calling segmentation before dictionary load. `symspell-ts/src/symspell.ts:693`. 
- Vitest suites use `__dirname` in an ESM package (`"type": "module"`). In Node ESM, `__dirname` is not defined, so these tests will throw before running. Use `import.meta.url` + `fileURLToPath` instead. `symspell-ts/tests/symspell.test.ts:132`. 
- Public API exports are incomplete relative to `IMPLEMENTATION.md`: `WordSegmentationResult` is not exported from `src/index.ts`, so users can’t type the segmentation result as promised. `symspell-ts/src/index.ts:1`.
- `package.json` is ESM-only despite the plan calling for dual ESM + CJS output. There is no `require` export or CJS build target, so CommonJS consumers cannot import the package as specified in `IMPLEMENTATION.md`. `symspell-ts/package.json:5`.

Risks/Test Gaps:
- No test covers `wordSegmentation("")` or segmentation when the dictionary is empty (no words loaded). These cases currently crash/return `undefined` instead of a safe result. `symspell-ts/src/symspell.ts:693`.

---

## 2026-02-06 20:25:32 UTC

Summary: Implementation remains functional, but there are still plan deviations around packaging and docs.

Findings:
- IMPLEMENTATION.md requires dual ESM + CJS output, but the package is still ESM-only (no CJS build or `require` export). This blocks CommonJS consumers. `symspell-ts/package.json`.
- IMPLEMENTATION.md M7 calls for a usage README and guidance on dictionary assets. There is no `symspell-ts/README.md`, and the frequency dictionary is not packaged or documented for consumers. This is a plan deviation that affects usability. `symspell-ts/README.md` (missing), `symspell-ts/package.json` (no `files`/assets).

Risks/Test Gaps:
- No tests cover `lookupCompound("")` or inputs with only punctuation/whitespace; behavior in those cases remains unspecified.

---

## 2026-02-06 20:31:24 UTC

Summary: Reviewed current TS port against the C# implementation; found two behavioral mismatches in word parsing and segmentation apostrophe handling.

Findings:
- `parseWords` handles underscores differently than C#: the TS regex includes `_` and then strips it, which concatenates tokens (e.g., `foo_bar` -> `foobar`) instead of splitting (`foo`, `bar`). This changes dictionary creation and compound lookup behavior for underscore-containing input. `symspell-ts/src/symspell.ts` (parseWords).
- Word segmentation’s apostrophe adjacency check uses ASCII `'` while the C# logic checks for the right single quotation mark (`\u2019`). Inputs containing curly apostrophes (e.g., `’s`) will be separated with a space instead of being attached to the previous word. `symspell-ts/src/symspell.ts` (wordSegmentation punctuation/apostrophe handling).

Risks/Test Gaps:
- No tests cover underscore-containing input for `createDictionary`/`lookupCompound` or segmentation of text containing `\u2019` (curly apostrophes). These gaps would have caught the mismatches above.

---

## 2026-02-06 20:35:40 UTC

Summary: Reviewed current TS port for behavioral fidelity vs C# and plan adherence. Found Unicode parsing and whitespace handling gaps.

Findings:
- `parseWords` is not faithful to C# `\w` behavior: it only matches Latin ranges plus digits, so words in other scripts (Cyrillic, Greek, CJK, etc.) are dropped during dictionary creation and lookup parsing. This is a functional regression for non-Latin input. `symspell-ts/src/symspell.ts` (parseWords regex).
- `wordSegmentation` treats whitespace as only ASCII space/tab/CR/LF, while C# `Char.IsWhiteSpace` includes many Unicode whitespace characters (e.g., NBSP). This can cause segmentation to insert extra spaces or mis-handle non-ASCII whitespace. `symspell-ts/src/symspell.ts` (wordSegmentation whitespace check).
- Plan deviation: `IMPLEMENTATION.md` M7 calls for JSDoc on all public methods, but several public methods lack JSDoc (e.g., `SuggestItem.compareTo/equals/toString/shallowCopy`, `EditDistance.compare`). This is documentation/quality debt relative to the plan. `symspell-ts/src/suggest-item.ts`, `symspell-ts/src/edit-distance.ts`.

Risks/Test Gaps:
- No tests cover non-Latin scripts or non-ASCII whitespace in `parseWords` / `wordSegmentation`, so the Unicode regressions above are not detected.

---

## 2026-02-06 20:39:21 UTC

Summary: Reviewed current TS port for fidelity and plan adherence, focusing on Unicode handling and test portability.

Findings:
- `parseWords` diverges from .NET `\w` semantics by omitting combining marks (`\p{M}`) and connector punctuation other than underscore. Decomposed characters like "e\u0301" will be split or dropped during dictionary creation/lookup parsing, which is a regression vs C#’s `\w-[[_]]` behavior. `symspell-ts/src/symspell.ts` (parseWords regex).
- `isPunctuation` is a partial approximation of `Char.IsPunctuation`. It misses punctuation outside ASCII/general-punctuation/CJK ranges (e.g., Latin-1 punctuation like `\u00A1`/`\u00BF` or other Unicode punctuation blocks). This changes word segmentation adjacency rules for those characters. `symspell-ts/src/symspell.ts` (isPunctuation).
- Plan deviation: `IMPLEMENTATION.md` M7 requires JSDoc on all public methods, but `SuggestItem.compareTo/equals/toString/shallowCopy` still lack JSDoc. `symspell-ts/src/suggest-item.ts`.

Risks/Test Gaps:
- Tests depend on `../../SymSpell/SymSpell/*` dictionary files; running tests outside this monorepo will fail. Consider bundling fixtures into `symspell-ts/tests/` or guarding tests when the files are missing.
- No tests cover decomposed Unicode (combining marks) or punctuation outside the ASCII/general-punctuation ranges for `parseWords` and `wordSegmentation`, so the Unicode fidelity gaps above are not detected.

---

## 2026-02-06 20:43:24 UTC

Summary: Focused review on parsing fidelity and test portability.

Findings:
- `parseWords` still diverges from C# `\w-[_]` semantics by excluding connector punctuation (`\p{Pc}`) other than underscore. C# `\w` includes all connector punctuation, and the subtraction only removes `_`. This means inputs containing characters like `\u203F` (undertie) or `\u2054` (inverted undertie) will be split in TS but kept as part of a word in C#. `symspell-ts/src/symspell.ts` (parseWords regex).

Risks/Test Gaps:
- Tests still depend on the sibling `../../SymSpell/SymSpell/*` dictionary files; running tests from a standalone clone of `symspell-ts` will fail unless those files are present.
