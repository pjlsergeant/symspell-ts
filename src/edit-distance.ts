// Faithful port of C# EditDistance wrapper

import { DamerauOSA } from "./damerau-osa.js";
import { Levenshtein } from "./levenshtein.js";

/** Supported edit distance algorithms. */
export enum DistanceAlgorithm {
  /** Levenshtein algorithm. */
  Levenshtein = 0,
  /** Damerau optimal string alignment algorithm. */
  DamerauOSA = 1,
}

/** Wrapper for edit distance algorithms. */
export class EditDistance {
  private algorithm: DistanceAlgorithm;
  private distanceComparer: DamerauOSA | Levenshtein;

  constructor(algorithm: DistanceAlgorithm) {
    this.algorithm = algorithm;
    switch (algorithm) {
      case DistanceAlgorithm.DamerauOSA:
        this.distanceComparer = new DamerauOSA();
        break;
      case DistanceAlgorithm.Levenshtein:
        this.distanceComparer = new Levenshtein();
        break;
      default:
        throw new Error("Unknown distance algorithm.");
    }
  }

  /** Compare two strings to determine the edit distance, using the previously selected algorithm.
   *  Returns the edit distance (or -1 if maxDistance exceeded). */
  compare(string1: string, string2: string, maxDistance: number): number {
    return this.distanceComparer.distance(string1, string2, maxDistance);
  }
}
