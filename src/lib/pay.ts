import { cycleRange } from './dates';
import type { PayMethod, Tx } from './types';

/** The ways of paying an expense can be tagged with, in the order the chips are shown. */
export const PAY_METHODS = ['upi', 'cash', 'card'] as const satisfies readonly PayMethod[];

const LABELS: Record<PayMethod, string> = { '': 'Not set', cash: 'Cash', upi: 'UPI', card: 'Card' };

export function isPayMethod(value: unknown): value is PayMethod {
  return typeof value === 'string' && value in LABELS;
}

export function payLabel(method: PayMethod): string {
  return LABELS[method];
}

export type PaidWithRow = { paidWith: PayMethod; total: number };

/**
 * One budget month's spending by how it was paid, largest first with untagged spending last.
 * Empty when nothing in the month is tagged, so a person who never uses the tag sees nothing.
 */
export function paidWithBreakdown(txs: readonly Tx[], month: string, startDay = 1): PaidWithRow[] {
  const { start, end } = cycleRange(month, startDay);
  const totals = new Map<PayMethod, number>();
  for (const tx of txs) {
    if (tx.day >= start && tx.day <= end) totals.set(tx.paidWith, (totals.get(tx.paidWith) ?? 0) + tx.amount);
  }
  if ([...totals.keys()].every((method) => method === '')) return [];
  return [...totals]
    .map(([paidWith, total]) => ({ paidWith, total }))
    .sort((a, b) => Number(a.paidWith === '') - Number(b.paidWith === '') || b.total - a.total);
}
