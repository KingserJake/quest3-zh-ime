import {
  CandidateItem,
  CustomDictEntry,
  FuzzyRules,
  PinyinConfig,
  PinyinQueryResult,
} from '../types/ime';
import { PHRASE_DICT, SINGLE_CHAR_DICT, VALID_SYLLABLES } from './pinyinDictionary';

interface IndexedPhrase {
  syllables: string[];
  joined: string;
  initials: string;
  word: string;
  weight: number;
  source: 'phrase' | 'custom';
}

// Pre-index built-in phrases for O(1) lookup by exact joined pinyin or initials
const BUILTIN_BY_JOINED = new Map<string, IndexedPhrase[]>();
const BUILTIN_BY_INITIALS = new Map<string, IndexedPhrase[]>();
const BUILTIN_ALL: IndexedPhrase[] = [];

for (const [py, word, weight] of PHRASE_DICT) {
  const syllables = py.split(' ');
  const joined = syllables.join('');
  const initials = syllables.map((s) => s[0]).join('');
  const entry: IndexedPhrase = {
    syllables,
    joined,
    initials,
    word,
    weight,
    source: 'phrase',
  };
  BUILTIN_ALL.push(entry);

  const list = BUILTIN_BY_JOINED.get(joined) ?? [];
  list.push(entry);
  BUILTIN_BY_JOINED.set(joined, list);

  if (initials.length >= 2) {
    const initList = BUILTIN_BY_INITIALS.get(initials) ?? [];
    initList.push(entry);
    BUILTIN_BY_INITIALS.set(initials, initList);
  }
}

/**
 * Expand a single syllable with enabled fuzzy Pinyin variants.
 */
export function expandFuzzySyllable(syllable: string, fuzzy: FuzzyRules): string[] {
  const variants = new Set<string>([syllable]);

  const applyInitialSwap = (from: string, to: string) => {
    const snapshot = Array.from(variants);
    for (const s of snapshot) {
      if (s.startsWith(from) && !s.startsWith(to)) {
        const cand = to + s.slice(from.length);
        if (VALID_SYLLABLES.has(cand)) variants.add(cand);
      } else if (s.startsWith(to)) {
        const cand = from + s.slice(to.length);
        if (VALID_SYLLABLES.has(cand)) variants.add(cand);
      }
    }
  };

  const applyFinalSwap = (from: string, to: string) => {
    const snapshot = Array.from(variants);
    for (const s of snapshot) {
      if (s.endsWith(from) && !s.endsWith(to)) {
        const cand = s.slice(0, -from.length) + to;
        if (VALID_SYLLABLES.has(cand)) variants.add(cand);
      } else if (s.endsWith(to)) {
        const cand = s.slice(0, -to.length) + from;
        if (VALID_SYLLABLES.has(cand)) variants.add(cand);
      }
    }
  };

  if (fuzzy.z_zh) applyInitialSwap('z', 'zh');
  if (fuzzy.c_ch) applyInitialSwap('c', 'ch');
  if (fuzzy.s_sh) applyInitialSwap('s', 'sh');
  if (fuzzy.n_l) applyInitialSwap('n', 'l');
  if (fuzzy.f_h) applyInitialSwap('f', 'h');
  if (fuzzy.an_ang) applyFinalSwap('an', 'ang');
  if (fuzzy.en_eng) applyFinalSwap('en', 'eng');
  if (fuzzy.in_ing) applyFinalSwap('in', 'ing');

  return Array.from(variants);
}

/**
 * Segment raw lowercase pinyin string into optimal valid Mandarin syllables using greedy longest-prefix
 * with lookahead (avoids traps like "xian" vs "xi'an" or "fangan" -> "fang'an").
 */
export function segmentPinyin(raw: string): string[] {
  const clean = raw.toLowerCase().replace(/[^a-z']/g, '');
  if (!clean) return [];

  if (clean.includes("'")) {
    return clean
      .split("'")
      .filter(Boolean)
      .flatMap((chunk) => segmentContinuous(chunk));
  }
  return segmentContinuous(clean);
}

function segmentContinuous(input: string): string[] {
  const n = input.length;
  // DP: dp[i] = best segmentation of input[0..i], minimizing segment count and maximizing valid syllable coverage
  const dp: Array<{ segs: string[]; validChars: number; cost: number } | null> = new Array(
    n + 1
  ).fill(null);
  dp[0] = { segs: [], validChars: 0, cost: 0 };

  for (let i = 0; i < n; i++) {
    const base = dp[i];
    if (!base) continue;

    let matchedValid = false;
    const maxLen = Math.min(6, n - i);
    for (let len = maxLen; len >= 1; len--) {
      const sub = input.slice(i, i + len);
      if (VALID_SYLLABLES.has(sub)) {
        matchedValid = true;
        const nextValid = base.validChars + len;
        const nextCost = base.cost + 1;
        const prev = dp[i + len];
        if (
          !prev ||
          nextValid > prev.validChars ||
          (nextValid === prev.validChars && nextCost < prev.cost)
        ) {
          dp[i + len] = {
            segs: [...base.segs, sub],
            validChars: nextValid,
            cost: nextCost,
          };
        }
      }
    }

    // Also allow partial syllable prefix at the end or single initial letter (for 简拼 like "zg", "nh")
    if (!matchedValid || i === n - 1 || isSyllablePrefix(input.slice(i))) {
      // Allow single-letter initial fallback with higher cost
      const single = input.slice(i, i + 1);
      const nextValid = base.validChars;
      const nextCost = base.cost + 3;
      const prev = dp[i + 1];
      if (!prev || nextValid > prev.validChars || (nextValid === prev.validChars && nextCost < prev.cost)) {
        dp[i + 1] = {
          segs: [...base.segs, single],
          validChars: nextValid,
          cost: nextCost,
        };
      }
    }

    // Allow partial trailing prefix (e.g. "zhongw" -> ["zhong", "w"])
    if (i > 0) {
      const rest = input.slice(i);
      if (rest.length <= 5 && isSyllablePrefix(rest) && !VALID_SYLLABLES.has(rest)) {
        const nextValid = base.validChars + rest.length * 0.5;
        const nextCost = base.cost + 1.5;
        const prev = dp[n];
        if (!prev || nextValid > prev.validChars || (nextValid === prev.validChars && nextCost < prev.cost)) {
          dp[n] = {
            segs: [...base.segs, rest],
            validChars: nextValid,
            cost: nextCost,
          };
        }
      }
    }
  }

  return dp[n]?.segs ?? [input];
}

function isSyllablePrefix(prefix: string): boolean {
  if (!prefix) return false;
  for (const s of VALID_SYLLABLES) {
    if (s.startsWith(prefix)) return true;
  }
  return false;
}

/**
 * Generate cartesian combinations of fuzzy-expanded syllables (capped for speed).
 */
function expandSyllableSequence(syllables: string[], fuzzy: FuzzyRules, cap = 24): string[] {
  let combos: string[] = [''];
  for (const syl of syllables) {
    const variants = VALID_SYLLABLES.has(syl) ? expandFuzzySyllable(syl, fuzzy) : [syl];
    const next: string[] = [];
    for (const prefix of combos) {
      for (const v of variants) {
        next.push(prefix + v);
        if (next.length >= cap) break;
      }
      if (next.length >= cap) break;
    }
    combos = next;
  }
  return combos;
}

/**
 * Main offline Full-Pinyin query function.
 */
export function queryPinyin(
  rawInput: string,
  config: PinyinConfig,
  customEntries: CustomDictEntry[],
  userFreqMap: Record<string, number>
): PinyinQueryResult {
  const clean = rawInput.toLowerCase().replace(/[^a-z']/g, '');
  if (!clean) {
    return { rawInput: '', segmented: [], displayPinyin: '', candidates: [] };
  }

  const segmented = segmentPinyin(clean);
  const displayPinyin = segmented.join("'");
  const joinedClean = clean.replace(/'/g, '');

  const candidateMap = new Map<string, CandidateItem>();

  const addCandidate = (item: CandidateItem) => {
    const learnedBoost = config.enableFreqLearning ? (userFreqMap[item.word] ?? 0) * 65 : 0;
    const totalScore = item.score + learnedBoost;
    const existing = candidateMap.get(item.word);
    if (!existing || totalScore > existing.score) {
      candidateMap.set(item.word, { ...item, score: totalScore });
    }
  };

  // Build lookup index for user custom dictionary
  const customIndexed: IndexedPhrase[] = customEntries
    .map((e) => {
      const syls = e.pinyin
        .toLowerCase()
        .trim()
        .split(/[\s']+/)
        .filter(Boolean);
      const joined = syls.join('');
      const initials = syls.map((s) => s[0]).join('');
      return {
        syllables: syls,
        joined,
        initials,
        word: e.word,
        weight: e.weight,
        source: 'custom' as const,
      };
    })
    .filter((e) => e.joined.length > 0 && e.word.length > 0);

  // 1. Exact & fuzzy full-match phrases (highest priority)
  const fuzzyFullJoined = expandSyllableSequence(segmented, config.fuzzy, 32);

  for (const custom of customIndexed) {
    if (fuzzyFullJoined.includes(custom.joined)) {
      addCandidate({
        word: custom.word,
        pinyin: custom.syllables.join("'"),
        matchedLength: joinedClean.length,
        source: 'custom',
        score: 2000 + custom.weight,
      });
    } else if (config.enableInitials && joinedClean.length >= 2 && custom.initials === joinedClean) {
      addCandidate({
        word: custom.word,
        pinyin: custom.syllables.join("'"),
        matchedLength: joinedClean.length,
        source: 'custom',
        score: 1750 + custom.weight,
      });
    }
  }

  for (const variantJoined of fuzzyFullJoined) {
    const exactBoost = variantJoined === joinedClean ? 80 : 0;
    const matches = BUILTIN_BY_JOINED.get(variantJoined);
    if (matches) {
      for (const m of matches) {
        addCandidate({
          word: m.word,
          pinyin: m.syllables.join("'"),
          matchedLength: joinedClean.length,
          source: 'phrase',
          score: 1400 + m.weight + exactBoost,
        });
      }
    }
  }

  // 2. Prefix / partial phrase completion (e.g. "zhongw" -> "中文", "shuruf" -> "输入法")
  if (joinedClean.length >= 2) {
    for (const custom of customIndexed) {
      if (custom.joined.startsWith(joinedClean) && custom.joined !== joinedClean) {
        addCandidate({
          word: custom.word,
          pinyin: custom.syllables.join("'"),
          matchedLength: joinedClean.length,
          source: 'custom',
          score: 1620 + custom.weight - (custom.joined.length - joinedClean.length) * 15,
        });
      }
    }

    for (const phrase of BUILTIN_ALL) {
      if (phrase.joined.startsWith(joinedClean) && phrase.joined !== joinedClean) {
        addCandidate({
          word: phrase.word,
          pinyin: phrase.syllables.join("'"),
          matchedLength: joinedClean.length,
          source: 'phrase',
          score: 1120 + phrase.weight - (phrase.joined.length - joinedClean.length) * 20,
        });
      }
    }
  }

  // 3. Abbreviated Pinyin / Initials (简拼 e.g. "nh" -> "你好", "zwsrf" -> "中文输入法")
  if (config.enableInitials && joinedClean.length >= 2) {
    const initMatches = BUILTIN_BY_INITIALS.get(joinedClean);
    if (initMatches) {
      for (const m of initMatches) {
        addCandidate({
          word: m.word,
          pinyin: m.syllables.join("'"),
          matchedLength: joinedClean.length,
          source: 'initial',
          score: 1220 + m.weight,
        });
      }
    }

    // Also match when segmented syllables' initials match a phrase
    const segInitials = segmented.map((s) => s[0]).join('');
    if (segInitials.length >= 2 && segInitials !== joinedClean) {
      const segInitMatches = BUILTIN_BY_INITIALS.get(segInitials);
      if (segInitMatches) {
        for (const m of segInitMatches) {
          // Verify every typed syllable is a prefix of the target phrase's corresponding syllable
          const compatible =
            m.syllables.length === segmented.length &&
            segmented.every((seg, idx) => m.syllables[idx].startsWith(seg));
          if (compatible) {
            addCandidate({
              word: m.word,
              pinyin: m.syllables.join("'"),
              matchedLength: joinedClean.length,
              source: 'initial',
              score: 1310 + m.weight,
            });
          }
        }
      }
    }
  }

  // 4. Multi-syllable smart sentence stitching when user types a continuous sentence (e.g. "nihaozhongwen")
  if (segmented.length >= 2) {
    const stitched = stitchSentence(segmented, config, customIndexed);
    if (stitched && stitched.length >= 2) {
      addCandidate({
        word: stitched,
        pinyin: displayPinyin,
        matchedLength: joinedClean.length,
        source: 'sentence',
        score: 1360,
      });
    }

    // Also provide leading multi-syllable sub-phrase matches (e.g. for "nihaoma", offer "你好" consuming "nihao")
    for (let end = segmented.length - 1; end >= 2; end--) {
      const subSegs = segmented.slice(0, end);
      const subLen = subSegs.join('').length;
      const subVariants = expandSyllableSequence(subSegs, config.fuzzy, 12);
      for (const v of subVariants) {
        const matches = BUILTIN_BY_JOINED.get(v);
        if (matches) {
          for (const m of matches) {
            addCandidate({
              word: m.word,
              pinyin: m.syllables.join("'"),
              matchedLength: subLen,
              source: 'phrase',
              score: 960 + m.weight + end * 35,
            });
          }
        }
      }
    }
  }

  // 5. Leading single-character candidates (matching the first syllable, including fuzzy expansion)
  const firstSyl = segmented[0];
  if (firstSyl) {
    const firstLen = firstSyl.length;
    if (VALID_SYLLABLES.has(firstSyl)) {
      const variants = expandFuzzySyllable(firstSyl, config.fuzzy);
      variants.forEach((syl, vIdx) => {
        const chars = SINGLE_CHAR_DICT[syl] ?? '';
        const penalty = vIdx === 0 ? 0 : 140;
        for (let i = 0; i < chars.length; i++) {
          addCandidate({
            word: chars[i],
            pinyin: syl,
            matchedLength: firstLen,
            source: 'char',
            score: 880 - penalty - i * 18,
          });
        }
      });
    } else {
      // Partial first syllable (e.g. "zh" -> suggest common chars starting with "zh")
      const matchingSyllables = Array.from(VALID_SYLLABLES)
        .filter((s) => s.startsWith(firstSyl))
        .slice(0, 6);
      matchingSyllables.forEach((syl, sIdx) => {
        const chars = SINGLE_CHAR_DICT[syl] ?? '';
        for (let i = 0; i < Math.min(3, chars.length); i++) {
          addCandidate({
            word: chars[i],
            pinyin: syl,
            matchedLength: firstLen,
            source: 'char',
            score: 640 - sIdx * 25 - i * 18,
          });
        }
      });
    }
  }

  const candidates = Array.from(candidateMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 45);

  return {
    rawInput: clean,
    segmented,
    displayPinyin,
    candidates,
  };
}

function stitchSentence(
  segmented: string[],
  config: PinyinConfig,
  customIndexed: IndexedPhrase[]
): string {
  let result = '';
  let idx = 0;

  while (idx < segmented.length) {
    let matched = false;
    // Try longest phrase from idx (up to 4 syllables)
    const maxSpan = Math.min(4, segmented.length - idx);
    for (let span = maxSpan; span >= 2; span--) {
      const slice = segmented.slice(idx, idx + span);
      const variants = expandSyllableSequence(slice, config.fuzzy, 10);

      for (const custom of customIndexed) {
        if (variants.includes(custom.joined)) {
          result += custom.word;
          idx += span;
          matched = true;
          break;
        }
      }
      if (matched) break;

      for (const v of variants) {
        const hits = BUILTIN_BY_JOINED.get(v);
        if (hits && hits.length > 0) {
          result += hits[0].word;
          idx += span;
          matched = true;
          break;
        }
      }
      if (matched) break;
    }

    if (!matched) {
      const syl = segmented[idx];
      if (VALID_SYLLABLES.has(syl)) {
        const chars = SINGLE_CHAR_DICT[syl];
        result += chars ? chars[0] : syl;
      } else {
        const firstMatch = Array.from(VALID_SYLLABLES).find((s) => s.startsWith(syl));
        if (firstMatch && SINGLE_CHAR_DICT[firstMatch]) {
          result += SINGLE_CHAR_DICT[firstMatch][0];
        } else {
          result += syl;
        }
      }
      idx += 1;
    }
  }

  return result;
}
