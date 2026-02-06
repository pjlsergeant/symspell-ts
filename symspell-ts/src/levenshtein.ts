// Faithful port of C# SoftWx.Match.Levenshtein

import { nullDistanceResults, prefixSuffixPrep, toSimilarity, toDistance, nullSimilarityResults } from "./helpers.js";

export class Levenshtein {
  private baseChar1Costs: Int32Array;

  constructor(expectedMaxStringLength: number = 0) {
    this.baseChar1Costs = new Int32Array(expectedMaxStringLength);
  }

  /** Compute and return the Levenshtein edit distance between two strings. */
  distance(string1: string, string2: string): number;
  /** Compute and return the Levenshtein edit distance between two strings, with a max distance cutoff. Returns -1 if distance exceeds maxDistance. */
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

    // if strings of different lengths, ensure shorter string is in string1
    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return len2;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
    }

    return Levenshtein.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs);
  }

  private _distanceMax(string1: string | null, string2: string | null, maxDistance: number): number {
    if (string1 == null || string2 == null) return nullDistanceResults(string1, string2, maxDistance);
    if (maxDistance <= 0) return string1 === string2 ? 0 : -1;
    maxDistance = Math.ceil(maxDistance);
    const iMaxDistance = maxDistance <= 0x7FFFFFFF ? maxDistance : 0x7FFFFFFF;

    // if strings of different lengths, ensure shorter string is in string1
    if (string1.length > string2.length) {
      const t = string1; string1 = string2; string2 = t;
    }
    if (string2.length - string1.length > iMaxDistance) return -1;

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return len2 <= iMaxDistance ? len2 : -1;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
    }

    if (iMaxDistance < len2) {
      return Levenshtein.distanceInternalMax(string1, string2, len1, len2, start, iMaxDistance, this.baseChar1Costs);
    }
    return Levenshtein.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs);
  }

  /** Return Levenshtein similarity between two strings (1 - (levenshtein distance / len of longer string)). */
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
    }

    return toSimilarity(
      Levenshtein.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs),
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
    if (iMaxDistance === 0) return string1 === string2 ? 1 : -1;

    const { len1, len2, start } = prefixSuffixPrep(string1, string2);
    if (len1 === 0) return 1.0;

    if (len2 > this.baseChar1Costs.length) {
      this.baseChar1Costs = new Int32Array(len2);
    }

    if (iMaxDistance < len2) {
      return toSimilarity(
        Levenshtein.distanceInternalMax(string1, string2, len1, len2, start, iMaxDistance, this.baseChar1Costs),
        string2.length
      );
    }
    return toSimilarity(
      Levenshtein.distanceInternal(string1, string2, len1, len2, start, this.baseChar1Costs),
      string2.length
    );
  }

  /** Internal implementation of the core Levenshtein algorithm. */
  static distanceInternal(
    string1: string,
    string2: string,
    len1: number,
    len2: number,
    start: number,
    char1Costs: Int32Array
  ): number {
    for (let j = 0; j < len2; ) char1Costs[j] = ++j;
    let currentCharCost = 0;
    if (start === 0) {
      for (let i = 0; i < len1; ++i) {
        let leftCharCost: number, aboveCharCost: number;
        leftCharCost = aboveCharCost = i;
        const char1 = string1.charCodeAt(i);
        for (let j = 0; j < len2; ++j) {
          currentCharCost = leftCharCost; // cost on diagonal (substitution)
          leftCharCost = char1Costs[j];
          if (string2.charCodeAt(j) !== char1) {
            // substitution if neither of two conditions below
            if (aboveCharCost < currentCharCost) currentCharCost = aboveCharCost; // deletion
            if (leftCharCost < currentCharCost) currentCharCost = leftCharCost; // insertion
            ++currentCharCost;
          }
          char1Costs[j] = aboveCharCost = currentCharCost;
        }
      }
    } else {
      for (let i = 0; i < len1; ++i) {
        let leftCharCost: number, aboveCharCost: number;
        leftCharCost = aboveCharCost = i;
        const char1 = string1.charCodeAt(start + i);
        for (let j = 0; j < len2; ++j) {
          currentCharCost = leftCharCost; // cost on diagonal (substitution)
          leftCharCost = char1Costs[j];
          if (string2.charCodeAt(start + j) !== char1) {
            if (aboveCharCost < currentCharCost) currentCharCost = aboveCharCost;
            if (leftCharCost < currentCharCost) currentCharCost = leftCharCost;
            ++currentCharCost;
          }
          char1Costs[j] = aboveCharCost = currentCharCost;
        }
      }
    }
    return currentCharCost;
  }

  /** Internal implementation of the core Levenshtein algorithm that accepts a maxDistance. */
  static distanceInternalMax(
    string1: string,
    string2: string,
    len1: number,
    len2: number,
    start: number,
    maxDistance: number,
    char1Costs: Int32Array
  ): number {
    let i: number, j: number;
    for (j = 0; j < maxDistance; ) char1Costs[j] = ++j;
    for (; j < len2; ) char1Costs[j++] = maxDistance + 1;
    const lenDiff = len2 - len1;
    const jStartOffset = maxDistance - lenDiff;
    let jStart = 0;
    let jEnd = maxDistance;
    let currentCost = 0;
    if (start === 0) {
      for (i = 0; i < len1; ++i) {
        const char1 = string1.charCodeAt(i);
        let prevChar1Cost: number, aboveCharCost: number;
        prevChar1Cost = aboveCharCost = i;
        jStart += i > jStartOffset ? 1 : 0;
        jEnd += jEnd < len2 ? 1 : 0;
        for (j = jStart; j < jEnd; ++j) {
          currentCost = prevChar1Cost; // cost on diagonal (substitution)
          prevChar1Cost = char1Costs[j];
          if (string2.charCodeAt(j) !== char1) {
            if (aboveCharCost < currentCost) currentCost = aboveCharCost;
            if (prevChar1Cost < currentCost) currentCost = prevChar1Cost;
            ++currentCost;
          }
          char1Costs[j] = aboveCharCost = currentCost;
        }
        if (char1Costs[i + lenDiff] > maxDistance) return -1;
      }
    } else {
      for (i = 0; i < len1; ++i) {
        const char1 = string1.charCodeAt(start + i);
        let prevChar1Cost: number, aboveCharCost: number;
        prevChar1Cost = aboveCharCost = i;
        jStart += i > jStartOffset ? 1 : 0;
        jEnd += jEnd < len2 ? 1 : 0;
        for (j = jStart; j < jEnd; ++j) {
          currentCost = prevChar1Cost;
          prevChar1Cost = char1Costs[j];
          if (string2.charCodeAt(start + j) !== char1) {
            if (aboveCharCost < currentCost) currentCost = aboveCharCost;
            if (prevChar1Cost < currentCost) currentCost = prevChar1Cost;
            ++currentCost;
          }
          char1Costs[j] = aboveCharCost = currentCost;
        }
        if (char1Costs[i + lenDiff] > maxDistance) return -1;
      }
    }
    return currentCost <= maxDistance ? currentCost : -1;
  }
}
