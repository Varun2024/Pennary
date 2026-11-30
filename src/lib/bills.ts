import { addDays, addMonthsClamped, diffDays } from './dates';
import type { Bill } from './types';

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
