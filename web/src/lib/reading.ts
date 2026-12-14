/** Checks whether someone is reading the passage, from what speech recognition heard. */

/** About 30 seconds. Also fast readers need about MIN_SECONDS for it. */
export const PASSAGE =
  'Good morning, everyone. Today I want to tell you a short story about a quiet village by the river. Every summer, children gather near the old bridge to watch the boats drift past. Have you ever noticed how the water sounds different at night? It hums softly, almost like a song. My favorite number is seven, and my favorite color is deep green. Thank you for listening — now let’s begin.';

/** At least this much has to match. docs/ARCHITECTURE.md says how it was chosen. */
const ENOUGH = 0.6;

// Whisper may write a number as a digit, and words in British spelling.
const same: Record<string, string> = { '7': 'seven', favourite: 'favorite', colour: 'color' };

const words = (text: string) =>
  text
    .split(/\s+/)
    .map((word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
    .map((word) => same[word] ?? word);

const expected = words(PASSAGE);
const total = expected.length;

export interface Reading {
  /** Positions of the words in the passage that were read. */
  read: Set<number>;
  /** How many words the passage has. */
  total: number;
  isReading: boolean;
}

/**
 * Lines up what was heard with the passage, so skipped, extra and misheard words are fine.
 * A match only counts next to another match: "the" or "and" alone also occur in other speech.
 */
export function compare(text: string): Reading {
  const heard = words(text);
  // best[i][j]: most words in common from passage word i and heard word j onwards.
  const best = Array.from({ length: total + 1 }, () => new Array<number>(heard.length + 1).fill(0));
  for (let i = total - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      best[i][j] =
        expected[i] === heard[j]
          ? best[i + 1][j + 1] + 1
          : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < total && j < heard.length;) {
    if (expected[i] === heard[j]) pairs.push([i++, j++]);
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  const follows = (a?: [number, number], b?: [number, number]) =>
    a !== undefined && b !== undefined && b[0] - a[0] === 1 && b[1] - a[1] === 1;
  const read = new Set(
    pairs
      .filter((pair, n) => follows(pairs[n - 1], pair) || follows(pair, pairs[n + 1]))
      .map(([i]) => i),
  );
  // Most of the passage was read, or most of what was said is in it (stopped early).
  const share = heard.length ? read.size / Math.min(total, heard.length) : 0;
  return { read, total, isReading: share >= ENOUGH };
}
