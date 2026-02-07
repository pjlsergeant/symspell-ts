# symspell-ts

TypeScript port of [SymSpell](https://github.com/wolfgarbe/symspell) v6.7.3 by Wolf Garbe.

Symmetric delete spelling correction algorithm — 1 million times faster than traditional approaches.

## Features

- **Lookup** — single-word spelling correction (Top, Closest, All verbosity modes)
- **LookupCompound** — multi-word compound-aware correction (handles split/merged words)
- **WordSegmentation** — insert missing spaces into concatenated text, with simultaneous spelling correction

## Usage

```typescript
import { SymSpell, Verbosity } from "symspell-ts";
import { readFileSync } from "node:fs";

const symSpell = new SymSpell(83000, 2, 7);

// Load a frequency dictionary (one word per line: "word count")
const dict = readFileSync("frequency_dictionary_en_82_765.txt", "utf-8");
symSpell.loadDictionary(dict, 0, 1);

// Single-word correction
const suggestions = symSpell.lookup("helo", Verbosity.Top, 2);
console.log(suggestions[0].term); // "hello"

// Word segmentation
const result = symSpell.wordSegmentation("thequickbrownfox");
console.log(result.correctedString); // "the quick brown fox"

// Compound correction (requires bigram dictionary)
const bigrams = readFileSync("frequency_bigramdictionary_en_243_342.txt", "utf-8");
symSpell.loadBigramDictionary(bigrams, 0, 2);
const compound = symSpell.lookupCompound("whereis th");
console.log(compound[0].term); // "where is the"
```

## Dictionary Files

This package does not bundle dictionary files. Use the frequency dictionaries from the original SymSpell repository:

- `frequency_dictionary_en_82_765.txt` — 82,765 English words with frequency counts
- `frequency_bigramdictionary_en_243_342.txt` — 243,342 bigrams with frequency counts (needed for `lookupCompound`)

Both are available at https://github.com/wolfgarbe/symspell

## API

### `new SymSpell(initialCapacity?, maxDictionaryEditDistance?, prefixLength?, countThreshold?, compactLevel?)`

### `symSpell.loadDictionary(corpus, termIndex, countIndex, separator?): boolean`

### `symSpell.loadBigramDictionary(corpus, termIndex, countIndex, separator?): boolean`

### `symSpell.lookup(input, verbosity, maxEditDistance?, includeUnknown?): SuggestItem[]`

### `symSpell.lookupCompound(input, editDistanceMax?): SuggestItem[]`

### `symSpell.wordSegmentation(input, maxEditDistance?, maxSegmentationWordLength?): WordSegmentationResult`

## License

MIT — original SymSpell algorithm and C# implementation by Wolf Garbe. SoftWx.Match edit distance algorithms by Steve Hatchett.
