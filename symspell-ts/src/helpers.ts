// Faithful port of C# SoftWx.Match.Helpers

/** Determines the proper return value of an edit distance function when one or both strings are null/undefined. */
export function nullDistanceResults(
  string1: string | null | undefined,
  string2: string | null | undefined,
  maxDistance: number
): number {
  if (string1 == null) {
    return string2 == null ? 0 : string2.length <= maxDistance ? string2.length : -1;
  }
  return string1.length <= maxDistance ? string1.length : -1;
}

/** Determines the proper return value of a similarity function when one or both strings are null/undefined. */
export function nullSimilarityResults(
  string1: string | null | undefined,
  string2: string | null | undefined,
  minSimilarity: number
): number {
  return string1 == null && string2 == null ? 1 : 0 <= minSimilarity ? 0 : -1;
}

/**
 * Calculates starting position and lengths of two strings such that common
 * prefix and suffix substrings are excluded.
 * Expects string1.length to be less than or equal to string2.length.
 */
export function prefixSuffixPrep(
  string1: string,
  string2: string
): { len1: number; len2: number; start: number } {
  let len2 = string2.length;
  let len1 = string1.length; // this is also the minimum length of the two strings
  // suffix common to both strings can be ignored
  while (len1 !== 0 && string1[len1 - 1] === string2[len2 - 1]) {
    len1 = len1 - 1;
    len2 = len2 - 1;
  }
  // prefix common to both strings can be ignored
  let start = 0;
  while (start !== len1 && string1[start] === string2[start]) start++;
  if (start !== 0) {
    len2 -= start; // length of the part excluding common prefix and suffix
    len1 -= start;
  }
  return { len1, len2, start };
}

/** Calculate a similarity measure from an edit distance. */
export function toSimilarity(distance: number, length: number): number {
  return distance < 0 ? -1 : 1 - distance / length;
}

/** Calculate an edit distance from a similarity measure. */
export function toDistance(similarity: number, length: number): number {
  return Math.floor(length * (1 - similarity) + 0.0000000001);
}
