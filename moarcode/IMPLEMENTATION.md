# Implementation Plan

## Project Summary

Faithful TypeScript port of the C# SymSpell library (v6.7.3) by Wolf Garbe.
The user's primary use case is **word segmentation**, so that feature gets special attention and testing.

The port covers:
- Core SymSpell class (Lookup, LookupCompound, WordSegmentation)
- Edit distance algorithms (Damerau-Levenshtein OSA + Levenshtein)
- SuggestionStage / ChunkArray internals
- Dictionary loading from frequency files
- All public API surface from the C# version

Output: A standalone TypeScript package at the workspace root with no runtime dependencies.

## Completed Milestones (M0–M8)

All original build milestones are done. The TS port is feature-complete and validated against 1,400+ C# golden test cases. See git history for details.

---

## M9: Repository Restructure

**Goal:** Clean up the repo now that the port is complete. Remove the C# reference source, hoist the TS module to root, and consolidate tests into a single package.

### Current layout

```
/workspace/
├── SymSpell/                   # Original C# source (standalone git repo)
├── symspell-ts/                # TS module — nested one level deep
│   ├── src/                    # 8 TS source files
│   ├── dist/                   # compiled JS
│   ├── tests/                  # 2 test files
│   ├── package.json, tsconfig.json, vitest.config.ts, README.md
│   └── node_modules/
├── extended-tests/             # Separate package for golden tests
│   ├── generator/              # C# fixture generator (refs ../../SymSpell/)
│   ├── fixtures/               # 3 JSON golden files (~1400 cases)
│   ├── tests/                  # 3 test files + helpers.ts
│   ├── package.json, tsconfig.json, vitest.config.ts
│   └── node_modules/
└── moarcode/
```

### Target layout

```
/workspace/
├── src/                        # TS source (hoisted from symspell-ts/src/)
├── dist/                       # Compiled output
├── tests/                      # All tests — single vitest run
│   ├── edit-distance.test.ts
│   ├── symspell.test.ts
│   └── extended/               # Golden tests (from extended-tests/)
│       ├── helpers.ts
│       ├── golden-lookup.test.ts
│       ├── golden-compound.test.ts
│       ├── golden-segmentation.test.ts
│       ├── fixtures/           # 3 JSON golden files
│       └── generator/          # C# fixture generator (kept for reference)
├── data/                       # Dictionary files (extracted from SymSpell/)
│   ├── frequency_dictionary_en_82_765.txt
│   └── frequency_bigramdictionary_en_243_342.txt
├── package.json                # Single unified package
├── tsconfig.json
├── vitest.config.ts            # With 60s timeout for extended tests
├── README.md
└── moarcode/
```

### M9.1: Extract dictionaries and remove C# source

**Tasks:**
- [x] Create `data/` directory
- [x] Copy `SymSpell/SymSpell/frequency_dictionary_en_82_765.txt` → `data/`
- [x] Copy `SymSpell/SymSpell/frequency_bigramdictionary_en_243_342.txt` → `data/`
- [x] Delete `SymSpell/` directory entirely

**Acceptance Criteria:**
- [x] Dictionary files exist in `data/`
- [x] `SymSpell/` is gone

---

### M9.2: Hoist the TS module to root

**Tasks:**
- [x] Move `symspell-ts/src/` → `src/`
- [x] Move `symspell-ts/tests/` → `tests/`
- [x] Move `symspell-ts/package.json` → root `package.json`
- [x] Move `symspell-ts/tsconfig.json` → root `tsconfig.json`
- [x] Move `symspell-ts/vitest.config.ts` → root `vitest.config.ts`
- [x] Move `symspell-ts/README.md` → root `README.md`
- [x] Delete `symspell-ts/dist/` and `symspell-ts/node_modules/` (will regenerate)
- [x] Delete `symspell-ts/` directory

**Acceptance Criteria:**
- [x] `src/`, `tests/`, config files all at root
- [x] `symspell-ts/` is gone
- [x] `npm install && npm run build` succeeds

---

### M9.3: Consolidate extended tests

**Tasks:**
- [x] Create `tests/extended/` directory
- [x] Move `extended-tests/tests/helpers.ts` → `tests/extended/helpers.ts`
- [x] Move `extended-tests/tests/golden-*.test.ts` → `tests/extended/`
- [x] Move `extended-tests/fixtures/` → `tests/extended/fixtures/`
- [x] Move `extended-tests/generator/` → `tests/extended/generator/`
- [x] Move `extended-tests/generate-fixtures.sh` → `tests/extended/`
- [x] Delete `extended-tests/package.json`, `tsconfig.json`, `vitest.config.ts`, `node_modules/`
- [x] Delete `extended-tests/` directory

**Acceptance Criteria:**
- [x] All golden test files live under `tests/extended/`
- [x] `extended-tests/` is gone
- [x] Only one `package.json` and one `node_modules/` in the repo

---

### M9.4: Fix import paths and config

**Tasks:**
- [x] `tests/symspell.test.ts`: update dictionary paths from `../../SymSpell/SymSpell/` → `../data/`
- [x] `tests/extended/helpers.ts`:
  - SymSpell import: `../../symspell-ts/src/symspell.js` → `../../src/symspell.js`
  - Verbosity import: `../../symspell-ts/src/verbosity.js` → `../../src/verbosity.js`
  - Dictionary paths: `../../SymSpell/SymSpell/` → `../../data/`
  - Fixture path: `../fixtures` → `./fixtures`
- [x] `tests/extended/golden-lookup.test.ts`: type import from `../../symspell-ts/src/symspell.js` → `../../src/symspell.js`
- [x] `tests/extended/golden-compound.test.ts`: same type import fix
- [x] `tests/extended/golden-segmentation.test.ts`: same type import fix
- [x] `vitest.config.ts`: add `testTimeout: 60000` (from extended-tests config)
- [x] Update `.gitignore` to replace old paths with new ones
- [x] Update `tests/extended/generator/FixtureGenerator.csproj`: add a comment explaining that regenerating fixtures requires cloning the C# SymSpell repo (https://github.com/wolfgarbe/SymSpell)
- [x] Update `tests/extended/generator/Program.cs`: fix dictionary, noisy query, and fixtures paths for new layout

**Acceptance Criteria:**
- [x] All imports resolve correctly
- [x] `.gitignore` covers `node_modules/`, `dist/`, generator build artifacts at new paths

---

### M9.5: Verify everything works

**Tasks:**
- [x] `npm install`
- [x] `npm run build` — clean compile
- [x] `npm test` — all 1,599 tests pass (unit + golden)
- [x] Run code review

**Acceptance Criteria:**
- [x] Build succeeds with no errors
- [x] All tests pass (unit tests + ~1,400 golden tests)
- [x] Code review clean
- [x] Commit the restructure
