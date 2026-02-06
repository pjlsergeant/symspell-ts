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

Output: A standalone TypeScript package under `/workspace/symspell-ts/` with no runtime dependencies.

## Milestones

### M0: Understand the Project

**Goal:** Orient to the codebase and confirm a plan with the user.

**Tasks:**
- [x] Read the root CLAUDE.md for project context
- [x] Explore the C# SymSpell codebase — all source files read and understood
- [x] Confirm with user: faithful TS port, emphasis on word segmentation
- [x] Draft milestones in this file
- [x] Get user confirmation on the plan before proceeding

**Acceptance Criteria:**
- [x] Milestones below are filled in with real tasks
- [x] User has confirmed the plan
- [x] Code review clean

---

### M1: Project Scaffolding

**Goal:** Set up the TypeScript project structure.

**Tasks:**
- [x] Create `/workspace/symspell-ts/` directory
- [x] Create `package.json` (name: `symspell-ts`, ESM output)
- [x] Create `tsconfig.json` (strict mode, ES2020 target)
- [x] Set up build script (tsc)
- [x] Set up test runner (vitest)
- [x] Create `src/index.ts` as the public entry point

**Acceptance Criteria:**
- [x] `npm install` succeeds
- [x] `npm run build` produces JS output
- [x] `npm test` runs (even if no tests yet)
- [x] Code review clean

---

### M2: Edit Distance Algorithms

**Goal:** Port the SoftWx.Match edit distance implementations.

**Tasks:**
- [x] Port `Helpers` (prefixSuffixPrep, toSimilarity, toDistance, null-handling)
- [x] Port `Levenshtein` class (both Distance overloads — unbounded and maxDistance-bounded)
- [x] Port `DamerauOSA` class (both Distance overloads — unbounded and maxDistance-bounded, including transposition logic)
- [x] Port `EditDistance` wrapper class with `DistanceAlgorithm` enum
- [x] Write unit tests verifying distance calculations match C# behavior

**Acceptance Criteria:**
- [x] All edit distance tests pass
- [x] Both Levenshtein and DamerauOSA produce identical results to C# for known inputs
- [x] Code review clean

---

### M3: Core SymSpell — Dictionary Building

**Goal:** Port the dictionary data structures and loading.

**Tasks:**
- [x] Port `SuggestItem` class with compareTo logic
- [x] Port `ChunkArray<T>` class
- [x] Port `SuggestionStage` class (Add, CommitTo)
- [x] Port `SymSpell` constructor and all private fields (words, deletes, belowThresholdWords, etc.)
- [x] Port `GetStringHash` (FNV-1a with compactMask)
- [x] Port `Edits` / `EditsPrefix` (delete generation)
- [x] Port `CreateDictionaryEntry`
- [x] Port `LoadDictionary` (from string line-by-line — accept string content rather than file path, since this is a library)
- [x] Port `LoadBigramDictionary` (same approach)
- [x] Port `CreateDictionary` (from plain text)
- [x] Port `ParseWords` regex
- [x] Port `PurgeBelowThresholdWords`
- [x] Port `CommitStaged`
- [x] Write tests: create entries, verify word counts, verify threshold behavior

**Acceptance Criteria:**
- [x] Can load the bundled English frequency dictionary
- [x] WordCount / EntryCount match expected values
- [x] Code review clean

---

### M4: Lookup (Single-Word Correction)

**Goal:** Port the core `Lookup` method.

**Tasks:**
- [x] Port `Lookup(input, verbosity, maxEditDistance, includeUnknown)`
- [x] Port `DeleteInSuggestionPrefix` helper
- [x] Port all three `Verbosity` modes (Top, Closest, All)
- [x] Write tests replicating the C# NUnit tests:
  - SharedPrefix retains counts
  - Additional counts don't add word again / do increase count / don't overflow
  - Verbosity controls result count
  - Lookup returns most frequent
  - Lookup finds exact match
  - Lookup doesn't return non-word deletes
  - Lookup doesn't return low-count words

**Acceptance Criteria:**
- [x] All C# unit test equivalents pass
- [x] Code review clean

---

### M5: LookupCompound (Multi-Word Correction)

**Goal:** Port compound-aware spelling correction.

**Tasks:**
- [x] Port `LookupCompound(input, editDistanceMax)`
- [x] Handle the three cases: inserted space, omitted space, independent terms
- [x] Bigram probability ranking
- [x] Write tests with known compound correction inputs

**Acceptance Criteria:**
- [x] Compound corrections match C# behavior for test cases
- [x] Code review clean

---

### M6: WordSegmentation

**Goal:** Port the word segmentation algorithm — the user's primary feature.

**Tasks:**
- [x] Port `WordSegmentation(input, maxEditDistance, maxSegmentationWordLength)`
- [x] Port the circular-buffer / triangular-matrix approach faithfully
- [x] Port ligature normalization (NFKC)
- [x] Port case preservation (uppercase first letter)
- [x] Port punctuation / apostrophe adjacency handling
- [x] Port the `N` constant (1024908267229)
- [x] Port probability log-sum calculation
- [x] Write extensive tests:
  - Basic segmentation: "thequickbrownfox" -> "the quick brown fox"
  - With misspellings: "thequickbrownfoks" -> "the quick brown fox"  (corrected + segmented)
  - With existing spaces: "the quick brown fox" -> preserved
  - Edge cases: empty string, single char, very long input
  - Punctuation handling
  - Case preservation

**Acceptance Criteria:**
- [x] Segmentation results match C# for all test cases
- [x] Performance is reasonable (no exponential blowup)
- [x] Code review clean

---

### M7: Public API & Package Finalization

**Goal:** Clean up exports, types, and make the package ready for use.

**Tasks:**
- [x] Export all public types from `src/index.ts` (SymSpell, SuggestItem, Verbosity, DistanceAlgorithm, WordSegmentation result type)
- [x] Add JSDoc comments on all public methods
- [x] Ensure the frequency dictionary text files are accessible (copy to package or document how to load)
- [x] Add a brief usage example in a `README.md` (only because this is a standalone package)
- [x] Final `npm run build` + `npm test` pass
- [x] Run code review loop until clean

**Acceptance Criteria:**
- [x] Package builds cleanly with no TS errors
- [x] All tests pass
- [x] Public API is well-typed and documented
- [x] Code review clean

---

### M8: Extended Tests — C# Golden Output Cross-Validation

**Goal:** Prove the TS port is faithful by generating golden output from the C# SymSpell, then verifying the TS port produces identical results on the same inputs — including randomized perturbations.

**Directory:** `/workspace/extended-tests/`

```
extended-tests/
  generator/                    # C# console app (net9.0)
    FixtureGenerator.csproj
    Program.cs
  fixtures/                     # Generated JSON (committed after generation)
    lookup.json
    lookup-compound.json
    word-segmentation.json
  tests/                        # Vitest tests
    helpers.ts                  # Shared: SymSpell setup, fixture loading
    golden-lookup.test.ts
    golden-compound.test.ts
    golden-segmentation.test.ts
  package.json
  tsconfig.json
  vitest.config.ts
  generate-fixtures.sh          # Install dotnet if needed + run generator
```

#### M8.1: Environment + Scaffolding

**Tasks:**
- [x] Install .NET 9.0 SDK via `dotnet-install.sh`
- [x] Verify the C# SymSpell solution builds (`dotnet build`)
- [x] Create `extended-tests/` directory structure
- [x] Create `generator/FixtureGenerator.csproj` — net9.0 console app with `<ProjectReference>` to `/workspace/SymSpell/SymSpell/SymSpell.csproj` and System.Text.Json
- [x] Create `extended-tests/package.json`, `tsconfig.json`, `vitest.config.ts`
- [x] `npm install` in extended-tests
- [x] Create `generate-fixtures.sh` wrapper script

#### M8.2: C# Fixture Generator — Lookup

**Tasks:**
- [x] `Program.cs`: load both dictionaries (capacity=83000, maxED=2, prefixLength=7)
- [x] Use seeded PRNG (seed=42) for all randomized perturbations
- [x] Generate `lookup.json` with ~1,200 test cases:

| Category | Source | Count | Verbosity |
|---|---|---|---|
| `noisy_query` | noisy_query_en_1000.txt col 0 | ~999 | Closest |
| `noisy_query_top` | first 200 of above | 200 | Top |
| `single_delete` | 50 dict words len>=5, delete char at mid | 50 | Top |
| `single_insert` | 30 dict words, insert 'x' at mid | 30 | Top |
| `single_replace` | 30 dict words, replace char 0 with 'z' | 30 | Top |
| `single_transpose` | 30 dict words len>=5, swap chars 1,2 | 30 | Top |
| `exact_match` | 20 common words | 20 | Top |
| `no_match` | 10 gibberish strings | 10 | Top |
| `edge_cases` | "", "a", "z" etc. | ~5 | Top/All |

- [x] Fixture format per case: `{ id, category, input, verbosity, maxEditDistance, expectedResults: [{term, distance, count}] }`
- [x] Sort stability tiebreaker: if two results share (distance, count), sort by term before serializing

#### M8.3: C# Fixture Generator — LookupCompound

**Tasks:**
- [x] Generate `lookup-compound.json` with ~100 test cases:

| Category | Count | Description |
|---|---|---|
| `merged_words` | 30 | Two-word bigrams, space stripped |
| `split_word` | 20 | Single words, space inserted at mid |
| `typo_phrase` | 30 | Multi-word phrases with single typo |
| `known_cases` | 10 | Hand-picked from C# tests/demos |
| `edge_cases` | ~5 | "", single word, unknown words |

- [x] Fixture format per case: `{ id, category, input, maxEditDistance, expected: {term, distance, count} }`

#### M8.4: C# Fixture Generator — WordSegmentation

**Tasks:**
- [x] Generate `word-segmentation.json` with ~100 test cases:

| Category | Count | Description |
|---|---|---|
| `no_typos` | 30 | Multi-word phrases, spaces stripped |
| `with_typos` | 20 | Space-stripped + single typo added |
| `long_text` | 10 | 8+ word sentences concatenated |
| `preserved_spaces` | 10 | Already-correct text |
| `edge_cases` | ~10 | "", single char, apostrophes |

- [x] Fixture format: `{ id, category, input, maxEditDistance, expected: {segmentedString, correctedString, distanceSum, probabilityLogSum} }`
- [x] `probabilityLogSum` serialized as **string** via `((double)result.probabilityLogSum).ToString("R")` to preserve full precision

#### M8.5: TypeScript Golden Tests

**Tasks:**
- [x] `tests/helpers.ts`: singleton SymSpell setup (loads both dicts), fixture reader, verbosity mapper. Uses ESM `import.meta.url` for `__dirname`.
- [x] Import from `../../symspell-ts/src/index.js` (direct source, no npm dep)
- [x] `golden-lookup.test.ts`: load `lookup.json`, `it.each(cases)("$id", ...)`, exact match on term/distance/count/array order
- [x] `golden-compound.test.ts`: load `lookup-compound.json`, exact match on term/distance; count tolerance ±1
- [x] `golden-segmentation.test.ts`: load `word-segmentation.json`, exact match on strings and distanceSum; `toBeCloseTo(expected, 8)` for probabilityLogSum
- [x] All tests pass

#### M8.6: generate-fixtures.sh + End-to-End

**Tasks:**
- [x] `generate-fixtures.sh`: check for dotnet, install if missing, `cd generator && dotnet run -c Release`
- [x] Full round-trip: `./generate-fixtures.sh && npm test` passes
- [x] Commit fixtures to git so tests can run without dotnet

**Acceptance Criteria:**
- [x] ~1,400 golden test cases across three APIs
- [x] All TS tests match C# golden output
- [x] `generate-fixtures.sh` is self-contained and idempotent
- [x] Code review clean
