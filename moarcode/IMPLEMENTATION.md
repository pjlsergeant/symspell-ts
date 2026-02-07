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
- [ ] Create `data/` directory
- [ ] Copy `SymSpell/SymSpell/frequency_dictionary_en_82_765.txt` → `data/`
- [ ] Copy `SymSpell/SymSpell/frequency_bigramdictionary_en_243_342.txt` → `data/`
- [ ] Delete `SymSpell/` directory entirely

**Acceptance Criteria:**
- [ ] Dictionary files exist in `data/`
- [ ] `SymSpell/` is gone

---

### M9.2: Hoist the TS module to root

**Tasks:**
- [ ] Move `symspell-ts/src/` → `src/`
- [ ] Move `symspell-ts/tests/` → `tests/`
- [ ] Move `symspell-ts/package.json` → root `package.json`
- [ ] Move `symspell-ts/tsconfig.json` → root `tsconfig.json`
- [ ] Move `symspell-ts/vitest.config.ts` → root `vitest.config.ts`
- [ ] Move `symspell-ts/README.md` → root `README.md`
- [ ] Delete `symspell-ts/dist/` and `symspell-ts/node_modules/` (will regenerate)
- [ ] Delete `symspell-ts/` directory

**Acceptance Criteria:**
- [ ] `src/`, `tests/`, config files all at root
- [ ] `symspell-ts/` is gone
- [ ] `npm install && npm run build` succeeds

---

### M9.3: Consolidate extended tests

**Tasks:**
- [ ] Create `tests/extended/` directory
- [ ] Move `extended-tests/tests/helpers.ts` → `tests/extended/helpers.ts`
- [ ] Move `extended-tests/tests/golden-*.test.ts` → `tests/extended/`
- [ ] Move `extended-tests/fixtures/` → `tests/extended/fixtures/`
- [ ] Move `extended-tests/generator/` → `tests/extended/generator/`
- [ ] Move `extended-tests/generate-fixtures.sh` → `tests/extended/`
- [ ] Delete `extended-tests/package.json`, `tsconfig.json`, `vitest.config.ts`, `node_modules/`
- [ ] Delete `extended-tests/` directory

**Acceptance Criteria:**
- [ ] All golden test files live under `tests/extended/`
- [ ] `extended-tests/` is gone
- [ ] Only one `package.json` and one `node_modules/` in the repo

---

### M9.4: Fix import paths and config

**Tasks:**
- [ ] `tests/symspell.test.ts`: update dictionary paths from `../../SymSpell/SymSpell/` → `../data/`
- [ ] `tests/extended/helpers.ts`:
  - SymSpell import: `../../symspell-ts/src/symspell.js` → `../../src/symspell.js`
  - Verbosity import: `../../symspell-ts/src/verbosity.js` → `../../src/verbosity.js`
  - Dictionary paths: `../../SymSpell/SymSpell/` → `../../data/`
  - Fixture path: `../fixtures` → `./fixtures`
- [ ] `tests/extended/golden-lookup.test.ts`: type import from `../../symspell-ts/src/symspell.js` → `../../src/symspell.js`
- [ ] `tests/extended/golden-compound.test.ts`: same type import fix
- [ ] `tests/extended/golden-segmentation.test.ts`: same type import fix
- [ ] `vitest.config.ts`: add `testTimeout: 60000` (from extended-tests config)
- [ ] Update `.gitignore` to replace old paths with new ones
- [ ] Update `tests/extended/generator/FixtureGenerator.csproj`: comment out the broken ProjectReference, add a comment explaining that regenerating fixtures requires cloning the C# SymSpell repo (https://github.com/wolfgarbe/SymSpell) and updating the path

**Acceptance Criteria:**
- [ ] All imports resolve correctly
- [ ] `.gitignore` covers `node_modules/`, `dist/`, generator build artifacts at new paths

---

### M9.5: Verify everything works

**Tasks:**
- [ ] `npm install`
- [ ] `npm run build` — clean compile
- [ ] `npm test` — all tests pass (unit + golden)
- [ ] Run code review

**Acceptance Criteria:**
- [ ] Build succeeds with no errors
- [ ] All tests pass (unit tests + ~1,400 golden tests)
- [ ] Code review clean
- [ ] Commit the restructure
