// Mirrors C# SymSpell.Verbosity enum
export enum Verbosity {
  /** Top suggestion with the highest term frequency of the suggestions of smallest edit distance found. */
  Top = 0,
  /** All suggestions of smallest edit distance found, suggestions ordered by term frequency. */
  Closest = 1,
  /** All suggestions within maxEditDistance, suggestions ordered by edit distance, then by term frequency (slower, no early termination). */
  All = 2,
}
