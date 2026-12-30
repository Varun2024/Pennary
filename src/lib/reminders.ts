import { addDays } from './dates';
import { formatINR } from './money';
import type { Bill } from './types';

/** Reminders arrive at nine in the morning: early enough to act on, late enough not to wake anyone. */
export const REMINDER_HOUR = 9;

export type Reminder = {
  /** Stable per bill and kind, for telling reminders apart in tests and logs. */
  key: string;
  day: string;
  title: string;
  body: string;
};

/**
 * The reminders that should be waiting on the phone right now: for each bill, one the day
 * before it is due and one on the day, leaving out any whose moment has already passed.
 */
export function planReminders(
  bills: readonly Pick<Bill, 'id' | 'name' | 'amount' | 'nextDue'>[],
  today: string,
  hourNow: number,
): Reminder[] {
  const stillAhead = (day: string) => day > today || (day === today && hourNow < REMINDER_HOUR);
  const plan: Reminder[] = [];
  for (const bill of bills) {
    const amount = formatINR(bill.amount);
    const dayBefore = addDays(bill.nextDue, -1);
    if (stillAhead(dayBefore)) {
      plan.push({
        key: `${bill.id}:before`,
        day: dayBefore,
        title: `${bill.name} is due tomorrow`,
        body: `${amount}. It is already held back from your daily limit.`,
      });
    }
    if (stillAhead(bill.nextDue)) {
      plan.push({
        key: `${bill.id}:due`,
        day: bill.nextDue,
        title: `${bill.name} is due today`,
        body: `${amount}. Mark it paid in Pennary once it is done.`,
      });
    }
  }
  return plan.sort((a, b) => a.day.localeCompare(b.day) || a.key.localeCompare(b.key));
}
