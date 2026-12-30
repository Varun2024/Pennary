import { addDays, addMonthsClamped, diffDays } from './dates';
import type { Bill, Tx } from './types';

type Cycle = Pick<Bill, 'every' | 'unit' | 'anchorDay' | 'nextDue'>;

/**
 * Day-based plans (prepaid recharges) restart from the day you pay.
 * Month-based bills keep their calendar date and skip any cycles already missed.
 */
export function nextDueAfterPay(bill: Cycle, paidDay: string): string {
  if (bill.unit === 'day') return addDays(paidDay, bill.every);
  let next = addMonthsClamped(bill.nextDue, bill.every, bill.anchorDay);
  while (diffDays(paidDay, next) <= 0) {
    next = addMonthsClamped(next, bill.every, bill.anchorDay);
  }
  return next;
}

/**
 * How many payments of this bill fall on or before `end`. A monthly bill counts once however late
 * it is, because paying it skips the missed cycles. A day-based plan restarts when paid, so it is
 * counted from today (or its due date, if later) and can fall twice in one month.
 */
export function dueCountBy(bill: Pick<Bill, 'every' | 'unit' | 'nextDue'>, today: string, end: string): number {
  if (diffDays(bill.nextDue, end) < 0) return 0;
  if (bill.unit === 'month') return 1;
  const first = bill.nextDue > today ? bill.nextDue : today;
  return Math.floor(diffDays(first, end) / bill.every) + 1;
}

/** Money still owed to bills on or before `end`. */
export function reservedBy(
  bills: readonly Pick<Bill, 'amount' | 'every' | 'unit' | 'nextDue'>[],
  today: string,
  end: string,
): number {
  return bills.reduce((total, bill) => total + bill.amount * dueCountBy(bill, today, end), 0);
}

/**
 * The due date to put back when a bill payment is deleted, or null if nothing should change.
 * Only the most recent payment of a bill can be undone this way; an older one no longer
 * decides the current due date.
 */
export function dueToRestore(tx: Tx, txs: readonly Tx[], bills: readonly Pick<Bill, 'id'>[]): string | null {
  if (tx.billId === null || tx.prevDue === null) return null;
  if (!bills.some((bill) => bill.id === tx.billId)) return null;
  const newer = txs.some(
    (other) => other.billId === tx.billId && other.id !== tx.id && (other.createdAt > tx.createdAt || (other.createdAt === tx.createdAt && other.id > tx.id)),
  );
  return newer ? null : tx.prevDue;
}

export type BillStatus = { kind: 'overdue' | 'today' | 'soon' | 'later'; days: number };

const SOON_DAYS = 3;

export function billStatus(nextDue: string, today: string): BillStatus {
  const days = diffDays(today, nextDue);
  if (days < 0) return { kind: 'overdue', days: -days };
  if (days === 0) return { kind: 'today', days: 0 };
  return { kind: days <= SOON_DAYS ? 'soon' : 'later', days };
}

export function statusLabel(status: BillStatus): string {
  switch (status.kind) {
    case 'overdue':
      return status.days === 1 ? '1 day late' : `${status.days} days late`;
    case 'today':
      return 'Due today';
    default:
      return status.days === 1 ? 'Due tomorrow' : `Due in ${status.days} days`;
  }
}

export function cycleLabel(every: number, unit: Bill['unit']): string {
  if (unit === 'month') {
    if (every === 1) return 'Monthly';
    if (every === 3) return 'Every 3 months';
    if (every === 12) return 'Yearly';
    return `Every ${every} months`;
  }
  return `Every ${every} days`;
}
