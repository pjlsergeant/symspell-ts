import { describe, it, expect, beforeAll } from "vitest";
import { getSymSpell, loadFixture, mapVerbosity } from "./helpers.js";
import type { SymSpell } from "../../symspell-ts/src/symspell.js";

interface LookupResult {
  term: string;
  distance: number;
  count: number;
}

interface LookupCase {
  id: string;
  category: string;
  input: string;
  verbosity: string;
  maxEditDistance: number;
  expectedResults: LookupResult[];
}

function sortByTiebreaker(results: LookupResult[]): LookupResult[] {
  return [...results].sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    if (a.count !== b.count) return b.count - a.count;
    return a.term.localeCompare(b.term);
  });
}

describe("Golden Lookup Tests", () => {
  let symSpell: SymSpell;
  let cases: LookupCase[];

  beforeAll(() => {
    symSpell = getSymSpell();
    cases = loadFixture<LookupCase[]>("lookup.json");
  });

  it("should have loaded fixture cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(
    // Lazily reference cases — vitest resolves .each before beforeAll in some modes,
    // so we use a factory that pulls from the module-level loaded fixture.
    (() => {
      const c = loadFixture<LookupCase[]>("lookup.json");
      return c.map((tc) => ({ ...tc, _name: tc.id }));
    })()
  )("$_name", (tc) => {
    const verbosity = mapVerbosity(tc.verbosity);
    const actual = symSpell.lookup(tc.input, verbosity, tc.maxEditDistance);

    const actualResults: LookupResult[] = actual.map((r) => ({
      term: r.term,
      distance: r.distance,
      count: r.count,
    }));

    // Sort both sides with tiebreaker for stable comparison
    const sortedExpected = sortByTiebreaker(tc.expectedResults);
    const sortedActual = sortByTiebreaker(actualResults);

    expect(sortedActual.length).toBe(sortedExpected.length);

    for (let i = 0; i < sortedExpected.length; i++) {
      expect(sortedActual[i].term).toBe(sortedExpected[i].term);
      expect(sortedActual[i].distance).toBe(sortedExpected[i].distance);
      expect(sortedActual[i].count).toBe(sortedExpected[i].count);
    }
  });
});
