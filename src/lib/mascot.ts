import { formatRupees } from './money';

export type Mood = 'calm' | 'happy' | 'proud' | 'worried' | 'sleepy';

export type MascotFacts = {
  /** Has anything ever been logged. */
  hasHistory: boolean;
  hasBudget: boolean;
  leftToday: number;
  loggedToday: number;
  noSpendMarked: boolean;
  streak: number;
  overdueBills: number;
  /** The category furthest past its monthly limit, if any. */
  categoryOver?: { name: string; by: number };
  /** The category closest to its monthly limit without passing it, if any is running low. */
  categoryNear?: { name: string; left: number };
};

export type MascotSay = { mood: Mood; line: string };

export const MASCOT_NAME = 'Penn';
const STREAK_WORTH_SAYING = 3;

/**
 * What Penn says on the Today screen. Every line states something true about the
 * person's own data, most urgent first; Penn never invents praise or numbers.
 */
export function mascotSay(facts: MascotFacts): MascotSay {
  if (!facts.hasHistory && !facts.noSpendMarked) {
    return { mood: 'calm', line: `I'm ${MASCOT_NAME}. Tap the lime button when you pay for something and I'll keep the diary.` };
  }
  if (facts.overdueBills > 0) {
    const bills = facts.overdueBills === 1 ? '1 bill is' : `${facts.overdueBills} bills are`;
    return { mood: 'worried', line: `${bills} past the due date. Pay, then mark it in Bills.` };
  }
  if (facts.hasBudget && facts.leftToday < 0) {
    return {
      mood: 'worried',
      // Rounded up to the rupee, matching the headline figure: an overspend is never understated.
      line: `Today went ${formatRupees(Math.ceil(-facts.leftToday / 100) * 100)} over. Tomorrow's limit already accounts for it.`,
    };
  }
  if (facts.categoryOver) {
    const over = formatRupees(Math.ceil(facts.categoryOver.by / 100) * 100);
    return { mood: 'worried', line: `${facts.categoryOver.name} is ${over} past its limit for this month.` };
  }
  if (facts.noSpendMarked) {
    return { mood: 'proud', line: 'A no-spend day. Marked and counted.' };
  }
  if (facts.loggedToday === 0) {
    return { mood: 'sleepy', line: 'Nothing in the diary yet today.' };
  }
  if (facts.categoryNear) {
    return { mood: 'calm', line: `${facts.categoryNear.name} has ${formatRupees(facts.categoryNear.left)} left for this month. Go easy.` };
  }
  if (facts.streak >= STREAK_WORTH_SAYING) {
    return { mood: 'proud', line: `${facts.streak} days logged in a row. Keep the chain going.` };
  }
  if (facts.hasBudget) {
    return { mood: 'happy', line: `${formatRupees(facts.leftToday)} still safe to spend today.` };
  }
  return { mood: 'happy', line: 'Logged. Set a monthly budget and I can tell you what is safe to spend each day.' };
}

/** Penn's face after a round of the game. */
export function moodForScore(score: number, outOf: number): Mood {
  if (score === outOf) return 'proud';
  return score >= outOf / 2 ? 'happy' : 'worried';
}

const NIGHT_FROM = 22;
const NIGHT_UNTIL = 6;

/**
 * How Penn sits behind the Today card. `peek` is the share of Penn showing above the card's
 * edge: bad news makes Penn duck until only the eyes show. Late at night a Penn with nothing
 * urgent to say is asleep.
 */
export function pennPose(mood: Mood, hour: number): { mood: Mood; peek: number } {
  const night = hour >= NIGHT_FROM || hour < NIGHT_UNTIL;
  const shown: Mood = night && (mood === 'calm' || mood === 'happy') ? 'sleepy' : mood;
  return { mood: shown, peek: shown === 'worried' ? 0.44 : shown === 'sleepy' ? 0.52 : 0.62 };
}
