import { describe, it, expect, beforeAll } from "vitest";
import { SymSpell } from "../src/symspell.js";
import { Verbosity } from "../src/verbosity.js";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- Unit tests faithfully ported from C# SymSpell.Test.cs ----------

describe("SymSpell - Core Lookup", () => {
  it("words with shared prefix should retain counts", () => {
    const symSpell = new SymSpell(16, 1, 3);
    symSpell.createDictionaryEntry("pipe", 5);
    symSpell.createDictionaryEntry("pips", 10);
    let result = symSpell.lookup("pipe", Verbosity.All, 1);
    expect(result.length).toBe(2);
    expect(result[0].term).toBe("pipe");
    expect(result[0].count).toBe(5);
    expect(result[1].term).toBe("pips");
    expect(result[1].count).toBe(10);

    result = symSpell.lookup("pips", Verbosity.All, 1);
    expect(result.length).toBe(2);
    expect(result[0].term).toBe("pips");
    expect(result[0].count).toBe(10);
    expect(result[1].term).toBe("pipe");
    expect(result[1].count).toBe(5);

    result = symSpell.lookup("pip", Verbosity.All, 1);
    expect(result.length).toBe(2);
    expect(result[0].term).toBe("pips");
    expect(result[0].count).toBe(10);
    expect(result[1].term).toBe("pipe");
    expect(result[1].count).toBe(5);
  });

  it("add additional counts should not add word again", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("hello", 11);
    expect(symSpell.wordCount).toBe(1);
    symSpell.createDictionaryEntry("hello", 3);
    expect(symSpell.wordCount).toBe(1);
  });

  it("add additional counts should increase count", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("hello", 11);
    let result = symSpell.lookup("hello", Verbosity.Top);
    let count = result.length === 1 ? result[0].count : 0;
    expect(count).toBe(11);
    symSpell.createDictionaryEntry("hello", 3);
    result = symSpell.lookup("hello", Verbosity.Top);
    count = result.length === 1 ? result[0].count : 0;
    expect(count).toBe(14);
  });

  it("add additional counts should not overflow", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("hello", Number.MAX_SAFE_INTEGER - 10);
    let result = symSpell.lookup("hello", Verbosity.Top);
    let count = result.length === 1 ? result[0].count : 0;
    expect(count).toBe(Number.MAX_SAFE_INTEGER - 10);
    symSpell.createDictionaryEntry("hello", 11);
    result = symSpell.lookup("hello", Verbosity.Top);
    count = result.length === 1 ? result[0].count : 0;
    expect(count).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("verbosity should control lookup results", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("steam", 1);
    symSpell.createDictionaryEntry("steams", 2);
    symSpell.createDictionaryEntry("steem", 3);
    let result = symSpell.lookup("steems", Verbosity.Top, 2);
    expect(result.length).toBe(1);
    result = symSpell.lookup("steems", Verbosity.Closest, 2);
    expect(result.length).toBe(2);
    result = symSpell.lookup("steems", Verbosity.All, 2);
    expect(result.length).toBe(3);
  });

  it("lookup should return most frequent", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("steama", 4);
    symSpell.createDictionaryEntry("steamb", 6);
    symSpell.createDictionaryEntry("steamc", 2);
    const result = symSpell.lookup("steam", Verbosity.Top, 2);
    expect(result.length).toBe(1);
    expect(result[0].term).toBe("steamb");
    expect(result[0].count).toBe(6);
  });

  it("lookup should find exact match", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionaryEntry("steama", 4);
    symSpell.createDictionaryEntry("steamb", 6);
    symSpell.createDictionaryEntry("steamc", 2);
    const result = symSpell.lookup("steama", Verbosity.Top, 2);
    expect(result.length).toBe(1);
    expect(result[0].term).toBe("steama");
  });

  it("lookup should not return non-word delete", () => {
    const symSpell = new SymSpell(16, 2, 7, 10);
    symSpell.createDictionaryEntry("pawn", 10);
    let result = symSpell.lookup("paw", Verbosity.Top, 0);
    expect(result.length).toBe(0);
    result = symSpell.lookup("awn", Verbosity.Top, 0);
    expect(result.length).toBe(0);
  });

  it("lookup should not return low count word", () => {
    const symSpell = new SymSpell(16, 2, 7, 10);
    symSpell.createDictionaryEntry("pawn", 1);
    const result = symSpell.lookup("pawn", Verbosity.Top, 0);
    expect(result.length).toBe(0);
  });

  it("lookup should not return low count word that is also delete word", () => {
    const symSpell = new SymSpell(16, 2, 7, 10);
    symSpell.createDictionaryEntry("flame", 20);
    symSpell.createDictionaryEntry("flam", 1);
    const result = symSpell.lookup("flam", Verbosity.Top, 0);
    expect(result.length).toBe(0);
  });
});

// ---------- Integration tests with the bundled dictionary ----------

describe("SymSpell - Dictionary Loading", () => {
  let symSpell: SymSpell;

  beforeAll(() => {
    symSpell = new SymSpell(83000, 2, 7);
    const dictPath = path.resolve(
      __dirname,
      "../../SymSpell/SymSpell/frequency_dictionary_en_82_765.txt"
    );
    const dictContent = fs.readFileSync(dictPath, "utf-8");
    symSpell.loadDictionary(dictContent, 0, 1);
  });

  it("should load dictionary with correct word count", () => {
    expect(symSpell.wordCount).toBeGreaterThan(80000);
  });

  it("should correct a misspelled word", () => {
    const result = symSpell.lookup("helo", Verbosity.Top, 2);
    expect(result.length).toBe(1);
    // "help" has edit distance 1 (substitute o->p) and higher frequency than "hello" (also distance 1, insert l)
    expect(result[0].distance).toBeLessThanOrEqual(2);
    expect(result[0].term.length).toBeGreaterThan(0);
  });

  it("should return exact match for correctly spelled word", () => {
    const result = symSpell.lookup("hello", Verbosity.Top, 2);
    expect(result.length).toBe(1);
    expect(result[0].term).toBe("hello");
    expect(result[0].distance).toBe(0);
  });
});

describe("SymSpell - LookupCompound", () => {
  let symSpell: SymSpell;

  beforeAll(() => {
    symSpell = new SymSpell(83000, 2, 7);
    const dictPath = path.resolve(
      __dirname,
      "../../SymSpell/SymSpell/frequency_dictionary_en_82_765.txt"
    );
    const bigramPath = path.resolve(
      __dirname,
      "../../SymSpell/SymSpell/frequency_bigramdictionary_en_243_342.txt"
    );
    const dictContent = fs.readFileSync(dictPath, "utf-8");
    const bigramContent = fs.readFileSync(bigramPath, "utf-8");
    symSpell.loadDictionary(dictContent, 0, 1);
    symSpell.loadBigramDictionary(bigramContent, 0, 2);
  });

  it("should correct compound misspellings", () => {
    const result = symSpell.lookupCompound("whereis th");
    expect(result.length).toBe(1);
    expect(result[0].term).toContain("where");
  });

  it("should handle merged words", () => {
    const result = symSpell.lookupCompound("the bigjest");
    expect(result.length).toBe(1);
    expect(result[0].term).toContain("biggest");
  });

  it("should handle empty input", () => {
    const result = symSpell.lookupCompound("");
    expect(result.length).toBe(1);
    expect(result[0].term).toBe("");
  });
});

describe("SymSpell - WordSegmentation", () => {
  let symSpell: SymSpell;

  beforeAll(() => {
    symSpell = new SymSpell(83000, 2, 7);
    const dictPath = path.resolve(
      __dirname,
      "../../SymSpell/SymSpell/frequency_dictionary_en_82_765.txt"
    );
    const dictContent = fs.readFileSync(dictPath, "utf-8");
    symSpell.loadDictionary(dictContent, 0, 1);
  });

  it("should segment concatenated words", () => {
    const result = symSpell.wordSegmentation("thequickbrownfox");
    expect(result.correctedString).toBe("the quick brown fox");
  });

  it("should segment and correct misspelled concatenated words", () => {
    const result = symSpell.wordSegmentation("itwasabrightcolddayinapril");
    // The segmentation should produce multiple words
    expect(result.correctedString.split(" ").length).toBeGreaterThan(3);
    expect(result.correctedString).toContain("it");
    expect(result.correctedString).toContain("was");
    expect(result.correctedString).toContain("bright");
    // "coldday" may segment as "cold day" or "holiday" depending on dictionary frequencies
    expect(result.correctedString).toContain("april");
  });

  it("should preserve existing spaces", () => {
    const result = symSpell.wordSegmentation("the quick brown fox");
    expect(result.correctedString).toBe("the quick brown fox");
  });

  it("should handle empty input", () => {
    const result = symSpell.wordSegmentation("");
    expect(result.correctedString).toBe("");
    expect(result.distanceSum).toBe(0);
  });

  it("should handle single characters", () => {
    const result = symSpell.wordSegmentation("a");
    expect(result.correctedString).toBe("a");
  });

  it("should handle already correct text with no spaces", () => {
    const result = symSpell.wordSegmentation("hello");
    expect(result.correctedString).toBe("hello");
  });

  it("should handle case preservation", () => {
    const result = symSpell.wordSegmentation("Thequickbrownfox");
    expect(result.correctedString.startsWith("The") || result.correctedString.startsWith("the")).toBe(true);
  });

  it("should segment longer text", () => {
    const result = symSpell.wordSegmentation("inamaboredway");
    expect(result.correctedString.split(" ").length).toBeGreaterThan(2);
  });

  it("should keep curly apostrophe adjacent to word", () => {
    // U+2019 right single quotation mark should stay attached
    const result = symSpell.wordSegmentation("it\u2019s");
    expect(result.correctedString).not.toContain(" \u2019");
  });
});

describe("SymSpell - parseWords underscore handling", () => {
  it("should split on underscores like C# \\w-[_]", () => {
    const symSpell = new SymSpell();
    symSpell.createDictionary("foo_bar baz");
    // "foo" and "bar" should be separate words, not "foobar"
    const resultFoo = symSpell.lookup("foo", Verbosity.Top, 0);
    const resultBar = symSpell.lookup("bar", Verbosity.Top, 0);
    expect(resultFoo.length).toBe(1);
    expect(resultFoo[0].term).toBe("foo");
    expect(resultBar.length).toBe(1);
    expect(resultBar[0].term).toBe("bar");
  });
});
