import { foldAlnum } from "./fold";

// Any number of partial matches must never outweigh keeping one unchanged line.
const SAME_LINE = 1000;
const SPLIT_OR_JOINED = 0.9;
// A line rewritten in place still sits in the same spot of the song.
const REWRITTEN = 0.1;

/** Text for loose comparison. Falls back to the raw text for non-Latin lyrics. */
const comparable = (text: string): string => foldAlnum(text) || text.trim().toLowerCase();

function sharedWords(left: string, right: string): number {
  const leftWords = new Set(left.split(/\s+/).map(comparable));
  const rightWords = new Set(right.split(/\s+/).map(comparable));
  const shared = [...leftWords].filter((word) => rightWords.has(word)).length;
  return (2 * shared) / (leftWords.size + rightWords.size);
}

function similarity(previous: string, next: string): number {
  const from = comparable(previous);
  const to = comparable(next);
  if (!from || !to) return 0;
  if (from === to) return SAME_LINE;
  // A timing marks where a line starts, so it belongs to the half with the same start.
  if (from.startsWith(to) || to.startsWith(from)) return SPLIT_OR_JOINED;
  return Math.max(REWRITTEN, sharedWords(previous, next) * 0.8);
}

/**
 * Where each previous line ended up after an edit, or null if it is gone. Lines are
 * matched in order, so repeated choruses stay apart. Moved lines are found last.
 */
export function alignLines(previous: string[], next: string[]): (number | null)[] {
  const scores = previous.map((from) => next.map((to) => similarity(from, to)));
  const best = Array.from({ length: previous.length + 1 }, () =>
    new Array<number>(next.length + 1).fill(0)
  );
  for (let from = previous.length - 1; from >= 0; from--) {
    for (let to = next.length - 1; to >= 0; to--) {
      best[from][to] = Math.max(
        scores[from][to] + best[from + 1][to + 1],
        best[from + 1][to],
        best[from][to + 1]
      );
    }
  }

  const aligned: (number | null)[] = previous.map(() => null);
  let from = 0;
  let to = 0;
  while (from < previous.length && to < next.length) {
    const score = scores[from][to];
    if (score > 0 && best[from][to] === score + best[from + 1][to + 1]) {
      aligned[from++] = to++;
    } else if (best[from][to] === best[from][to + 1]) {
      to++;
    } else {
      from++;
    }
  }

  const taken = new Set(aligned);
  aligned.forEach((match, index) => {
    if (match != null) return;
    const moved = next.findIndex(
      (_, candidate) => !taken.has(candidate) && scores[index][candidate] === SAME_LINE
    );
    if (moved < 0) return;
    aligned[index] = moved;
    taken.add(moved);
  });
  return aligned;
}
