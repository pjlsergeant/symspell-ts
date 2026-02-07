import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SymSpell } from "./symspell.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dataDir = resolve(__dirname, "..", "data");

/**
 * Load the bundled English frequency dictionaries into a SymSpell instance.
 *
 * Loads both the unigram dictionary (82,765 words) and the bigram dictionary
 * (243,342 bigrams), enabling all three APIs: lookup, lookupCompound, and
 * wordSegmentation.
 *
 * @param symSpell - The SymSpell instance to load dictionaries into.
 */
export function loadDefaultDictionaries(symSpell: SymSpell): void {
  const dict = readFileSync(
    resolve(dataDir, "frequency_dictionary_en_82_765.txt"),
    "utf-8"
  );
  const bigrams = readFileSync(
    resolve(dataDir, "frequency_bigramdictionary_en_243_342.txt"),
    "utf-8"
  );
  symSpell.loadDictionary(dict, 0, 1);
  symSpell.loadBigramDictionary(bigrams, 0, 2);
}
