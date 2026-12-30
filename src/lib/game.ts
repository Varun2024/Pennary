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

export type GuessQuestion = { id: number; label: string; exact: number; options: number[]; answer: number };

const DECOY_FACTORS = [0.5, 0.65, 1.4, 1.7] as const;

/** Rounds to a figure a person would actually guess: nearest ₹5, ₹10, ₹50 or ₹100 by size. */
export function roundNice(paise: number): number {
  const rupees = paise / 100;
  const step = rupees < 100 ? 5 : rupees < 1_000 ? 10 : rupees < 10_000 ? 50 : 100;
  return Math.max(step, Math.round(rupees / step) * step) * 100;
}

/**
 * "About how much did you spend on X?" with the true figure (rounded) and two decoys. All three
 * are rounded the same way so the real one cannot be spotted by its odd paise.
 */
export function buildGuessRound(contenders: readonly Contender[], seed: number): GuessQuestion[] {
  const random = mulberry32(seed);
  const questions: GuessQuestion[] = [];
  for (const contender of contenders) {
    if (contender.total <= 0) continue;
    const first = Math.floor(random() * DECOY_FACTORS.length);
    const second = (first + 1 + Math.floor(random() * (DECOY_FACTORS.length - 1))) % DECOY_FACTORS.length;
    const real = roundNice(contender.total);
    const options = [real, roundNice(contender.total * (DECOY_FACTORS[first] ?? 0.5)), roundNice(contender.total * (DECOY_FACTORS[second] ?? 1.7))];
    if (new Set(options).size < 3) continue;
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const swap = options[i] as number;
      options[i] = options[j] as number;
      options[j] = swap;
    }
    questions.push({ id: contender.id, label: contender.label, exact: contender.total, options, answer: options.indexOf(real) });
  }
  for (let i = questions.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = questions[i] as GuessQuestion;
    questions[i] = questions[j] as GuessQuestion;
    questions[j] = swap;
  }
  return questions.slice(0, ROUND_LENGTH);
}
