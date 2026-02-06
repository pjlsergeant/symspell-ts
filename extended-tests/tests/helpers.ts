import { SymSpell } from "../../symspell-ts/src/symspell.js";
import { Verbosity } from "../../symspell-ts/src/verbosity.js";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let instance: SymSpell | null = null;

export function getSymSpell(): SymSpell {
  if (instance) return instance;

  instance = new SymSpell(83000, 2, 7);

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

  instance.loadDictionary(dictContent, 0, 1);
  instance.loadBigramDictionary(bigramContent, 0, 2);

  return instance;
}

export function loadFixture<T>(filename: string): T {
  const fixturePath = path.resolve(__dirname, "../fixtures", filename);
  const raw = fs.readFileSync(fixturePath, "utf-8");
  return JSON.parse(raw) as T;
}

export function mapVerbosity(v: string): Verbosity {
  switch (v) {
    case "Top":
      return Verbosity.Top;
    case "Closest":
      return Verbosity.Closest;
    case "All":
      return Verbosity.All;
    default:
      throw new Error(`Unknown verbosity: ${v}`);
  }
}

export { Verbosity };
