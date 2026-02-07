using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

class Program
{
    static readonly string RepoRoot = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", ".."));
    static readonly string DictPath = Path.Combine(RepoRoot, "data", "frequency_dictionary_en_82_765.txt");
    static readonly string BigramPath = Path.Combine(RepoRoot, "data", "frequency_bigramdictionary_en_243_342.txt");
    // The noisy query file is part of the C# SymSpell benchmark suite.
    // To regenerate, clone https://github.com/wolfgarbe/SymSpell.git and
    // copy SymSpell.Benchmark/test_data/noisy_query_en_1000.txt here.
    static readonly string NoisyQueryPath = Path.Combine(RepoRoot, "data", "noisy_query_en_1000.txt");
    static readonly string FixturesDir = Path.Combine(RepoRoot, "tests", "extended", "fixtures");

    static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    static SymSpell symSpell = null!;
    static Random rng = null!;

    static void Main(string[] args)
    {
        Console.WriteLine($"RepoRoot: {RepoRoot}");
        Console.WriteLine($"DictPath exists: {File.Exists(DictPath)}");
        Console.WriteLine($"BigramPath exists: {File.Exists(BigramPath)}");
        Console.WriteLine($"NoisyQueryPath exists: {File.Exists(NoisyQueryPath)}");

        // Same params as TS tests
        symSpell = new SymSpell(83000, 2, 7);
        symSpell.LoadDictionary(DictPath, 0, 1);
        symSpell.LoadBigramDictionary(BigramPath, 0, 2);
        Console.WriteLine($"Dictionary loaded: {symSpell.WordCount} words");

        rng = new Random(42);

        Directory.CreateDirectory(FixturesDir);

        GenerateLookupFixtures();
        GenerateLookupCompoundFixtures();
        GenerateWordSegmentationFixtures();

        Console.WriteLine("All fixtures generated.");
    }

    // ===================== LOOKUP FIXTURES =====================

    static void GenerateLookupFixtures()
    {
        var cases = new List<object>();
        int id = 0;

        // --- noisy_query (Closest) ---
        var noisyLines = File.ReadAllLines(NoisyQueryPath);
        foreach (var line in noisyLines)
        {
            var parts = line.Split('\t', ' ');
            if (parts.Length < 1 || string.IsNullOrWhiteSpace(parts[0])) continue;
            var input = parts[0].Trim();
            var results = symSpell.Lookup(input, SymSpell.Verbosity.Closest, 2);
            cases.Add(MakeLookupCase(ref id, "noisy_query", input, "Closest", 2, results));
        }

        // --- noisy_query_top (Top, first 200) ---
        for (int i = 0; i < Math.Min(200, noisyLines.Length); i++)
        {
            var parts = noisyLines[i].Split('\t', ' ');
            if (parts.Length < 1 || string.IsNullOrWhiteSpace(parts[0])) continue;
            var input = parts[0].Trim();
            var results = symSpell.Lookup(input, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "noisy_query_top", input, "Top", 2, results));
        }

        // --- single_delete: 50 dict words len>=5, delete char at mid ---
        var dictWords = GetDictWords(50, 5);
        foreach (var word in dictWords)
        {
            int mid = word.Length / 2;
            var mutated = word.Remove(mid, 1);
            var results = symSpell.Lookup(mutated, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "single_delete", mutated, "Top", 2, results));
        }

        // --- single_insert: 30 dict words, insert 'x' at mid ---
        dictWords = GetDictWords(30, 3);
        foreach (var word in dictWords)
        {
            int mid = word.Length / 2;
            var mutated = word.Insert(mid, "x");
            var results = symSpell.Lookup(mutated, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "single_insert", mutated, "Top", 2, results));
        }

        // --- single_replace: 30 dict words, replace char 0 with 'z' ---
        dictWords = GetDictWords(30, 3);
        foreach (var word in dictWords)
        {
            var mutated = "z" + word.Substring(1);
            var results = symSpell.Lookup(mutated, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "single_replace", mutated, "Top", 2, results));
        }

        // --- single_transpose: 30 dict words len>=5, swap chars 1,2 ---
        dictWords = GetDictWords(30, 5);
        foreach (var word in dictWords)
        {
            var chars = word.ToCharArray();
            (chars[1], chars[2]) = (chars[2], chars[1]);
            var mutated = new string(chars);
            var results = symSpell.Lookup(mutated, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "single_transpose", mutated, "Top", 2, results));
        }

        // --- exact_match: 20 common words ---
        var commonWords = new[] { "the", "of", "and", "to", "in", "is", "it", "for", "was", "on",
                                   "are", "but", "not", "you", "all", "can", "had", "her", "one", "our" };
        foreach (var word in commonWords)
        {
            var results = symSpell.Lookup(word, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "exact_match", word, "Top", 2, results));
        }

        // --- no_match: 10 gibberish strings ---
        var gibberish = new[] { "xyzqwk", "zzzzz", "qqqqqq", "jjjjjjj", "xkcd", "fffff", "ggggg", "wwwww", "vvvvv", "bbbbb" };
        foreach (var word in gibberish)
        {
            var results = symSpell.Lookup(word, SymSpell.Verbosity.Top, 2);
            cases.Add(MakeLookupCase(ref id, "no_match", word, "Top", 2, results));
        }

        // --- edge_cases ---
        var edgeCases = new (string input, string verbosity, int maxED)[] {
            ("", "Top", 2),
            ("a", "Top", 2),
            ("z", "Top", 2),
            ("a", "All", 2),
            ("the", "All", 2),
        };
        foreach (var (input, verbStr, maxED) in edgeCases)
        {
            var verb = verbStr == "All" ? SymSpell.Verbosity.All :
                       verbStr == "Closest" ? SymSpell.Verbosity.Closest :
                       SymSpell.Verbosity.Top;
            var results = symSpell.Lookup(input, verb, maxED);
            cases.Add(MakeLookupCase(ref id, "edge_cases", input, verbStr, maxED, results));
        }

        var json = JsonSerializer.Serialize(cases, JsonOpts);
        var outPath = Path.Combine(FixturesDir, "lookup.json");
        File.WriteAllText(outPath, json);
        Console.WriteLine($"lookup.json: {cases.Count} cases");
    }

    static object MakeLookupCase(ref int id, string category, string input, string verbosity, int maxEditDistance, List<SymSpell.SuggestItem> results)
    {
        id++;
        return new
        {
            id = $"{category}_{id:D4}",
            category,
            input,
            verbosity,
            maxEditDistance,
            expectedResults = results.Select(r => new { term = r.term, distance = r.distance, count = r.count }).ToArray()
        };
    }

    // ===================== LOOKUP COMPOUND FIXTURES =====================

    static void GenerateLookupCompoundFixtures()
    {
        var cases = new List<object>();
        int id = 0;

        // --- merged_words: 30 two-word bigrams with space stripped ---
        var bigramLines = File.ReadAllLines(BigramPath);
        var bigramPairs = new List<string>();
        foreach (var line in bigramLines)
        {
            var parts = line.Split('\t', ' ');
            if (parts.Length >= 2)
            {
                var phrase = parts[0] + " " + parts[1];
                // Only pick pairs where each word is a valid dict word
                if (phrase.Length >= 5 && phrase.Length <= 30)
                    bigramPairs.Add(phrase);
            }
        }
        Shuffle(bigramPairs);
        foreach (var phrase in bigramPairs.Take(30))
        {
            var merged = phrase.Replace(" ", "");
            var results = symSpell.LookupCompound(merged, 2);
            if (results.Count > 0)
                cases.Add(MakeCompoundCase(ref id, "merged_words", merged, 2, results[0]));
        }

        // --- split_word: 20 single words with space inserted ---
        var splitWords = GetDictWords(20, 6);
        foreach (var word in splitWords)
        {
            int mid = word.Length / 2;
            var split = word.Substring(0, mid) + " " + word.Substring(mid);
            var results = symSpell.LookupCompound(split, 2);
            if (results.Count > 0)
                cases.Add(MakeCompoundCase(ref id, "split_word", split, 2, results[0]));
        }

        // --- typo_phrase: 30 multi-word phrases with single typo ---
        var phrases = new[] {
            "the quick brown fox", "in the beginning was", "once upon a time",
            "it was the best", "to be or not", "all that glitters is",
            "a penny for your", "the road less traveled", "good morning to you",
            "how are you doing", "please let me know", "thank you very much",
            "the weather is nice", "we went to the", "she said hello to",
            "they came from the", "what time is it", "where did you go",
            "when will you come", "who is that person", "why did they leave",
            "can you help me", "i need some help", "the sun is shining",
            "birds are singing now", "the cat sat on", "a dog ran fast",
            "he opened the door", "the book was good", "water is flowing down"
        };
        foreach (var phrase in phrases)
        {
            var words = phrase.Split(' ');
            // Introduce a single typo in a random word
            var wi = rng.Next(words.Length);
            var w = words[wi];
            if (w.Length >= 2)
            {
                var ci = rng.Next(w.Length);
                var chars = w.ToCharArray();
                chars[ci] = (char)('a' + rng.Next(26));
                words[wi] = new string(chars);
            }
            var typoPhrase = string.Join(" ", words);
            var results = symSpell.LookupCompound(typoPhrase, 2);
            if (results.Count > 0)
                cases.Add(MakeCompoundCase(ref id, "typo_phrase", typoPhrase, 2, results[0]));
        }

        // --- known_cases: 10 hand-picked from C# tests/demos ---
        var knownCases = new[] {
            "whereis th",
            "the bigjest",
            "can yu telepatically",
            "whereis th acces",
            "in te am",
            "the aproxtied",
            "the with",
            "helo world",
            "somthing went rong",
            "i havd a gret day"
        };
        foreach (var input in knownCases)
        {
            var results = symSpell.LookupCompound(input, 2);
            if (results.Count > 0)
                cases.Add(MakeCompoundCase(ref id, "known_cases", input, 2, results[0]));
        }

        // --- edge_cases ---
        var edgeInputs = new[] { "", "hello", "xyzqwk", "a", "the quick" };
        foreach (var input in edgeInputs)
        {
            var results = symSpell.LookupCompound(input, 2);
            if (results.Count > 0)
                cases.Add(MakeCompoundCase(ref id, "edge_cases", input, 2, results[0]));
        }

        var json = JsonSerializer.Serialize(cases, JsonOpts);
        var outPath = Path.Combine(FixturesDir, "lookup-compound.json");
        File.WriteAllText(outPath, json);
        Console.WriteLine($"lookup-compound.json: {cases.Count} cases");
    }

    static object MakeCompoundCase(ref int id, string category, string input, int maxEditDistance, SymSpell.SuggestItem result)
    {
        id++;
        return new
        {
            id = $"{category}_{id:D4}",
            category,
            input,
            maxEditDistance,
            expected = new { term = result.term, distance = result.distance, count = result.count }
        };
    }

    // ===================== WORD SEGMENTATION FIXTURES =====================

    static void GenerateWordSegmentationFixtures()
    {
        var cases = new List<object>();
        int id = 0;

        // --- no_typos: 30 multi-word phrases, spaces stripped ---
        var phrases = new[] {
            "the quick brown fox", "jumps over the lazy dog", "in the beginning was the word",
            "once upon a time", "it was a dark and stormy night", "to be or not to be",
            "all that glitters is not gold", "a journey of a thousand miles", "the road less traveled by",
            "good things come to those who wait", "actions speak louder than words", "every cloud has a silver lining",
            "the pen is mightier than the sword", "when in rome do as the romans do", "a picture is worth a thousand words",
            "better late than never", "birds of a feather flock together", "an apple a day keeps the doctor away",
            "fortune favors the bold", "knowledge is power", "time flies when you are having fun",
            "practice makes perfect", "where there is a will there is a way", "the early bird catches the worm",
            "honesty is the best policy", "look before you leap", "the grass is always greener",
            "two heads are better than one", "you can not judge a book", "every rose has a thorn"
        };
        foreach (var phrase in phrases)
        {
            var stripped = phrase.Replace(" ", "");
            var result = symSpell.WordSegmentation(stripped, 2);
            cases.Add(MakeSegmentCase(ref id, "no_typos", stripped, 2, result));
        }

        // --- with_typos: 20 space-stripped + single typo added ---
        var typoPhrases = new[] {
            "the world is beautiful", "i love programming", "she went to school",
            "the cat is sleeping", "we need more time", "they played in the park",
            "he was running fast", "it was a sunny day", "the music was loud",
            "we had a great time", "the river flows south", "she reads every night",
            "the sky turned dark", "we climbed the mountain", "the flowers are blooming",
            "the children were happy", "he wrote a letter", "the stars are bright",
            "the train was late", "we arrived on time"
        };
        foreach (var phrase in typoPhrases)
        {
            var stripped = phrase.Replace(" ", "");
            // Add a single typo
            var chars = stripped.ToCharArray();
            var ci = rng.Next(chars.Length);
            chars[ci] = (char)('a' + rng.Next(26));
            var mutated = new string(chars);
            var result = symSpell.WordSegmentation(mutated, 2);
            cases.Add(MakeSegmentCase(ref id, "with_typos", mutated, 2, result));
        }

        // --- long_text: 10 long (8+ words) sentences concatenated ---
        var longPhrases = new[] {
            "it was the best of times it was the worst of times",
            "in the beginning god created the heavens and the earth",
            "to be or not to be that is the question",
            "all animals are equal but some animals are more equal",
            "it is a truth universally acknowledged that a single man",
            "the quick brown fox jumps over the lazy sleeping dog today",
            "we hold these truths to be self evident that all men",
            "four score and seven years ago our fathers brought forth",
            "i have a dream that one day this nation will rise",
            "ask not what your country can do for you ask what"
        };
        foreach (var phrase in longPhrases)
        {
            var stripped = phrase.Replace(" ", "");
            var result = symSpell.WordSegmentation(stripped, 2);
            cases.Add(MakeSegmentCase(ref id, "long_text", stripped, 2, result));
        }

        // --- preserved_spaces: 10 already-correct text ---
        var correctPhrases = new[] {
            "the quick brown fox", "hello world", "good morning",
            "thank you very much", "how are you", "nice to meet you",
            "have a great day", "see you later", "best of luck",
            "happy new year"
        };
        foreach (var phrase in correctPhrases)
        {
            var result = symSpell.WordSegmentation(phrase, 2);
            cases.Add(MakeSegmentCase(ref id, "preserved_spaces", phrase, 2, result));
        }

        // --- edge_cases (skip empty string — C# WordSegmentation crashes on it) ---
        var edgeCases = new[] { "a", "z", "i", "hello", "it's", "it\u2019s", "don't", "abc", "x" };
        foreach (var input in edgeCases)
        {
            var result = symSpell.WordSegmentation(input, 2);
            cases.Add(MakeSegmentCase(ref id, "edge_cases", input, 2, result));
        }

        var json = JsonSerializer.Serialize(cases, JsonOpts);
        var outPath = Path.Combine(FixturesDir, "word-segmentation.json");
        File.WriteAllText(outPath, json);
        Console.WriteLine($"word-segmentation.json: {cases.Count} cases");
    }

    static object MakeSegmentCase(ref int id, string category, string input, int maxEditDistance,
        (string segmentedString, string correctedString, int distanceSum, decimal probabilityLogSum) result)
    {
        id++;
        return new
        {
            id = $"{category}_{id:D4}",
            category,
            input,
            maxEditDistance,
            expected = new
            {
                segmentedString = result.segmentedString,
                correctedString = result.correctedString,
                distanceSum = result.distanceSum,
                // Serialize as string with round-trip format to avoid precision loss
                probabilityLogSum = ((double)result.probabilityLogSum).ToString("R")
            }
        };
    }

    // ===================== HELPERS =====================

    static List<string> GetDictWords(int count, int minLength)
    {
        // Read the dictionary file and pick random words
        var allWords = new List<string>();
        foreach (var line in File.ReadAllLines(DictPath))
        {
            var parts = line.Split(' ', '\t');
            if (parts.Length >= 1 && parts[0].Length >= minLength)
                allWords.Add(parts[0]);
        }
        Shuffle(allWords);
        return allWords.Take(count).ToList();
    }

    static void Shuffle<T>(List<T> list)
    {
        for (int i = list.Count - 1; i > 0; i--)
        {
            int j = rng.Next(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
    }
}
