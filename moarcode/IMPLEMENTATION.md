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
- [ ] Create `/workspace/symspell-ts/` directory
- [ ] Create `package.json` (name: `symspell-ts`, ESM output)
- [ ] Create `tsconfig.json` (strict mode, ES2020 target)
- [ ] Set up build script (tsc)
- [ ] Set up test runner (vitest)
- [ ] Create `src/index.ts` as the public entry point

**Acceptance Criteria:**
- [ ] `npm install` succeeds
- [ ] `npm run build` produces JS output
- [ ] `npm test` runs (even if no tests yet)
- [ ] Code review clean

---

### M2: Edit Distance Algorithms

**Goal:** Port the SoftWx.Match edit distance implementations.

**Tasks:**
- [ ] Port `Helpers` (prefixSuffixPrep, toSimilarity, toDistance, null-handling)
- [ ] Port `Levenshtein` class (both Distance overloads — unbounded and maxDistance-bounded)
- [ ] Port `DamerauOSA` class (both Distance overloads — unbounded and maxDistance-bounded, including transposition logic)
- [ ] Port `EditDistance` wrapper class with `DistanceAlgorithm` enum
- [ ] Write unit tests verifying distance calculations match C# behavior

**Acceptance Criteria:**
- [ ] All edit distance tests pass
- [ ] Both Levenshtein and DamerauOSA produce identical results to C# for known inputs
- [ ] Code review clean

---

### M3: Core SymSpell — Dictionary Building

**Goal:** Port the dictionary data structures and loading.

**Tasks:**
- [ ] Port `SuggestItem` class with compareTo logic
- [ ] Port `ChunkArray<T>` class
- [ ] Port `SuggestionStage` class (Add, CommitTo)
- [ ] Port `SymSpell` constructor and all private fields (words, deletes, belowThresholdWords, etc.)
- [ ] Port `GetStringHash` (FNV-1a with compactMask)
- [ ] Port `Edits` / `EditsPrefix` (delete generation)
- [ ] Port `CreateDictionaryEntry`
- [ ] Port `LoadDictionary` (from string line-by-line — accept string content rather than file path, since this is a library)
- [ ] Port `LoadBigramDictionary` (same approach)
- [ ] Port `CreateDictionary` (from plain text)
- [ ] Port `ParseWords` regex
- [ ] Port `PurgeBelowThresholdWords`
- [ ] Port `CommitStaged`
- [ ] Write tests: create entries, verify word counts, verify threshold behavior

**Acceptance Criteria:**
- [ ] Can load the bundled English frequency dictionary
- [ ] WordCount / EntryCount match expected values
- [ ] Code review clean

---

### M4: Lookup (Single-Word Correction)

**Goal:** Port the core `Lookup` method.

**Tasks:**
- [ ] Port `Lookup(input, verbosity, maxEditDistance, includeUnknown)`
- [ ] Port `DeleteInSuggestionPrefix` helper
- [ ] Port all three `Verbosity` modes (Top, Closest, All)
- [ ] Write tests replicating the C# NUnit tests:
  - SharedPrefix retains counts
  - Additional counts don't add word again / do increase count / don't overflow
  - Verbosity controls result count
  - Lookup returns most frequent
  - Lookup finds exact match
  - Lookup doesn't return non-word deletes
  - Lookup doesn't return low-count words

**Acceptance Criteria:**
- [ ] All C# unit test equivalents pass
- [ ] Code review clean

---

### M5: LookupCompound (Multi-Word Correction)

**Goal:** Port compound-aware spelling correction.

**Tasks:**
- [ ] Port `LookupCompound(input, editDistanceMax)`
- [ ] Handle the three cases: inserted space, omitted space, independent terms
- [ ] Bigram probability ranking
- [ ] Write tests with known compound correction inputs

**Acceptance Criteria:**
- [ ] Compound corrections match C# behavior for test cases
- [ ] Code review clean

---

### M6: WordSegmentation

**Goal:** Port the word segmentation algorithm — the user's primary feature.

**Tasks:**
- [ ] Port `WordSegmentation(input, maxEditDistance, maxSegmentationWordLength)`
- [ ] Port the circular-buffer / triangular-matrix approach faithfully
- [ ] Port ligature normalization (NFKC)
- [ ] Port case preservation (uppercase first letter)
- [ ] Port punctuation / apostrophe adjacency handling
- [ ] Port the `N` constant (1024908267229)
- [ ] Port probability log-sum calculation
- [ ] Write extensive tests:
  - Basic segmentation: "thequickbrownfox" -> "the quick brown fox"
  - With misspellings: "thequickbrownfoks" -> "the quick brown fox"  (corrected + segmented)
  - With existing spaces: "the quick brown fox" -> preserved
  - Edge cases: empty string, single char, very long input
  - Punctuation handling
  - Case preservation

**Acceptance Criteria:**
- [ ] Segmentation results match C# for all test cases
- [ ] Performance is reasonable (no exponential blowup)
- [ ] Code review clean

---

### M7: Public API & Package Finalization

**Goal:** Clean up exports, types, and make the package ready for use.

**Tasks:**
- [ ] Export all public types from `src/index.ts` (SymSpell, SuggestItem, Verbosity, DistanceAlgorithm, WordSegmentation result type)
- [ ] Add JSDoc comments on all public methods
- [ ] Ensure the frequency dictionary text files are accessible (copy to package or document how to load)
- [ ] Add a brief usage example in a `README.md` (only because this is a standalone package)
- [ ] Final `npm run build` + `npm test` pass
- [ ] Run code review loop until clean

**Acceptance Criteria:**
- [ ] Package builds cleanly with no TS errors
- [ ] All tests pass
- [ ] Public API is well-typed and documented
- [ ] Code review clean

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
- [ ] Install .NET 9.0 SDK via `dotnet-install.sh`
- [ ] Verify the C# SymSpell solution builds (`dotnet build`)
- [ ] Create `extended-tests/` directory structure
- [ ] Create `generator/FixtureGenerator.csproj` — net9.0 console app with `<ProjectReference>` to `/workspace/SymSpell/SymSpell/SymSpell.csproj` and System.Text.Json
- [ ] Create `extended-tests/package.json`, `tsconfig.json`, `vitest.config.ts`
- [ ] `npm install` in extended-tests
- [ ] Create `generate-fixtures.sh` wrapper script

#### M8.2: C# Fixture Generator — Lookup

**Tasks:**
- [ ] `Program.cs`: load both dictionaries (capacity=83000, maxED=2, prefixLength=7)
- [ ] Use seeded PRNG (seed=42) for all randomized perturbations
- [ ] Generate `lookup.json` with ~1,200 test cases:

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

- [ ] Fixture format per case: `{ id, category, input, verbosity, maxEditDistance, expectedResults: [{term, distance, count}] }`
- [ ] Sort stability tiebreaker: if two results share (distance, count), sort by term before serializing

#### M8.3: C# Fixture Generator — LookupCompound

**Tasks:**
- [ ] Generate `lookup-compound.json` with ~100 test cases:

| Category | Count | Description |
|---|---|---|
| `merged_words` | 30 | Two-word bigrams, space stripped |
| `split_word` | 20 | Single words, space inserted at mid |
| `typo_phrase` | 30 | Multi-word phrases with single typo |
| `known_cases` | 10 | Hand-picked from C# tests/demos |
| `edge_cases` | ~5 | "", single word, unknown words |

- [ ] Fixture format per case: `{ id, category, input, maxEditDistance, expected: {term, distance, count} }`

#### M8.4: C# Fixture Generator — WordSegmentation

**Tasks:**
- [ ] Generate `word-segmentation.json` with ~100 test cases:

| Category | Count | Description |
|---|---|---|
| `no_typos` | 30 | Multi-word phrases, spaces stripped |
| `with_typos` | 20 | Space-stripped + single typo added |
| `long_text` | 10 | 8+ word sentences concatenated |
| `preserved_spaces` | 10 | Already-correct text |
| `edge_cases` | ~10 | "", single char, apostrophes |

- [ ] Fixture format: `{ id, category, input, maxEditDistance, expected: {segmentedString, correctedString, distanceSum, probabilityLogSum} }`
- [ ] `probabilityLogSum` serialized as **string** via `((double)result.probabilityLogSum).ToString("R")` to preserve full precision

#### M8.5: TypeScript Golden Tests

**Tasks:**
- [ ] `tests/helpers.ts`: singleton SymSpell setup (loads both dicts), fixture reader, verbosity mapper. Uses ESM `import.meta.url` for `__dirname`.
- [ ] Import from `../../symspell-ts/src/index.js` (direct source, no npm dep)
- [ ] `golden-lookup.test.ts`: load `lookup.json`, `it.each(cases)("$id", ...)`, exact match on term/distance/count/array order
- [ ] `golden-compound.test.ts`: load `lookup-compound.json`, exact match on term/distance; count tolerance ±1
- [ ] `golden-segmentation.test.ts`: load `word-segmentation.json`, exact match on strings and distanceSum; `toBeCloseTo(expected, 8)` for probabilityLogSum
- [ ] All tests pass

#### M8.6: generate-fixtures.sh + End-to-End

**Tasks:**
- [ ] `generate-fixtures.sh`: check for dotnet, install if missing, `cd generator && dotnet run -c Release`
- [ ] Full round-trip: `./generate-fixtures.sh && npm test` passes
- [ ] Commit fixtures to git so tests can run without dotnet

**Acceptance Criteria:**
- [ ] ~1,400 golden test cases across three APIs
- [ ] All TS tests match C# golden output
- [ ] `generate-fixtures.sh` is self-contained and idempotent
- [ ] Code review clean
