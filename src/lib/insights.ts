import { reservedBy } from './bills';
import { addDays, diffDays, monthEnd, monthLength, monthOf, shiftMonth } from './dates';
import type { Bill, Tx } from './types';

const sum = (txs: readonly Tx[]) => txs.reduce((total, tx) => total + tx.amount, 0);

export function txsInMonth(txs: readonly Tx[], month: string): Tx[] {
  return txs.filter((tx) => tx.day.startsWith(month));
}

export function monthSpend(txs: readonly Tx[], month: string): number {
  return sum(txsInMonth(txs, month));
}

export function daySpend(txs: readonly Tx[], day: string): number {
  return sum(txs.filter((tx) => tx.day === day));
}

export type SafeToSpend = {
  /** What is left for today. Negative means today's allowance is overspent. */
  leftToday: number;
  /** Today's share of the remaining budget, before today's spending. */
  allowance: number;
  spentToday: number;
  spentMonth: number;
  /** Unpaid bills falling due by month end, held back from the allowance. */
  reserved: number;
  /** Budget minus month spend minus reserved bills. */
  monthLeft: number;
  daysLeft: number;
};

/**
 * Splits what remains of the monthly budget evenly over the days left, today included,
 * after holding back bills that still have to be paid this month.
 */
export function safeToSpend(
  budget: number,
  txs: readonly Tx[],
  bills: readonly Pick<Bill, 'amount' | 'nextDue' | 'every' | 'unit'>[],
  today: string,
): SafeToSpend {
  const month = monthOf(today);
  const end = monthEnd(month);
  const spentMonth = monthSpend(txs, month);
  const spentToday = daySpend(txs, today);
  const reserved = reservedBy(bills, today, end);
  const daysLeft = diffDays(today, end) + 1;
  // A bill paid today was held back until a moment ago. It comes out of the month like any
  // earlier spend, not out of today's allowance, or paying rent would read as overspending.
  const freeToday = sum(txs.filter((tx) => tx.day === today && tx.billId === null));
  const pool = budget - (spentMonth - freeToday) - reserved;
  const allowance = Math.floor(pool / daysLeft);
  return {
    leftToday: allowance - freeToday,
    allowance,
    spentToday,
    spentMonth,
    reserved,
    monthLeft: budget - spentMonth - reserved,
    daysLeft,
  };
}

export type Kept = { kept: number; rate: number };

/** What is left of the month's income after spending, and that as a share of income. Null without an income. */
export function keptOfIncome(income: number, spent: number): Kept | null {
  if (income <= 0) return null;
  const kept = income - spent;
  return { kept, rate: kept / income };
}

export type CategoryShare = { categoryId: number; total: number; share: number };

export function categoryBreakdown(txs: readonly Tx[], month: string): CategoryShare[] {
  const totals = new Map<number, number>();
  for (const tx of txsInMonth(txs, month)) {
    totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
  }
  const grand = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: grand === 0 ? 0 : total / grand }))
    .sort((a, b) => b.total - a.total || a.categoryId - b.categoryId);
}

/** One total per day of the month, index 0 is the 1st. */
export function dailySeries(txs: readonly Tx[], month: string): number[] {
  const series = new Array<number>(monthLength(month)).fill(0);
  for (const tx of txsInMonth(txs, month)) {
    const index = Number(tx.day.slice(8, 10)) - 1;
    series[index] = (series[index] ?? 0) + tx.amount;
  }
  return series;
}

export type MonthCompare = { current: number; previous: number; throughDay: number };

/** Spend so far this month against the same number of days last month. */
export function monthToDateCompare(txs: readonly Tx[], today: string): MonthCompare {
  const month = monthOf(today);
  const prev = shiftMonth(month, -1);
  const throughDay = Number(today.slice(8, 10));
  const upTo = (m: string) =>
    sum(txsInMonth(txs, m).filter((tx) => Number(tx.day.slice(8, 10)) <= throughDay));
  return { current: upTo(month), previous: upTo(prev), throughDay };
}

/**
 * Consecutive checked-in days ending today. A day not yet checked in today does not
 * break the run, so the streak survives until midnight.
 */
export function streak(days: ReadonlySet<string>, today: string): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function checkedInDays(txs: readonly Tx[], noSpendDays: readonly string[]): Set<string> {
  const days = new Set(noSpendDays);
  for (const tx of txs) days.add(tx.day);
  return days;
}
