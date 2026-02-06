// SymSpell: 1 million times faster through Symmetric Delete spelling correction algorithm
//
// Faithful TypeScript port of the C# SymSpell v6.7.3 by Wolf Garbe
// Original: https://github.com/wolfgarbe/symspell
// License: MIT

import { SuggestItem } from "./suggest-item.js";
import { Verbosity } from "./verbosity.js";
import { EditDistance, DistanceAlgorithm } from "./edit-distance.js";

// ---------- ChunkArray<T> ----------
// A growable list of elements that's optimized to support adds, but not deletes,
// of large numbers of elements, storing data in a way that's friendly to the garbage
// collector (not backed by a monolithic array object), and can grow without needing
// to copy the entire backing array contents from the old backing array to the new.
const CHUNK_SIZE = 4096; // must be a power of 2
const DIV_SHIFT = 12; // number of bits to shift right to do division by ChunkSize

class ChunkArray<T> {
  values: T[][];
  count: number;

  constructor(initialCapacity: number) {
    const chunks = Math.ceil(initialCapacity / CHUNK_SIZE) || 1;
    this.values = [];
    for (let i = 0; i < chunks; i++) this.values.push(new Array<T>(CHUNK_SIZE));
    this.count = 0;
  }

  add(value: T): number {
    if (this.count === this.capacity) {
      this.values.push(new Array<T>(CHUNK_SIZE));
    }
    this.values[this.count >> DIV_SHIFT][this.count & (CHUNK_SIZE - 1)] = value;
    this.count++;
    return this.count - 1;
  }

  clear(): void {
    this.count = 0;
  }

  get(index: number): T {
    return this.values[index >> DIV_SHIFT][index & (CHUNK_SIZE - 1)];
  }

  set(index: number, value: T): void {
    this.values[index >> DIV_SHIFT][index & (CHUNK_SIZE - 1)] = value;
  }

  private get capacity(): number {
    return this.values.length * CHUNK_SIZE;
  }
}

// ---------- SuggestionStage ----------
interface SuggestionStageNode {
  suggestion: string;
  next: number;
}

interface SuggestionStageEntry {
  count: number;
  first: number;
}

export class SuggestionStage {
  private deletes: Map<number, SuggestionStageEntry>;
  private nodes: ChunkArray<SuggestionStageNode>;

  constructor(initialCapacity: number) {
    this.deletes = new Map();
    this.nodes = new ChunkArray<SuggestionStageNode>(initialCapacity * 2);
  }

  get deleteCount(): number {
    return this.deletes.size;
  }

  get nodeCount(): number {
    return this.nodes.count;
  }

  clear(): void {
    this.deletes.clear();
    this.nodes.clear();
  }

  add(deleteHash: number, suggestion: string): void {
    let entry = this.deletes.get(deleteHash);
    if (entry === undefined) entry = { count: 0, first: -1 };
    const next = entry.first;
    entry.count++;
    entry.first = this.nodes.count;
    this.deletes.set(deleteHash, entry);
    this.nodes.add({ suggestion, next });
  }

  commitTo(permanentDeletes: Map<number, string[]>): void {
    for (const [key, entry] of this.deletes) {
      let i: number;
      let suggestions = permanentDeletes.get(key);
      if (suggestions !== undefined) {
        i = suggestions.length;
        const newSuggestions = new Array<string>(suggestions.length + entry.count);
        for (let k = 0; k < suggestions.length; k++) newSuggestions[k] = suggestions[k];
        permanentDeletes.set(key, (suggestions = newSuggestions));
      } else {
        i = 0;
        suggestions = new Array<string>(entry.count);
        permanentDeletes.set(key, suggestions);
      }
      let next = entry.first;
      while (next >= 0) {
        const node = this.nodes.get(next);
        suggestions[i] = node.suggestion;
        next = node.next;
        i++;
      }
    }
  }
}

// ---------- WordSegmentation result type ----------
export interface WordSegmentationResult {
  segmentedString: string;
  correctedString: string;
  distanceSum: number;
  probabilityLogSum: number;
}

// ---------- SymSpell ----------

const defaultMaxEditDistance = 2;
const defaultPrefixLength = 7;
const defaultCountThreshold = 1;
const defaultInitialCapacity = 16;
const defaultCompactLevel = 5;

export class SymSpell {
  // number of all words in the corpus used to generate the frequency dictionary
  // this is used to calculate the word occurrence probability p from word counts c : p=c/N
  public static N = 1024908267229;

  private readonly initialCapacity: number;
  private readonly maxDictionaryEditDistance: number;
  private readonly prefixLength: number;
  private readonly countThreshold: number;
  private readonly compactMask: number;
  private readonly distanceAlgorithm: DistanceAlgorithm = DistanceAlgorithm.DamerauOSA;
  private maxDictionaryWordLength: number = 0;

  // Dictionary that contains a mapping of lists of suggested correction words to the hashCodes
  // of the original words and the deletes derived from them.
  private deletes: Map<number, string[]> | null = null;
  // Dictionary of unique correct spelling words, and the frequency count for each word.
  private readonly words: Map<string, number>;
  // Dictionary of unique words that are below the count threshold for being considered correct spellings.
  private belowThresholdWords: Map<string, number> = new Map();

  public bigrams: Map<string, number> = new Map();
  public bigramCountMin: number = Number.MAX_SAFE_INTEGER;

  /** Maximum edit distance for dictionary precalculation. */
  get maxEditDistance(): number {
    return this.maxDictionaryEditDistance;
  }

  /** Length of prefix, from which deletes are generated. */
  get prefixLen(): number {
    return this.prefixLength;
  }

  /** Length of longest word in the dictionary. */
  get maxLength(): number {
    return this.maxDictionaryWordLength;
  }

  /** Count threshold for a word to be considered a valid word for spelling correction. */
  get countThresholdValue(): number {
    return this.countThreshold;
  }

  /** Number of unique words in the dictionary. */
  get wordCount(): number {
    return this.words.size;
  }

  /** Number of word prefixes and intermediate word deletes encoded in the dictionary. */
  get entryCount(): number {
    return this.deletes?.size ?? 0;
  }

  constructor(
    initialCapacity: number = defaultInitialCapacity,
    maxDictionaryEditDistance: number = defaultMaxEditDistance,
    prefixLength: number = defaultPrefixLength,
    countThreshold: number = defaultCountThreshold,
    compactLevel: number = defaultCompactLevel
  ) {
    if (initialCapacity < 0) throw new RangeError("initialCapacity must be >= 0");
    if (maxDictionaryEditDistance < 0) throw new RangeError("maxDictionaryEditDistance must be >= 0");
    if (prefixLength < 1 || prefixLength <= maxDictionaryEditDistance) throw new RangeError("prefixLength must be > maxDictionaryEditDistance");
    if (countThreshold < 0) throw new RangeError("countThreshold must be >= 0");
    if (compactLevel < 0 || compactLevel > 16) throw new RangeError("compactLevel must be >= 0 and <= 16");

    this.initialCapacity = initialCapacity;
    this.words = new Map();
    this.maxDictionaryEditDistance = maxDictionaryEditDistance;
    this.prefixLength = prefixLength;
    this.countThreshold = countThreshold;
    if (compactLevel > 16) compactLevel = 16;
    // uint.MaxValue >> (3 + compactLevel)) << 2  — using 32-bit unsigned arithmetic
    this.compactMask = ((0xFFFFFFFF >>> (3 + compactLevel)) << 2) >>> 0;
  }

  // ---------- Dictionary building ----------

  /**
   * Create/Update an entry in the dictionary.
   * Returns true if the word was added as a new correctly spelled word.
   */
  createDictionaryEntry(key: string, count: number, staging?: SuggestionStage): boolean {
    if (count <= 0) {
      if (this.countThreshold > 0) return false;
      count = 0;
    }
    let countPrevious = -1;

    // look first in below threshold words, update count, and allow promotion
    if (this.countThreshold > 1) {
      const belowCount = this.belowThresholdWords.get(key);
      if (belowCount !== undefined) {
        countPrevious = belowCount;
        count = Number.MAX_SAFE_INTEGER - countPrevious > count ? countPrevious + count : Number.MAX_SAFE_INTEGER;
        if (count >= this.countThreshold) {
          this.belowThresholdWords.delete(key);
        } else {
          this.belowThresholdWords.set(key, count);
          return false;
        }
      }
    }

    if (countPrevious === -1) {
      const wordCount = this.words.get(key);
      if (wordCount !== undefined) {
        countPrevious = wordCount;
        count = Number.MAX_SAFE_INTEGER - countPrevious > count ? countPrevious + count : Number.MAX_SAFE_INTEGER;
        this.words.set(key, count);
        return false;
      } else if (count < this.countThreshold) {
        this.belowThresholdWords.set(key, count);
        return false;
      }
    }

    // what we have at this point is a new, above threshold word
    this.words.set(key, count);

    if (key.length > this.maxDictionaryWordLength) this.maxDictionaryWordLength = key.length;

    if (this.deletes === null) this.deletes = new Map();

    // create deletes
    const edits = this.editsPrefix(key);
    if (staging) {
      for (const del of edits) staging.add(this.getStringHash(del), key);
    } else {
      for (const del of edits) {
        const deleteHash = this.getStringHash(del);
        const suggestions = this.deletes.get(deleteHash);
        if (suggestions !== undefined) {
          const newSuggestions = new Array<string>(suggestions.length + 1);
          for (let i = 0; i < suggestions.length; i++) newSuggestions[i] = suggestions[i];
          this.deletes.set(deleteHash, newSuggestions);
          newSuggestions[suggestions.length] = key;
        } else {
          this.deletes.set(deleteHash, [key]);
        }
      }
    }
    return true;
  }

  /**
   * Load multiple dictionary entries from a string of word/frequency count pairs (one per line).
   * Merges with any dictionary data already loaded.
   */
  loadDictionary(corpus: string, termIndex: number, countIndex: number, separator?: string): boolean {
    if (!Number.isInteger(termIndex) || termIndex < 0) throw new RangeError("termIndex must be a non-negative integer");
    if (!Number.isInteger(countIndex) || countIndex < 0) throw new RangeError("countIndex must be a non-negative integer");
    // Strip UTF-8 BOM if present
    if (corpus.charCodeAt(0) === 0xFEFF) corpus = corpus.substring(1);
    const staging = new SuggestionStage(16384);
    const lines = corpus.split(/\r?\n/);
    const minParts = Math.max(termIndex, countIndex) + 1;
    for (const line of lines) {
      if (!line) continue;
      const lineParts = separator !== undefined ? line.split(separator) : line.split(/\s+/);
      if (lineParts.length >= minParts) {
        const key = lineParts[termIndex];
        const count = parseInt(lineParts[countIndex], 10);
        if (!isNaN(count)) {
          this.createDictionaryEntry(key, count, staging);
        }
      }
    }
    this.commitStaged(staging);
    return true;
  }

  /**
   * Load multiple bigram dictionary entries from a string of bigram/frequency count pairs (one per line).
   * Merges with any dictionary data already loaded.
   */
  loadBigramDictionary(corpus: string, termIndex: number, countIndex: number, separator?: string): boolean {
    if (!Number.isInteger(termIndex) || termIndex < 0) throw new RangeError("termIndex must be a non-negative integer");
    if (!Number.isInteger(countIndex) || countIndex < 0) throw new RangeError("countIndex must be a non-negative integer");
    // Strip UTF-8 BOM if present
    if (corpus.charCodeAt(0) === 0xFEFF) corpus = corpus.substring(1);
    const lines = corpus.split(/\r?\n/);
    // if default (whitespace) separator, take 2 term parts; otherwise take only one
    const isDefault = separator === undefined;
    const minParts = isDefault ? Math.max(termIndex + 2, countIndex + 1) : Math.max(termIndex, countIndex) + 1;
    for (const line of lines) {
      if (!line) continue;
      const lineParts = isDefault ? line.split(/\s+/) : line.split(separator);
      if (lineParts.length >= minParts) {
        const key = isDefault ? lineParts[termIndex] + " " + lineParts[termIndex + 1] : lineParts[termIndex];
        const count = parseInt(lineParts[countIndex], 10);
        if (!isNaN(count)) {
          this.bigrams.set(key, count);
          if (count < this.bigramCountMin) this.bigramCountMin = count;
        }
      }
    }
    return true;
  }

  /**
   * Load multiple dictionary words from a string containing plain text.
   * Merges with any dictionary data already loaded.
   */
  createDictionary(corpus: string): boolean {
    // Strip UTF-8 BOM if present
    if (corpus.charCodeAt(0) === 0xFEFF) corpus = corpus.substring(1);
    const staging = new SuggestionStage(16384);
    const lines = corpus.split(/\r?\n/);
    for (const line of lines) {
      for (const key of this.parseWords(line)) {
        this.createDictionaryEntry(key, 1, staging);
      }
    }
    this.commitStaged(staging);
    return true;
  }

  /** Remove all below threshold words from the dictionary. */
  purgeBelowThresholdWords(): void {
    this.belowThresholdWords = new Map();
  }

  /** Commit staged dictionary additions. */
  commitStaged(staging: SuggestionStage): void {
    if (this.deletes === null) this.deletes = new Map();
    staging.commitTo(this.deletes);
  }

  // ---------- Lookup ----------

  /**
   * Find suggested spellings for a given input word.
   */
  lookup(input: string, verbosity: Verbosity, maxEditDistance?: number, includeUnknown?: boolean): SuggestItem[] {
    const maxED = maxEditDistance ?? this.maxDictionaryEditDistance;
    const unknown = includeUnknown ?? false;

    if (maxED > this.maxDictionaryEditDistance) throw new RangeError("maxEditDistance cannot be larger than maxDictionaryEditDistance");

    const suggestions: SuggestItem[] = [];
    const inputLen = input.length;
    // early exit - word is too big to possibly match any words
    if (inputLen - maxED > this.maxDictionaryWordLength) {
      if (unknown && suggestions.length === 0) suggestions.push(new SuggestItem(input, maxED + 1, 0));
      return suggestions;
    }

    // quick look for exact match
    let suggestionCount = 0;
    const exactCount = this.words.get(input);
    if (exactCount !== undefined) {
      suggestionCount = exactCount;
      suggestions.push(new SuggestItem(input, 0, suggestionCount));
      if (verbosity !== Verbosity.All) {
        if (unknown && suggestions.length === 0) suggestions.push(new SuggestItem(input, maxED + 1, 0));
        return suggestions;
      }
    }

    // early termination, if we only want to check if word in dictionary or get its frequency
    if (maxED === 0) {
      if (unknown && suggestions.length === 0) suggestions.push(new SuggestItem(input, maxED + 1, 0));
      return suggestions;
    }

    // deletes we've considered already
    const hashset1 = new Set<string>();
    // suggestions we've considered already
    const hashset2 = new Set<string>();
    // we considered the input already in the word.get above
    hashset2.add(input);

    let maxEditDistance2 = maxED;
    let candidatePointer = 0;
    const candidates: string[] = [];

    // add original prefix
    let inputPrefixLen = inputLen;
    if (inputPrefixLen > this.prefixLength) {
      inputPrefixLen = this.prefixLength;
      candidates.push(input.substring(0, inputPrefixLen));
    } else {
      candidates.push(input);
    }

    const distanceComparer = new EditDistance(this.distanceAlgorithm);
    while (candidatePointer < candidates.length) {
      const candidate = candidates[candidatePointer++];
      const candidateLen = candidate.length;
      const lengthDiff = inputPrefixLen - candidateLen;

      // save some time - early termination
      if (lengthDiff > maxEditDistance2) {
        if (verbosity === Verbosity.All) continue;
        break;
      }

      // read candidate entry from dictionary
      const dictSuggestions = this.deletes?.get(this.getStringHash(candidate));
      if (dictSuggestions !== undefined) {
        for (let i = 0; i < dictSuggestions.length; i++) {
          const suggestion = dictSuggestions[i];
          const suggestionLen = suggestion.length;
          if (suggestion === input) continue;
          if (
            Math.abs(suggestionLen - inputLen) > maxEditDistance2 || // input and sugg lengths diff > allowed/current best distance
            suggestionLen < candidateLen || // sugg must be for a different delete string, in same bin only because of hash collision
            (suggestionLen === candidateLen && suggestion !== candidate) // if sugg len = delete len, then it either equals delete or is in same bin only because of hash collision
          )
            continue;
          const suggPrefixLen = Math.min(suggestionLen, this.prefixLength);
          if (suggPrefixLen > inputPrefixLen && suggPrefixLen - candidateLen > maxEditDistance2) continue;

          // C# hashset2.Add(x) returns true if newly added, false if already present.
          // We emulate this with: if (hashset2.has(x)) -> already present (Add returned false)
          // then !Add(x) -> true -> continue. So: if (hashset2.has(x)) continue; hashset2.add(x);

          let distance = 0;
          let min = 0;
          if (candidateLen === 0) {
            //suggestions which have no common chars with input (inputLen<=maxEditDistance && suggestionLen<=maxEditDistance)
            distance = Math.max(inputLen, suggestionLen);
            if (distance > maxEditDistance2 || hashset2.has(suggestion)) continue;
            hashset2.add(suggestion);
          } else if (suggestionLen === 1) {
            if (input.indexOf(suggestion[0]) < 0) distance = inputLen;
            else distance = inputLen - 1;
            if (distance > maxEditDistance2 || hashset2.has(suggestion)) continue;
            hashset2.add(suggestion);
          } else
          //number of edits in prefix ==maxediddistance  AND no identic suffix
          //, then editdistance>maxEditDistance and no need for Levenshtein calculation
          //      (inputLen >= prefixLength) && (suggestionLen >= prefixLength)
          if ((this.prefixLength - maxED === candidateLen)
            && (((min = Math.min(inputLen, suggestionLen) - this.prefixLength) > 1)
                && (input.substring(inputLen + 1 - min) !== suggestion.substring(suggestionLen + 1 - min))
               || ((min > 0) && (input.charCodeAt(inputLen - min) !== suggestion.charCodeAt(suggestionLen - min))
                   && ((input.charCodeAt(inputLen - min - 1) !== suggestion.charCodeAt(suggestionLen - min))
                       || (input.charCodeAt(inputLen - min) !== suggestion.charCodeAt(suggestionLen - min - 1))))))
          {
            continue;
          } else {
            // DeleteInSuggestionPrefix is somewhat expensive, and only pays off when verbosity is Top or Closest.
            if ((verbosity !== Verbosity.All && !this.deleteInSuggestionPrefix(candidate, candidateLen, suggestion, suggestionLen))
                || hashset2.has(suggestion)) continue;
            hashset2.add(suggestion);
            distance = distanceComparer.compare(input, suggestion, maxEditDistance2);
            if (distance < 0) continue;
          }

          // save some time
          if (distance <= maxEditDistance2) {
            suggestionCount = this.words.get(suggestion)!;
            const si = new SuggestItem(suggestion, distance, suggestionCount);
            if (suggestions.length > 0) {
              switch (verbosity) {
                case Verbosity.Closest: {
                  if (distance < maxEditDistance2) suggestions.length = 0;
                  break;
                }
                case Verbosity.Top: {
                  if (distance < maxEditDistance2 || suggestionCount > suggestions[0].count) {
                    maxEditDistance2 = distance;
                    suggestions[0] = si;
                  }
                  continue;
                }
              }
            }
            if (verbosity !== Verbosity.All) maxEditDistance2 = distance;
            suggestions.push(si);
          }
        }
      }

      // add edits
      if (lengthDiff < maxED && candidateLen <= this.prefixLength) {
        if (verbosity !== Verbosity.All && lengthDiff >= maxEditDistance2) continue;

        for (let i = 0; i < candidateLen; i++) {
          const del = candidate.substring(0, i) + candidate.substring(i + 1);
          if (!hashset1.has(del)) {
            hashset1.add(del);
            candidates.push(del);
          }
        }
      }
    }

    if (suggestions.length > 1) suggestions.sort((a, b) => a.compareTo(b));
    if (unknown && suggestions.length === 0) suggestions.push(new SuggestItem(input, maxED + 1, 0));
    return suggestions;
  }

  // ---------- LookupCompound ----------

  /**
   * Find suggested spellings for a multi-word input string (supports word splitting/merging).
   */
  lookupCompound(input: string, editDistanceMax?: number): SuggestItem[] {
    const maxED = editDistanceMax ?? this.maxDictionaryEditDistance;

    // parse input string into single terms
    const termList1 = this.parseWords(input);

    let suggestions: SuggestItem[] = [];
    const suggestionParts: SuggestItem[] = [];
    const distanceComparer = new EditDistance(this.distanceAlgorithm);

    // translate every term to its best suggestion, otherwise it remains unchanged
    let lastCombi = false;
    for (let i = 0; i < termList1.length; i++) {
      suggestions = this.lookup(termList1[i], Verbosity.Top, maxED);

      // combi check, always before split
      if (i > 0 && !lastCombi) {
        const suggestionsCombi = this.lookup(termList1[i - 1] + termList1[i], Verbosity.Top, maxED);

        if (suggestionsCombi.length > 0) {
          const best1 = suggestionParts[suggestionParts.length - 1];
          let best2 = new SuggestItem();
          if (suggestions.length > 0) {
            best2 = suggestions[0];
          } else {
            // unknown word
            best2.term = termList1[i];
            // estimated edit distance
            best2.distance = maxED + 1;
            // estimated word occurrence probability P=10 / (N * 10^word length l)
            best2.count = Math.trunc(10 / Math.pow(10, best2.term.length));
          }

          // distance1=edit distance between 2 split terms and their best corrections
          const distance1 = best1.distance + best2.distance;
          if (
            distance1 >= 0 &&
            (suggestionsCombi[0].distance + 1 < distance1 ||
              (suggestionsCombi[0].distance + 1 === distance1 &&
                suggestionsCombi[0].count > (best1.count / SymSpell.N) * best2.count))
          ) {
            suggestionsCombi[0].distance++;
            suggestionParts[suggestionParts.length - 1] = suggestionsCombi[0];
            lastCombi = true;
            continue; // goto nextTerm
          }
        }
      }
      lastCombi = false;

      // always split terms without suggestion / never split terms with suggestion ed=0 / never split single char terms
      if (suggestions.length > 0 && (suggestions[0].distance === 0 || termList1[i].length === 1)) {
        // choose best suggestion
        suggestionParts.push(suggestions[0]);
      } else {
        // if no perfect suggestion, split word into pairs
        let suggestionSplitBest: SuggestItem | null = null;

        // add original term
        if (suggestions.length > 0) suggestionSplitBest = suggestions[0];

        if (termList1[i].length > 1) {
          for (let j = 1; j < termList1[i].length; j++) {
            const part1 = termList1[i].substring(0, j);
            const part2 = termList1[i].substring(j);
            const suggestionSplit = new SuggestItem();
            const suggestions1 = this.lookup(part1, Verbosity.Top, maxED);
            if (suggestions1.length > 0) {
              const suggestions2 = this.lookup(part2, Verbosity.Top, maxED);
              if (suggestions2.length > 0) {
                // select best suggestion for split pair
                suggestionSplit.term = suggestions1[0].term + " " + suggestions2[0].term;

                let distance2 = distanceComparer.compare(termList1[i], suggestionSplit.term, maxED);
                if (distance2 < 0) distance2 = maxED + 1;

                if (suggestionSplitBest !== null) {
                  if (distance2 > suggestionSplitBest.distance) continue;
                  if (distance2 < suggestionSplitBest.distance) suggestionSplitBest = null;
                }

                suggestionSplit.distance = distance2;
                // if bigram exists in bigram dictionary
                const bigramCount = this.bigrams.get(suggestionSplit.term);
                if (bigramCount !== undefined) {
                  suggestionSplit.count = bigramCount;

                  // increase count, if split corrections are part of or identical to input
                  if (suggestions.length > 0) {
                    if (suggestions1[0].term + suggestions2[0].term === termList1[i]) {
                      suggestionSplit.count = Math.max(suggestionSplit.count, suggestions[0].count + 2);
                    } else if (
                      suggestions1[0].term === suggestions[0].term ||
                      suggestions2[0].term === suggestions[0].term
                    ) {
                      suggestionSplit.count = Math.max(suggestionSplit.count, suggestions[0].count + 1);
                    }
                  } else if (suggestions1[0].term + suggestions2[0].term === termList1[i]) {
                    suggestionSplit.count = Math.max(
                      suggestionSplit.count,
                      Math.max(suggestions1[0].count, suggestions2[0].count) + 2
                    );
                  }
                } else {
                  // The Naive Bayes probability of the word combination
                  suggestionSplit.count = Math.min(
                    this.bigramCountMin,
                    Math.trunc((suggestions1[0].count / SymSpell.N) * suggestions2[0].count)
                  );
                }

                if (suggestionSplitBest === null || suggestionSplit.count > suggestionSplitBest.count)
                  suggestionSplitBest = suggestionSplit;
              }
            }
          }

          if (suggestionSplitBest !== null) {
            suggestionParts.push(suggestionSplitBest);
          } else {
            const si = new SuggestItem();
            si.term = termList1[i];
            si.count = Math.trunc(10 / Math.pow(10, si.term.length));
            si.distance = maxED + 1;
            suggestionParts.push(si);
          }
        } else {
          const si = new SuggestItem();
          si.term = termList1[i];
          si.count = Math.trunc(10 / Math.pow(10, si.term.length));
          si.distance = maxED + 1;
          suggestionParts.push(si);
        }
      }
    }

    const suggestion = new SuggestItem();
    let countProduct: number = SymSpell.N;
    let s = "";
    for (const si of suggestionParts) {
      s += si.term + " ";
      countProduct *= si.count / SymSpell.N;
    }
    suggestion.count = Math.trunc(countProduct);
    suggestion.term = s.trimEnd();
    suggestion.distance = distanceComparer.compare(input, suggestion.term, 0x7FFFFFFF);

    return [suggestion];
  }

  // ---------- WordSegmentation ----------

  /**
   * WordSegmentation divides a string into words by inserting missing spaces at the appropriate positions.
   * Misspelled words are corrected and do not affect segmentation.
   * Existing spaces are allowed and considered for optimum segmentation.
   */
  wordSegmentation(input: string, maxEditDistance?: number, maxSegmentationWordLength?: number): WordSegmentationResult {
    const maxED = maxEditDistance ?? this.maxDictionaryEditDistance;
    const maxSegLen = maxSegmentationWordLength ?? this.maxDictionaryWordLength;

    // v6.7 normalize ligatures
    input = input.normalize("NFKC").replace(/\u002D/g, "");

    // guard: empty input or no dictionary loaded
    if (input.length === 0 || maxSegLen === 0) {
      return { segmentedString: "", correctedString: "", distanceSum: 0, probabilityLogSum: 0 };
    }

    const arraySize = Math.min(maxSegLen, input.length);
    const compositions: WordSegmentationResult[] = new Array(arraySize);
    let circularIndex = -1;

    // outer loop (column): all possible part start positions
    for (let j = 0; j < input.length; j++) {
      // inner loop (row): all possible part lengths
      const imax = Math.min(input.length - j, maxSegLen);
      for (let i = 1; i <= imax; i++) {
        // get top spelling correction/ed for part
        let part = input.substring(j, j + i);
        let separatorLength = 0;
        let topEd = 0;
        let topProbabilityLog = 0;
        let topResult = "";

        if (/\s/.test(part[0])) {
          // Char.IsWhiteSpace equivalent — JS \s covers Unicode whitespace including NBSP
          // remove space for levenshtein calculation
          part = part.substring(1);
        } else {
          // add ed+1: space did not exist, had to be inserted
          separatorLength = 1;
        }

        // remove space from part, add number of removed spaces to topEd
        topEd += part.length;
        // remove space
        part = part.replace(/ /g, "");
        // add number of removed spaces to ed
        topEd -= part.length;

        // v6.7 Lookup against the lowercase term
        const results = this.lookup(part.toLowerCase(), Verbosity.Top, maxED);
        if (results.length > 0) {
          topResult = results[0].term;
          // v6.7 retain/preserve upper case
          if (part.length > 0 && part[0] === part[0].toUpperCase() && part[0] !== part[0].toLowerCase()) {
            topResult = topResult[0].toUpperCase() + topResult.substring(1);
          }

          topEd += results[0].distance;
          // Naive Bayes Rule
          topProbabilityLog = Math.log10(results[0].count / SymSpell.N);
        } else {
          topResult = part;
          // default, if word not found
          topEd += part.length;
          topProbabilityLog = Math.log10(10.0 / (SymSpell.N * Math.pow(10.0, part.length)));
        }

        const destinationIndex = (i + circularIndex) % arraySize;

        // set values in first loop
        if (j === 0) {
          compositions[destinationIndex] = {
            segmentedString: part,
            correctedString: topResult,
            distanceSum: topEd,
            probabilityLogSum: topProbabilityLog,
          };
        } else if (
          i === maxSegLen ||
          // replace values if better probabilityLogSum, if same edit distance OR one space difference
          (((compositions[circularIndex].distanceSum + topEd === compositions[destinationIndex].distanceSum) ||
            (compositions[circularIndex].distanceSum + separatorLength + topEd ===
              compositions[destinationIndex].distanceSum)) &&
            compositions[destinationIndex].probabilityLogSum <
              compositions[circularIndex].probabilityLogSum + topProbabilityLog) ||
          // replace values if smaller edit distance
          compositions[circularIndex].distanceSum + separatorLength + topEd <
            compositions[destinationIndex].distanceSum
        ) {
          // v6.7 keep punctuation or apostrophe adjacent to previous word
          if (
            (topResult.length === 1 && isPunctuation(topResult)) ||
            (topResult.length === 2 && topResult.startsWith("\u2019"))
          ) {
            compositions[destinationIndex] = {
              segmentedString: compositions[circularIndex].segmentedString + part,
              correctedString: compositions[circularIndex].correctedString + topResult,
              distanceSum: compositions[circularIndex].distanceSum + topEd,
              probabilityLogSum: compositions[circularIndex].probabilityLogSum + topProbabilityLog,
            };
          } else {
            compositions[destinationIndex] = {
              segmentedString: compositions[circularIndex].segmentedString + " " + part,
              correctedString: compositions[circularIndex].correctedString + " " + topResult,
              distanceSum: compositions[circularIndex].distanceSum + separatorLength + topEd,
              probabilityLogSum: compositions[circularIndex].probabilityLogSum + topProbabilityLog,
            };
          }
        }
      }
      circularIndex++;
      if (circularIndex === arraySize) circularIndex = 0;
    }
    return compositions[circularIndex];
  }

  // ---------- Private helpers ----------

  // check whether all delete chars are present in the suggestion prefix in correct order
  private deleteInSuggestionPrefix(
    delete_: string,
    deleteLen: number,
    suggestion: string,
    suggestionLen: number
  ): boolean {
    if (deleteLen === 0) return true;
    if (this.prefixLength < suggestionLen) suggestionLen = this.prefixLength;
    let j = 0;
    for (let i = 0; i < deleteLen; i++) {
      const delChar = delete_.charCodeAt(i);
      while (j < suggestionLen && delChar !== suggestion.charCodeAt(j)) j++;
      if (j === suggestionLen) return false;
    }
    return true;
  }

  // create a non-unique wordlist from sample text
  private parseWords(text: string): string[] {
    // C# regex: [''\w-[_]]+ — word chars minus underscore, plus apostrophes
    // \p{L} = Unicode letters, \p{N} = Unicode digits, \p{M} = combining marks
    // This matches C# \w (letters, digits, combining marks, connector punctuation) minus underscore
    const matches = text.toLowerCase().match(/['\u2019\p{L}\p{N}\p{M}]+/gu);
    if (!matches) return [];
    return matches;
  }

  // inexpensive and language independent: only deletes, no transposes + replaces + inserts
  private edits(word: string, editDistance: number, deleteWords: Set<string>): Set<string> {
    editDistance++;
    if (word.length > 1) {
      for (let i = 0; i < word.length; i++) {
        const delete_ = word.substring(0, i) + word.substring(i + 1);
        if (!deleteWords.has(delete_)) {
          deleteWords.add(delete_);
          // recursion, if maximum edit distance not yet reached
          if (editDistance < this.maxDictionaryEditDistance) this.edits(delete_, editDistance, deleteWords);
        }
      }
    }
    return deleteWords;
  }

  private editsPrefix(key: string): Set<string> {
    const hashSet = new Set<string>();
    if (key.length <= this.maxDictionaryEditDistance) hashSet.add("");
    if (key.length > this.prefixLength) key = key.substring(0, this.prefixLength);
    hashSet.add(key);
    return this.edits(key, 0, hashSet);
  }

  private getStringHash(s: string): number {
    const len = s.length;
    let lenMask = len;
    if (lenMask > 3) lenMask = 3;

    let hash = 2166136261 >>> 0; // FNV offset basis (uint32)
    for (let i = 0; i < len; i++) {
      hash ^= s.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0; // FNV prime, keep as uint32
    }

    hash = (hash & this.compactMask) >>> 0;
    hash = (hash | lenMask) >>> 0;
    return hash | 0; // convert to signed int32 (matching C# (int)hash)
  }
}

// Helper: rough equivalent of C# Char.IsPunctuation
// Equivalent of C# Char.IsPunctuation — uses Unicode property escape
const punctuationRegex = /\p{P}/u;
function isPunctuation(ch: string): boolean {
  return punctuationRegex.test(ch);
}
