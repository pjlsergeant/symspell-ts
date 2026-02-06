import { describe, it, expect } from "vitest";
import { Levenshtein } from "../src/levenshtein.js";
import { DamerauOSA } from "../src/damerau-osa.js";
import { EditDistance, DistanceAlgorithm } from "../src/edit-distance.js";

describe("Levenshtein", () => {
  const lev = new Levenshtein();

  it("should return 0 for identical strings", () => {
    expect(lev.distance("test", "test")).toBe(0);
  });

  it("should compute insertion distance", () => {
    expect(lev.distance("test", "tests")).toBe(1);
  });

  it("should compute deletion distance", () => {
    expect(lev.distance("tests", "test")).toBe(1);
  });

  it("should compute substitution distance", () => {
    expect(lev.distance("test", "tent")).toBe(1);
  });

  it("should compute distance for empty strings", () => {
    expect(lev.distance("", "test")).toBe(4);
    expect(lev.distance("test", "")).toBe(4);
    expect(lev.distance("", "")).toBe(0);
  });

  it("should compute distance for completely different strings", () => {
    expect(lev.distance("abc", "xyz")).toBe(3);
  });

  it("should return -1 when distance exceeds maxDistance", () => {
    expect(lev.distance("abc", "xyz", 2)).toBe(-1);
  });

  it("should return distance when within maxDistance", () => {
    expect(lev.distance("test", "tent", 2)).toBe(1);
  });

  it("should handle transposition as 2 edits (not 1)", () => {
    // Levenshtein does NOT count transposition as 1 edit
    expect(lev.distance("ab", "ba")).toBe(2);
  });
});

describe("DamerauOSA", () => {
  const dam = new DamerauOSA();

  it("should return 0 for identical strings", () => {
    expect(dam.distance("test", "test")).toBe(0);
  });

  it("should compute insertion distance", () => {
    expect(dam.distance("test", "tests")).toBe(1);
  });

  it("should compute deletion distance", () => {
    expect(dam.distance("tests", "test")).toBe(1);
  });

  it("should compute substitution distance", () => {
    expect(dam.distance("test", "tent")).toBe(1);
  });

  it("should handle transposition as 1 edit", () => {
    expect(dam.distance("ab", "ba")).toBe(1);
  });

  it("should handle adjacent transposition", () => {
    expect(dam.distance("abc", "bac")).toBe(1);
  });

  it("should compute distance for empty strings", () => {
    expect(dam.distance("", "test")).toBe(4);
    expect(dam.distance("test", "")).toBe(4);
    expect(dam.distance("", "")).toBe(0);
  });

  it("should return -1 when distance exceeds maxDistance", () => {
    expect(dam.distance("abc", "xyz", 2)).toBe(-1);
  });

  it("should return distance when within maxDistance", () => {
    expect(dam.distance("test", "tent", 2)).toBe(1);
  });

  it("sated vs dates should be distance 2 (OSA, not full Damerau)", () => {
    // OSA does not count long-range transpositions as 1 edit
    expect(dam.distance("sated", "dates")).toBe(2);
  });
});

describe("EditDistance wrapper", () => {
  it("should use DamerauOSA by default", () => {
    const ed = new EditDistance(DistanceAlgorithm.DamerauOSA);
    expect(ed.compare("ab", "ba", 2)).toBe(1);
  });

  it("should use Levenshtein when specified", () => {
    const ed = new EditDistance(DistanceAlgorithm.Levenshtein);
    expect(ed.compare("ab", "ba", 2)).toBe(2);
  });
});
