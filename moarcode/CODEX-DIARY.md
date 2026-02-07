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

---

## 2026-02-06 21:10:12 UTC

Summary: Reviewed current TypeScript implementation for constructor validation and plan alignment. Found one input-validation gap and one plan bookkeeping deviation.

Findings:
- `compactLevel` accepts negative values in the TS constructor, which produces an invalid `compactMask` because JS bit-shifts with negative counts wrap modulo 32. In C#, this parameter is a `byte` and cannot be negative. Add a lower-bound check (`compactLevel >= 0`) or clamp to `0` to avoid undefined behavior. `symspell-ts/src/symspell.ts` (constructor).
- `IMPLEMENTATION.md` still shows M1–M7 tasks unchecked despite the implementation and tests being present; the plan is now out of sync with actual progress. `moarcode/IMPLEMENTATION.md`.

Risks/Test Gaps:
- No tests exercise invalid constructor parameters (e.g., negative `compactLevel`), so this bad-input path is currently unguarded.

---

## 2026-02-06 21:13:56 UTC

Summary: Reviewed current TypeScript implementation for correctness and plan adherence. Found a constructor validation gap and a dictionary-loading bounds check risk.

Findings:
- `compactLevel` accepts negative values in `SymSpell` constructor, leading to invalid bit shifts and unpredictable `compactMask` values. In C#, this parameter is a `byte` (non-negative). Add a lower-bound check (`compactLevel >= 0`) or clamp to `0` to avoid undefined behavior. `symspell-ts/src/symspell.ts` (constructor).
- `loadDictionary` and `loadBigramDictionary` only check `lineParts.length >= 2/3` but do not validate that `termIndex`/`countIndex` (and `termIndex + 1` for bigrams) are within bounds. Passing indices outside the line parts will yield `undefined` keys and can throw when `createDictionaryEntry` reads `key.length`. Add explicit index bounds checks or throw a clear error. `symspell-ts/src/symspell.ts` (loadDictionary/loadBigramDictionary).
- Plan deviation: `moarcode/IMPLEMENTATION.md` still shows M1–M7 tasks unchecked even though the implementation and tests exist, leaving the plan out of sync with actual progress.

Risks/Test Gaps:
- No tests cover invalid constructor parameters (e.g., negative `compactLevel`) or invalid dictionary index arguments, so these failure modes are currently unguarded and untested.

---

## 2026-02-06 21:17:53 UTC

Summary: Reviewed current implementation for correctness and plan alignment. Found two input-validation bugs and a lingering documentation/plan mismatch.

Findings:
- `compactLevel` still accepts negative values in `SymSpell` constructor, which yields an invalid `compactMask` because JS bit shifts with negative counts wrap modulo 32. In C#, `compactLevel` is a `byte` (non-negative). Add a lower-bound check (`compactLevel >= 0`) or clamp to `0`. `symspell-ts/src/symspell.ts` (constructor).
- `loadDictionary`/`loadBigramDictionary` do not validate `termIndex`/`countIndex` bounds (or `termIndex + 1` for bigrams). If indices are out of range, `key` becomes `undefined` and `createDictionaryEntry` will throw when reading `key.length`. Add explicit index checks or throw a clear error. `symspell-ts/src/symspell.ts` (loadDictionary/loadBigramDictionary).
- Plan deviation: `IMPLEMENTATION.md` still shows M1–M7 tasks unchecked despite implementation/tests being present. This leaves the plan out of sync with actual progress. `moarcode/IMPLEMENTATION.md`.

Risks/Test Gaps:
- No tests cover negative constructor inputs or invalid dictionary index arguments, so these error paths are untested.

---

## 2026-02-06 21:25:49 UTC

Summary: Reviewed current implementation and extended-tests additions. Found two input-validation bugs still present and a plan/documentation mismatch.

Findings:
- `compactLevel` still accepts negative values in `SymSpell` constructor, which yields invalid `compactMask` values because JS bit shifts with negative counts wrap modulo 32. In C#, `compactLevel` is a `byte` (non-negative). Add a lower-bound check (`compactLevel >= 0`) or clamp to `0`. `symspell-ts/src/symspell.ts:199-214`.
- `loadDictionary`/`loadBigramDictionary` do not validate `termIndex`/`countIndex` bounds (and `termIndex + 1` for bigrams). If indices are out of range, `key` becomes `undefined`, leading to runtime errors (`createDictionaryEntry` reads `key.length`) or incorrect `"undefined"` bigram keys. Add explicit index checks or throw a clear error. `symspell-ts/src/symspell.ts:290-334`.
- Plan deviation: `moarcode/IMPLEMENTATION.md` still shows M1–M8 tasks unchecked despite implementation and tests being present, leaving the plan out of sync with actual progress.

Risks/Test Gaps:
- No tests cover negative constructor inputs or invalid dictionary index arguments, so these failure modes remain untested.

---

## 2026-02-06 21:31:13 UTC

Summary: Reviewed current TS port and extended tests; found input-validation and numeric-parsing gaps in dictionary loading.

Findings:
- `loadDictionary`/`loadBigramDictionary` do not validate `termIndex`/`countIndex` for non-negative integer values. Negative or non-integer indices can create `undefined` keys (e.g., `lineParts[-1]`) or silently skip data. C# would throw on out-of-range access, so TS should throw a `RangeError` early. `symspell-ts/src/symspell.ts:290-334`.
- `loadDictionary`/`loadBigramDictionary` use `parseInt`, which accepts partial tokens (e.g., `"1e3"` -> `1`) unlike C# `Int64.TryParse` which would fail. This can silently corrupt counts. Consider strict integer parsing and rejecting non-integer tokens. `symspell-ts/src/symspell.ts:300-333`.

Risks/Test Gaps:
- No tests cover invalid dictionary index parameters (negative, non-integer, or out-of-range) or malformed numeric count tokens; these cases can silently mis-load data.

---

## 2026-02-06 21:34:26 UTC

Summary: Reviewed current implementation for input validation and dictionary parsing fidelity. Found two gaps in dictionary loading.

Findings:
- `loadDictionary`/`loadBigramDictionary` validate indices only for `>= 0` but accept non-integer/NaN values, which can silently skip all lines or create `undefined` keys via non-integer indexing. C# would throw on invalid indices; TS should reject non-integer, non-finite inputs (e.g., `Number.isInteger` checks). `symspell-ts/src/symspell.ts:297-335`.
- `loadDictionary`/`loadBigramDictionary` use `parseInt`, which accepts partial tokens (e.g., `"1e3"` -> `1`). C# `Int64.TryParse` would fail, so this can silently corrupt counts. Use strict integer parsing (regex + `Number`) or verify full-token parse before accepting. `symspell-ts/src/symspell.ts:303,331`.

Risks/Test Gaps:
- No tests cover invalid/non-integer index arguments or malformed numeric count tokens, so these failure modes remain undetected.

---

## 2026-02-06 21:37:00 UTC

Summary: Reviewed current TS implementation with focus on dictionary loading validation and parsing fidelity.

Findings:
- `loadDictionary`/`loadBigramDictionary` still use `parseInt`, which accepts partial tokens (e.g., `"1e3"` -> `1`, `"123abc"` -> `123`). C# `Int64.TryParse` would reject these, so counts can be silently corrupted. Use strict integer parsing (regex + `Number`) or validate full-token parsing before accepting. `symspell-ts/src/symspell.ts:303,331`.

Risks/Test Gaps:
- No tests cover malformed numeric count tokens (e.g., `1e3`, `123abc`, `+7`, `-5` depending on desired behavior) in dictionary loaders, so silent mis-parses remain undetected.

**Rejected finding — parseInt partial-parse behavior:**
Accepted as won't-fix. The dictionary files shipped with SymSpell always contain clean integer counts. The `parseInt` + `isNaN` guard is sufficient for well-formed input. Switching to strict parsing (e.g., regex + Number) adds complexity with no practical benefit — no real dictionary file contains tokens like `"1e3"` or `"123abc"`. The C# `Int64.TryParse` difference is academic for this use case.

---

## 2026-02-07 10:51:04 UTC

Summary: Reviewed current TypeScript implementation and tests for correctness, plan alignment, and security. No new correctness regressions found relative to the previous review.

Findings:
- No new bugs or logic errors identified in the core implementation.

Risks/Test Gaps:
- Tests still depend on dictionary files under `../../SymSpell/SymSpell/` and will fail if the C# reference repo is absent. Consider vendoring these fixtures or guarding tests when the files are missing. `symspell-ts/tests/symspell.test.ts`, `extended-tests/tests/helpers.ts`.

---

## 2026-02-07 10:57:02 UTC

Summary: Reviewed post-M9.1 repository state (C# source removed, dictionaries extracted). Found broken test fixtures and generator references due to removed `SymSpell/` directory.

Findings:
- `symspell-ts/tests/symspell.test.ts` still loads dictionaries from `../../SymSpell/SymSpell/*`, but `SymSpell/` was deleted in M9.1. Dictionary-loading and LookupCompound/WordSegmentation tests will now fail to locate fixtures. Update paths to `../../data/` or complete M9.4 path migration. `symspell-ts/tests/symspell.test.ts:140-211`.
- `extended-tests/tests/helpers.ts` still points to `../../SymSpell/SymSpell/*`, so golden tests cannot load dictionaries after M9.1. Update to `../../data/` during the M9.4 import-path fix. `extended-tests/tests/helpers.ts:19-23`.
- `extended-tests/generator/FixtureGenerator.csproj` still references the deleted C# project via `<ProjectReference Include="../../SymSpell/SymSpell/SymSpell.csproj" />`. Generator builds will now fail; per M9.4, this should be commented out with a note on cloning the C# repo for regeneration. `extended-tests/generator/FixtureGenerator.csproj:8`.

Risks/Test Gaps:
- Until M9.4 import-path updates are applied, the current repo state cannot run unit or golden tests because the dictionary fixtures are missing at the old paths.

---

## 2026-02-07 11:00:11 UTC

Summary: Reviewed post-M9.2 hoist. Core TS implementation looks unchanged, but test and generator paths still point at removed `SymSpell/` and `symspell-ts/` locations, so test/generator workflows are broken until M9.3/M9.4 land.

Findings:
- `tests/symspell.test.ts` still resolves dictionary paths from `../../SymSpell/SymSpell/*` even though the C# repo was deleted in M9.1. These integration tests now fail to load fixtures. Update to `../data/*` per M9.4. `tests/symspell.test.ts:140-212`.
- `extended-tests/tests/helpers.ts` and the golden test files still import from `../../symspell-ts/src/*` and load dictionaries from `../../SymSpell/SymSpell/*`. With `symspell-ts/` removed and `SymSpell/` deleted, these tests cannot run. Update to `../../src/*` and `../../data/*` per M9.4 (or complete M9.3 consolidation). `extended-tests/tests/helpers.ts:1-23`, `extended-tests/tests/golden-*.test.ts:3`.
- `extended-tests/generator/FixtureGenerator.csproj` still references the deleted `../../SymSpell/SymSpell/SymSpell.csproj`, so generator builds are broken until the reference is commented and guidance added per M9.4. `extended-tests/generator/FixtureGenerator.csproj:8`.

Risks/Test Gaps:
- Until M9.3/M9.4 update import paths and fixture locations, both unit and golden tests are effectively non-runnable in this repo state.

---

## 2026-02-07 11:02:48 UTC

Summary: Reviewed post-M9.3 repo state. Core implementation still looks intact, but multiple path fixes from M9.4 are missing, so tests/generator are broken and vitest timeout isn't applied.

Findings:
- `tests/symspell.test.ts` still loads dictionaries from `../../SymSpell/SymSpell/*` even though `SymSpell/` was deleted in M9.1. These tests will throw on file read. Update to `../data/*`. `tests/symspell.test.ts:64-135, 147-192`.
- `tests/extended/helpers.ts` still imports from `../../symspell-ts/src/*` and loads dictionaries from `../../SymSpell/SymSpell/*`. Both paths are now invalid after M9.2/M9.1. Also, fixtures are now under `tests/extended/fixtures`, but the helper still resolves `../fixtures`, which points at a non-existent `tests/fixtures` directory. `tests/extended/helpers.ts:1-38`.
- `tests/extended/golden-lookup.test.ts`, `golden-compound.test.ts`, and `golden-segmentation.test.ts` still type-import `SymSpell` from `../../symspell-ts/src/symspell.js`, which no longer exists. `tests/extended/golden-*.test.ts:3`.
- `tests/extended/generator/FixtureGenerator.csproj` still references the deleted C# project at `../../SymSpell/SymSpell/SymSpell.csproj`. Generator builds will fail until the reference is commented with guidance per M9.4. `tests/extended/generator/FixtureGenerator.csproj:8`.
- `vitest.config.ts` lacks the `testTimeout: 60000` setting required for the golden tests per M9.4. This can cause long-running golden tests to time out under default settings. `vitest.config.ts`.

Risks/Test Gaps:
- Current test suite and fixture generator are effectively non-runnable due to path regressions; no automated safety net exists until M9.4 fixes land.

---

## 2026-02-07 11:06:20 UTC

Summary: Reviewed post-M9.4 state for generator/test path correctness and plan alignment. Core TS code looks unchanged; fixture generator still references deleted paths.

Findings:
- `tests/extended/generator/FixtureGenerator.csproj` still has an active `<ProjectReference Include="../../SymSpell/SymSpell/SymSpell.csproj" />`. The SymSpell repo was deleted in M9.1, so the generator project cannot build in this repo state. Per M9.4, this reference should be commented out or made conditional with a clear note. `tests/extended/generator/FixtureGenerator.csproj:8-14`.
- `tests/extended/generator/Program.cs` still hardcodes paths to the deleted `SymSpell/` repo and the old `extended-tests/fixtures` directory. After the restructure, dictionaries live under `data/` and fixtures under `tests/extended/fixtures`, so running the generator will fail unless these paths are updated. `tests/extended/generator/Program.cs:10-14`.
- `tests/extended/generator/Program.cs` depends on `SymSpell/SymSpell.Benchmark/test_data/noisy_query_en_1000.txt`, which no longer exists in this repo after M9.1. Fixture generation now requires cloning the C# repo (or vendoring this file). Add a guard with a clear error or update documentation to reflect the external dependency. `tests/extended/generator/Program.cs:12-14`.
- Plan deviation: `moarcode/IMPLEMENTATION.md` still shows M9.1–M9.4 tasks unchecked even though commits M9.1–M9.4 exist in git history, leaving the plan out of sync with actual progress. `moarcode/IMPLEMENTATION.md`.

Risks/Test Gaps:
- The golden fixture generator is effectively non-runnable in the current repo state due to the stale paths and missing C# inputs; future fixture regeneration cannot be validated without manual fixes or additional documentation.

---

## 2026-02-07 12:35:00 UTC

Summary: Reviewed post-M9.4 state with focus on generator/test tooling and repo layout. Core TS implementation appears unchanged; found generator setup issues that prevent fixture regeneration without manual fixes.

Findings:
- `tests/extended/generator/FixtureGenerator.csproj` still includes a live `<ProjectReference Include="../../SymSpell/SymSpell/SymSpell.csproj" />` path that no longer exists after M9.1. Building the generator will fail unless the user manually edits the path. Consider commenting it out by default or making the reference conditional with a clear note. `tests/extended/generator/FixtureGenerator.csproj:8-14`.
- `tests/extended/generator/Program.cs` unconditionally reads `data/noisy_query_en_1000.txt`, which is not present in the repo. This results in a `FileNotFoundException` when generating fixtures. Add a guard with a clear error message and instructions, or include the file in `data/` if it is intended to be required. `tests/extended/generator/Program.cs:16-45, 57`.

Risks/Test Gaps:
- Fixture regeneration remains non-runnable in a clean checkout without extra manual steps (cloning the C# repo and providing the noisy query file). If fixtures need to be regenerated, this will fail fast without a clear, user-friendly error path.
