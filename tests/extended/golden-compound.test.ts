import { describe, it, expect, beforeAll } from "vitest";
import { getSymSpell, loadFixture } from "./helpers.js";
import type { SymSpell } from "../../symspell-ts/src/symspell.js";

interface CompoundExpected {
  term: string;
  distance: number;
  count: number;
}

interface CompoundCase {
  id: string;
  category: string;
  input: string;
  maxEditDistance: number;
  expected: CompoundExpected;
}

describe("Golden LookupCompound Tests", () => {
  let symSpell: SymSpell;
  let cases: CompoundCase[];

  beforeAll(() => {
    symSpell = getSymSpell();
    cases = loadFixture<CompoundCase[]>("lookup-compound.json");
  });

  it("should have loaded fixture cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(
    (() => {
      const c = loadFixture<CompoundCase[]>("lookup-compound.json");
      return c.map((tc) => ({ ...tc, _name: tc.id }));
    })()
  )("$_name", (tc) => {
    const actual = symSpell.lookupCompound(tc.input, tc.maxEditDistance);

    expect(actual.length).toBe(1);

    const result = actual[0];

    // Exact match on term and distance
    expect(result.term).toBe(tc.expected.term);
    expect(result.distance).toBe(tc.expected.distance);

    // Count tolerance ±1 (double truncation edge)
    expect(Math.abs(result.count - tc.expected.count)).toBeLessThanOrEqual(1);
  });
});
