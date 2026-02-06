// Faithful port of C# SoftWx.Match.DamerauOSA

import { nullDistanceResults, prefixSuffixPrep, toSimilarity, toDistance, nullSimilarityResults } from "./helpers.js";

export class DamerauOSA {
  private baseChar1Costs: Int32Array;
  private basePrevChar1Costs: Int32Array;

  constructor(expectedMaxStringLength: number = 0) {
    this.baseChar1Costs = new Int32Array(expectedMaxStringLength);
    this.basePrevChar1Costs = new Int32Array(expectedMaxStringLength);
  }

  /** Compute and return the Damerau-Levenshtein optimal string alignment edit distance between two strings. */
  distance(string1: string, string2: string): number;
  /** Compute and return the Damerau-Levenshtein OSA edit distance, with max distance cutoff. Returns -1 if distance exceeds maxDistance. */
  distance(string1: string, string2: string, maxDistance: number): number;
  distance(string1: string | null, string2: string | null, maxDistance?: number): number {
    if (maxDistance !== undefined) {
      return this._distanceMax(string1, string2, maxDistance);
    }
    return this._distance(string1, string2);
  }

  private _distance(string1: string | null, string2: string | null): number {
    if (string1 == null) return (string2 ?? "").length;
    if (string2 == null) return string1.length;

    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return len2;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
      this.basePrevChar1Costs = new Int32Array(len2);
    }
    return DamerauOSA.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs, this.basePrevChar1Costs);
  }

  private _distanceMax(string1: string | null, string2: string | null, maxDistance: number): number {
    if (string1 == null || string2 == null) return nullDistanceResults(string1, string2, maxDistance);
    if (maxDistance <= 0) return string1 === string2 ? 0 : -1;
    maxDistance = Math.ceil(maxDistance);
    const iMaxDistance = maxDistance <= 0x7FFFFFFF ? maxDistance : 0x7FFFFFFF;

    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }
    if (string2.length - string1.length > iMaxDistance) return -1;

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return len2 <= iMaxDistance ? len2 : -1;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
      this.basePrevChar1Costs = new Int32Array(len2);
    }
    if (iMaxDistance < len2) {
      return DamerauOSA.distanceInternalMax(string1, string2, len1, len2, start, iMaxDistance, this.baseChar1Costs, this.basePrevChar1Costs);
    }
    return DamerauOSA.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs, this.basePrevChar1Costs);
  }

  /** Return Damerau-Levenshtein OSA similarity between two strings (1 - (distance / len of longer string)). */
  similarity(string1: string | null, string2: string | null): number;
  similarity(string1: string | null, string2: string | null, minSimilarity: number): number;
  similarity(string1: string | null, string2: string | null, minSimilarity?: number): number {
    if (minSimilarity !== undefined) {
      return this._similarityMin(string1, string2, minSimilarity);
    }
    return this._similarity(string1, string2);
  }

  private _similarity(string1: string | null, string2: string | null): number {
    if (string1 == null) return string2 == null ? 1 : 0;
    if (string2 == null) return 0;

    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return 1.0;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
      this.basePrevChar1Costs = new Int32Array(len2);
    }
    return toSimilarity(
      DamerauOSA.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs, this.basePrevChar1Costs),
      string2.length
    );
  }

  private _similarityMin(string1: string | null, string2: string | null, minSimilarity: number): number {
    if (minSimilarity < 0 || minSimilarity > 1) throw new Error("minSimilarity must be in range 0 to 1.0");
    if (string1 == null || string2 == null) return nullSimilarityResults(string1, string2, minSimilarity);

    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }

    const iMaxDistance = toDistance(minSimilarity, string2.length);
    if (string2.length - string1.length > iMaxDistance) return -1;
    if (iMaxDistance <= 0) return string1 === string2 ? 1 : -1;

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return 1.0;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
      this.basePrevChar1Costs = new Int32Array(len2);
    }
    if (iMaxDistance < len2) {
      return toSimilarity(
        DamerauOSA.distanceInternalMax(string1, string2, len1, len2, start, iMaxDistance, this.baseChar1Costs, this.basePrevChar1Costs),
        string2.length
      );
    }
    return toSimilarity(
      DamerauOSA.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs, this.basePrevChar1Costs),
      string2.length
    );
  }

  /** Internal implementation of the core Damerau-Levenshtein OSA algorithm. */
  static distanceInternal(
    string1: string,
    string2: string,
    len1: number,
    len2: number,
    start: number,
    char1Costs: Int32Array,
    prevChar1Costs: Int32Array
  ): number {
    let j: number;
    for (j = 0; j < len2; ) char1Costs[j] = ++j;
    let char1 = 0x20; // ' '
    let currentCost = 0;
    for (let i = 0; i < len1; ++i) {
      const prevChar1 = char1;
      char1 = string1.charCodeAt(start + i);
      let char2 = 0x20; // ' '
      let leftCharCost: number, aboveCharCost: number;
      leftCharCost = aboveCharCost = i;
      let nextTransCost = 0;
      for (j = 0; j < len2; ++j) {
        const thisTransCost = nextTransCost;
        nextTransCost = prevChar1Costs[j];
        prevChar1Costs[j] = currentCost = leftCharCost; // cost of diagonal (substitution)
        leftCharCost = char1Costs[j]; // left now equals current cost (which will be diagonal at next iteration)
        const prevChar2 = char2;
        char2 = string2.charCodeAt(start + j);
        if (char1 !== char2) {
          // substitution if neither of two conditions below
          if (aboveCharCost < currentCost) currentCost = aboveCharCost; // deletion
          if (leftCharCost < currentCost) currentCost = leftCharCost; // insertion
          ++currentCost;
          if (
            i !== 0 &&
            j !== 0 &&
            char1 === prevChar2 &&
            prevChar1 === char2 &&
            thisTransCost + 1 < currentCost
          ) {
            currentCost = thisTransCost + 1; // transposition
          }
        }
        char1Costs[j] = aboveCharCost = currentCost;
      }
    }
    return currentCost;
  }

  /** Internal implementation of the core Damerau-Levenshtein OSA algorithm that accepts a maxDistance. */
  static distanceInternalMax(
    string1: string,
    string2: string,
    len1: number,
    len2: number,
    start: number,
    maxDistance: number,
    char1Costs: Int32Array,
    prevChar1Costs: Int32Array
  ): number {
    let i: number, j: number;
    for (j = 0; j < maxDistance; ) char1Costs[j] = ++j;
    for (; j < len2; ) char1Costs[j++] = maxDistance + 1;
    const lenDiff = len2 - len1;
    const jStartOffset = maxDistance - lenDiff;
    let jStart = 0;
    let jEnd = maxDistance;
    let char1 = 0x20; // ' '
    let currentCost = 0;
    for (i = 0; i < len1; ++i) {
      const prevChar1 = char1;
      char1 = string1.charCodeAt(start + i);
      let char2 = 0x20; // ' '
      let leftCharCost: number, aboveCharCost: number;
      leftCharCost = aboveCharCost = i;
      let nextTransCost = 0;
      jStart += i > jStartOffset ? 1 : 0;
      jEnd += jEnd < len2 ? 1 : 0;
      for (j = jStart; j < jEnd; ++j) {
        const thisTransCost = nextTransCost;
        nextTransCost = prevChar1Costs[j];
        prevChar1Costs[j] = currentCost = leftCharCost; // cost on diagonal (substitution)
        leftCharCost = char1Costs[j]; // left now equals current cost (which will be diagonal at next iteration)
        const prevChar2 = char2;
        char2 = string2.charCodeAt(start + j);
        if (char1 !== char2) {
          // substitution if neither of two conditions below
          if (aboveCharCost < currentCost) currentCost = aboveCharCost; // deletion
          if (leftCharCost < currentCost) currentCost = leftCharCost; // insertion
          ++currentCost;
          if (
            i !== 0 &&
            j !== 0 &&
            char1 === prevChar2 &&
            prevChar1 === char2 &&
            thisTransCost + 1 < currentCost
          ) {
            currentCost = thisTransCost + 1; // transposition
          }
        }
        char1Costs[j] = aboveCharCost = currentCost;
      }
      if (char1Costs[i + lenDiff] > maxDistance) return -1;
    }
    return currentCost <= maxDistance ? currentCost : -1;
  }
}
