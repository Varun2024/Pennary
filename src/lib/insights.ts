import { reservedBy } from './bills';
import { addDays, cycleOf, cycleRange, diffDays, shiftMonth } from './dates';
import type { Bill, Tx } from './types';

const sum = (txs: readonly Tx[]) => txs.reduce((total, tx) => total + tx.amount, 0);

/**
 * Every "month" here is a budget month: it starts on `startDay` of the calendar month it is
 * named after (see `cycleRange`). With the default start day of 1 it is the calendar month.
 */
export function txsInMonth(txs: readonly Tx[], month: string, startDay = 1): Tx[] {
  const { start, end } = cycleRange(month, startDay);
  return txs.filter((tx) => tx.day >= start && tx.day <= end);
}

export function monthSpend(txs: readonly Tx[], month: string, startDay = 1): number {
  return sum(txsInMonth(txs, month, startDay));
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
  /** Unpaid bills falling due by the end of the budget month, held back from the allowance. */
  reserved: number;
  /** Budget minus month spend minus reserved bills. */
  monthLeft: number;
  daysLeft: number;
};

/**
 * Splits what remains of the monthly budget evenly over the days left in the budget month,
 * today included, after holding back bills that still have to be paid before it ends.
 */
export function safeToSpend(
  budget: number,
  txs: readonly Tx[],
  bills: readonly Pick<Bill, 'amount' | 'nextDue' | 'every' | 'unit'>[],
  today: string,
  startDay = 1,
): SafeToSpend {
  const month = cycleOf(today, startDay);
  const { end } = cycleRange(month, startDay);
  const spentMonth = monthSpend(txs, month, startDay);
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

export function categoryBreakdown(txs: readonly Tx[], month: string, startDay = 1): CategoryShare[] {
  const totals = new Map<number, number>();
  for (const tx of txsInMonth(txs, month, startDay)) {
    totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
  }
  const grand = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: grand === 0 ? 0 : total / grand }))
    .sort((a, b) => b.total - a.total || a.categoryId - b.categoryId);
}

/** One total per day of the month, index 0 is its first day. */
export function dailySeries(txs: readonly Tx[], month: string, startDay = 1): number[] {
  const { start, end } = cycleRange(month, startDay);
  const series = new Array<number>(diffDays(start, end) + 1).fill(0);
  for (const tx of txsInMonth(txs, month, startDay)) {
    const index = diffDays(start, tx.day);
    series[index] = (series[index] ?? 0) + tx.amount;
  }
  return series;
}

export type MonthCompare = { current: number; previous: number; throughDay: number };

/** Spend so far this month against the same number of days last month. */
export function monthToDateCompare(txs: readonly Tx[], today: string, startDay = 1): MonthCompare {
  const month = cycleOf(today, startDay);
  // Counted from the first day of the budget month, so day 1 is the day it started.
  const throughDay = diffDays(cycleRange(month, startDay).start, today) + 1;
  const upTo = (m: string) => {
    const { start } = cycleRange(m, startDay);
    return sum(txsInMonth(txs, m, startDay).filter((tx) => diffDays(start, tx.day) < throughDay));
  };
  return { current: upTo(month), previous: upTo(shiftMonth(month, -1)), throughDay };
}

/**
 * How much of today's allowance is used, from 0 to 1, for the ring on the add button.
 * With nothing left to allow, the day counts as fully used.
 */
export function dayUsed(safe: Pick<SafeToSpend, 'allowance' | 'leftToday'>): number {
  if (safe.allowance <= 0) return 1;
  return Math.min(1, Math.max(0, (safe.allowance - safe.leftToday) / safe.allowance));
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
