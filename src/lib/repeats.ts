import { addMonthsClamped, monthOf, parts, shiftMonth } from './dates';
import type { Bill, Tx } from './types';

export type Repeat = {
  /** Identifies the pattern, so a dismissal sticks. */
  key: string;
  name: string;
  amount: number;
  categoryId: number;
  /** How many of the last four months it appeared in. */
  months: number;
  nextDue: string;
};

const WINDOW_MONTHS = 4;
const MIN_MONTHS = 2;
const MAX_SUGGESTIONS = 3;

export function repeatKey(note: string, amount: number): string {
  return `${note.trim().toLowerCase()}|${amount}`;
}

/**
 * Expenses that look like a monthly payment nobody has set up as a bill: the same note and
 * the same amount in at least two of the last four months, and still going (seen this month
 * or last). Already-tracked bills and dismissed patterns are left out.
 */
export function findRepeats(
  txs: readonly Tx[],
  bills: readonly Pick<Bill, 'name'>[],
  dismissed: ReadonlySet<string>,
  today: string,
): Repeat[] {
  const thisMonth = monthOf(today);
  const window = new Set(Array.from({ length: WINDOW_MONTHS }, (_, i) => shiftMonth(thisMonth, -i)));
  const tracked = new Set(bills.map((bill) => bill.name.trim().toLowerCase()));
  const groups = new Map<string, { latest: Tx; months: Set<string> }>();

  for (const tx of txs) {
    const name = tx.note.trim();
    if (tx.billId !== null || name === '' || !window.has(monthOf(tx.day))) continue;
    const key = repeatKey(name, tx.amount);
    const group = groups.get(key);
    if (!group) groups.set(key, { latest: tx, months: new Set([monthOf(tx.day)]) });
    else {
      group.months.add(monthOf(tx.day));
      if (tx.day > group.latest.day) group.latest = tx;
    }
  }

  const found: Repeat[] = [];
  for (const [key, group] of groups) {
    const name = group.latest.note.trim();
    const active = group.months.has(thisMonth) || group.months.has(shiftMonth(thisMonth, -1));
    if (group.months.size < MIN_MONTHS || !active || dismissed.has(key) || tracked.has(name.toLowerCase())) continue;
    const anchor = parts(group.latest.day).d;
    let nextDue = addMonthsClamped(group.latest.day, 1, anchor);
    while (nextDue < today) nextDue = addMonthsClamped(nextDue, 1, anchor);
    found.push({ key, name, amount: group.latest.amount, categoryId: group.latest.categoryId, months: group.months.size, nextDue });
  }
  return found.sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key)).slice(0, MAX_SUGGESTIONS);
}
