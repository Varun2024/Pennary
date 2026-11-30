export type Contender = { id: number; label: string; total: number };
export type Question = { a: Contender; b: Contender; answer: 'a' | 'b' };

export const ROUND_LENGTH = 5;
export const MIN_CONTENDERS = 3;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromDay(day: string): number {
  return Number(day.replace(/-/g, ''));
}

/**
 * "Which did you spend more on?" pairs built from the player's own totals.
 * Ties are skipped because they have no right answer. Returns [] when there is too little data.
 */
export function buildRound(contenders: readonly Contender[], seed: number): Question[] {
  const pool = contenders.filter((c) => c.total > 0);
  if (pool.length < MIN_CONTENDERS) return [];
  const random = mulberry32(seed);
  const pairs: Question[] = [];
  for (let i = 0; i < pool.length; i += 1) {
    for (let j = i + 1; j < pool.length; j += 1) {
      const first = pool[i];
      const second = pool[j];
      if (!first || !second || first.total === second.total) continue;
      const [a, b] = random() < 0.5 ? [first, second] : [second, first];
      pairs.push({ a, b, answer: a.total > b.total ? 'a' : 'b' });
    }
  }
  for (let i = pairs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = pairs[i];
    const other = pairs[j];
    if (swap && other) {
      pairs[i] = other;
      pairs[j] = swap;
    }
  }
  return pairs.slice(0, ROUND_LENGTH);
}
