import { describe, it, expect, beforeAll } from "vitest";
import { getSymSpell, loadFixture } from "./helpers.js";
import type { SymSpell } from "../../symspell-ts/src/symspell.js";

interface SegmentExpected {
  segmentedString: string;
  correctedString: string;
  distanceSum: number;
  probabilityLogSum: string; // serialized as string for precision
}

interface SegmentCase {
  id: string;
  category: string;
  input: string;
  maxEditDistance: number;
  expected: SegmentExpected;
}

describe("Golden WordSegmentation Tests", () => {
  let symSpell: SymSpell;
  let cases: SegmentCase[];

  beforeAll(() => {
    symSpell = getSymSpell();
    cases = loadFixture<SegmentCase[]>("word-segmentation.json");
  });

  it("should have loaded fixture cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(
    (() => {
      const c = loadFixture<SegmentCase[]>("word-segmentation.json");
      return c.map((tc) => ({ ...tc, _name: tc.id }));
    })()
  )("$_name", (tc) => {
    const result = symSpell.wordSegmentation(tc.input, tc.maxEditDistance);

    expect(result.segmentedString).toBe(tc.expected.segmentedString);
    expect(result.correctedString).toBe(tc.expected.correctedString);
    expect(result.distanceSum).toBe(tc.expected.distanceSum);

    // probabilityLogSum: compare as floats with tolerance for decimal-vs-double precision
    const expectedProb = parseFloat(tc.expected.probabilityLogSum);
    expect(result.probabilityLogSum).toBeCloseTo(expectedProb, 8);
  });
});
