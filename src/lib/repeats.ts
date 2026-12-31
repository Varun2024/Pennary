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
  /** True when the payee's name alone marks it as a bill (a recharge, electricity, internet). */
  known: boolean;
};

// Payees whose amount changes from month to month, so the same-amount rule below never catches
// them. Fixed-price subscriptions are left to that rule.
// ponytail: a fixed word list for Indian providers; make it editable if people need their own.
const BILL_NAME = /\b(recharge|prepaid|postpaid|airtel|jio|vodafone|vi|bsnl|broadband|fib(?:er|re)(?:net)?|wi-?fi|internet|electricity|power bill|bescom|msedcl|mahadiscom|tneb|tangedco|bses|tata power|adani electricity|torrent power|cesc|uppcl|pspcl|kseb|gas bill|piped gas|indane|bharat ?gas|hp gas|mahanagar gas|igl|water bill|dth|tata play|dish ?tv|d2h|sun direct)\b/i;

export function isBillName(note: string): boolean {
  return BILL_NAME.test(note);
}

const WINDOW_MONTHS = 4;
const MIN_MONTHS = 2;
const MAX_SUGGESTIONS = 3;

export function repeatKey(note: string, amount: number): string {
  return `${note.trim().toLowerCase()}|${amount}`;
}

/**
 * Expenses that look like a monthly payment nobody has set up as a bill: the same note and
 * the same amount in at least two of the last four months, and still going (seen this month
 * or last). A payee that is plainly a bill by name (see [isBillName]) is suggested from its
 * first payment, whatever the amount. Already-tracked bills and dismissed patterns are left out.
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
  const groups = new Map<string, { latest: Tx; months: Set<string>; known: boolean }>();

  for (const tx of txs) {
    const name = tx.note.trim();
    if (tx.billId !== null || name === '' || !window.has(monthOf(tx.day))) continue;
    const known = isBillName(name);
    // Known bills are keyed without the amount (0), since theirs changes each time.
    const key = repeatKey(name, known ? 0 : tx.amount);
    const group = groups.get(key);
    if (!group) groups.set(key, { latest: tx, months: new Set([monthOf(tx.day)]), known });
    else {
      group.months.add(monthOf(tx.day));
      if (tx.day > group.latest.day) group.latest = tx;
    }
  }

  const found: Repeat[] = [];
  for (const [key, group] of groups) {
    const name = group.latest.note.trim();
    const active = group.months.has(thisMonth) || group.months.has(shiftMonth(thisMonth, -1));
    if (group.months.size < (group.known ? 1 : MIN_MONTHS) || !active || dismissed.has(key) || tracked.has(name.toLowerCase())) continue;
    const anchor = parts(group.latest.day).d;
    let nextDue = addMonthsClamped(group.latest.day, 1, anchor);
    while (nextDue < today) nextDue = addMonthsClamped(nextDue, 1, anchor);
    found.push({ key, name, amount: group.latest.amount, categoryId: group.latest.categoryId, months: group.months.size, nextDue, known: group.known });
  }
  return found.sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key)).slice(0, MAX_SUGGESTIONS);
}
