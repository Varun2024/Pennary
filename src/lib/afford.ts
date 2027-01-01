import type { SafeToSpend } from './insights';

export type BuyCheck =
  /** The price is within what is left for today. */
  | { kind: 'fits'; leftTodayAfter: number }
  /** Over today's limit but within the month: the remaining days each get less. */
  | { kind: 'stretch'; overToday: number; otherDays: number; dailyBefore: number; dailyAfter: number }
  /** More than the month has left after unpaid bills. */
  | { kind: 'over'; overBy: number };

/**
 * What buying something today at `price` would do to the budget. Uses the same figures as the
 * Today screen, so the answer never disagrees with the headline number.
 */
export function buyCheck(safe: Pick<SafeToSpend, 'leftToday' | 'monthLeft' | 'daysLeft'>, price: number): BuyCheck {
  if (price <= safe.leftToday) return { kind: 'fits', leftTodayAfter: safe.leftToday - price };
  if (price > safe.monthLeft) return { kind: 'over', overBy: price - safe.monthLeft };
  const otherDays = safe.daysLeft - 1;
  // On the last day of the budget month there are no other days to take it from.
  if (otherDays <= 0) return { kind: 'fits', leftTodayAfter: safe.monthLeft - price };
  return {
    kind: 'stretch',
    overToday: price - Math.max(safe.leftToday, 0),
    otherDays,
    dailyBefore: Math.floor(safe.monthLeft / otherDays),
    dailyAfter: Math.floor((safe.monthLeft - price) / otherDays),
  };
}

/** The working month assumed when turning income into time. Shown to the person wherever the result is. */
export const WORK_DAYS = 22;
export const WORK_HOURS = 8;

const plain = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const half = (n: number) => Math.round(n * 2) / 2;

/**
 * A price as time spent earning it, such as "about 3 hours of your work", from a monthly
 * income in paise. Null without an income or a price.
 */
export function workTime(price: number, income: number): string | null {
  if (price <= 0 || income <= 0) return null;
  const hours = price / (income / (WORK_DAYS * WORK_HOURS));
  if (hours < 5 / 60) return 'a few minutes of your work';
  if (hours < 1) return `about ${Math.round((hours * 60) / 5) * 5} minutes of your work`;
  if (hours < WORK_HOURS) {
    const shown = half(hours);
    return `about ${plain(shown)} ${shown === 1 ? 'hour' : 'hours'} of your work`;
  }
  const days = hours / WORK_HOURS;
  if (days < WORK_DAYS) {
    const shown = half(days);
    return `about ${plain(shown)} working ${shown === 1 ? 'day' : 'days'}`;
  }
  const months = Math.round((price / income) * 10) / 10;
  return `about ${plain(months)} ${months === 1 ? 'month' : 'months'} of your income`;
}
