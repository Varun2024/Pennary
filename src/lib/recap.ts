import { addDays, cycleRange, shiftMonth } from './dates';
import { categoryBreakdown, dailySeries, monthSpend, txsInMonth } from './insights';
import type { Category, GoalEntry, Tx } from './types';

export type Recap = {
  month: string;
  total: number;
  /** Spend in the month before, 0 if nothing was logged then. */
  previous: number;
  count: number;
  top: { name: string; total: number; share: number } | null;
  peak: { day: string; total: number };
  daysLogged: number;
  noSpendDays: number;
  saved: number;
};

/** The facts of one month, or null if nothing was spent in it. Every figure comes from logged data. */
export function monthRecap(
  txs: readonly Tx[],
  categories: readonly Pick<Category, 'id' | 'name'>[],
  goalEntries: readonly GoalEntry[],
  noSpendDays: readonly string[],
  month: string,
  startDay = 1,
): Recap | null {
  const total = monthSpend(txs, month, startDay);
  if (total === 0) return null;
  const { start, end } = cycleRange(month, startDay);
  const within = (day: string) => day >= start && day <= end;
  const inMonth = txsInMonth(txs, month, startDay);
  const first = categoryBreakdown(txs, month, startDay)[0];
  const series = dailySeries(txs, month, startDay);
  const peakIndex = series.reduce((best, value, index) => (value > (series[best] ?? 0) ? index : best), 0);
  return {
    month,
    total,
    previous: monthSpend(txs, shiftMonth(month, -1), startDay),
    count: inMonth.length,
    top: first
      ? { name: categories.find((c) => c.id === first.categoryId)?.name ?? 'Uncategorised', total: first.total, share: first.share }
      : null,
    peak: { day: addDays(start, peakIndex), total: series[peakIndex] ?? 0 },
    daysLogged: new Set(inMonth.map((tx) => tx.day)).size,
    noSpendDays: noSpendDays.filter(within).length,
    saved: goalEntries.filter((e) => within(e.day)).reduce((sum, e) => sum + e.amount, 0),
  };
}
