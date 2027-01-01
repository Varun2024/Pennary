import type { BackupData } from './backup';
import { billStatus, cycleLabel, statusLabel } from './bills';
import { cycleOf, cycleRange, isDayKey, isStartDay } from './dates';
import { categoryBreakdown, monthSpend, safeToSpend } from './insights';
import { isPayMethod, paidWithBreakdown, PAY_METHODS } from './pay';

/**
 * Read-only answers over a backup file, for an AI agent. Amounts go out in rupees, because an
 * agent reading "45050" would take it for rupees, not paise.
 */

const rupees = (paise: number) => paise / 100;
const setting = (data: BackupData, key: string) => Number(data.settings[key] ?? 0) || 0;
const names = (data: BackupData) => new Map(data.categories.map((c) => [c.id, c.name]));

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

/**
 * One budget month at a glance; the running one when `wanted` is left out. `today` decides
 * whether the safe-to-spend figure applies.
 */
export function monthSummary(data: BackupData, wanted: string | undefined, today: string) {
  if (wanted !== undefined && (!/^\d{4}-\d{2}$/.test(wanted) || !isDayKey(`${wanted}-01`))) throw new Error('month must look like 2027-01.');
  const name = names(data);
  const budget = setting(data, 'budget');
  const saved = setting(data, 'budgetStart');
  const startDay = isStartDay(saved) ? saved : 1;
  const month = wanted ?? cycleOf(today, startDay);
  const range = cycleRange(month, startDay);
  const spent = monthSpend(data.txs, month, startDay);
  const open = data.ious.filter((iou) => !iou.settled);
  const owed = (mine: boolean) => rupees(open.filter((iou) => iou.owesMe === mine).reduce((total, iou) => total + iou.amount, 0));
  const current = month === cycleOf(today, startDay) && budget > 0 ? safeToSpend(budget, data.txs, data.bills, today, startDay) : null;
  return {
    month,
    // The budget month can start mid-month; these are its first and last day.
    from: range.start,
    to: range.end,
    budget: rupees(budget),
    income: rupees(setting(data, 'income')),
    spent: rupees(spent),
    expenseCount: data.txs.filter((tx) => tx.day >= range.start && tx.day <= range.end).length,
    byCategory: categoryBreakdown(data.txs, month, startDay).map((row) => ({
      category: name.get(row.categoryId) ?? 'Unknown',
      spent: rupees(row.total),
      monthlyLimit: rupees(data.categories.find((c) => c.id === row.categoryId)?.budget ?? 0),
    })),
    // How the month was paid for. Empty unless the person tags expenses with cash, upi or card.
    byPaidWith: paidWithBreakdown(data.txs, month, startDay).map((row) => ({ paidWith: row.paidWith === '' ? 'not set' : row.paidWith, spent: rupees(row.total) })),
    // Only the running month has a "today" to split the remaining budget over.
    safeToSpendToday: current ? rupees(current.leftToday) : null,
    heldBackForBills: current ? rupees(current.reserved) : null,
    leftThisMonth: current ? rupees(current.monthLeft) : null,
    friendsOweMe: owed(true),
    iOweFriends: owed(false),
  };
}

export type ExpenseQuery = { from?: string; to?: string; category?: string; search?: string; paidWith?: string; limit?: number };

/** Expenses newest first. `total` and `count` cover every match; `expenses` stops at the limit. */
export function findExpenses(data: BackupData, query: ExpenseQuery) {
  for (const day of [query.from, query.to]) {
    if (day !== undefined && !isDayKey(day)) throw new Error('from and to must look like 2027-01-31.');
  }
  const name = names(data);
  const category = query.category?.trim().toLowerCase();
  if (category && !data.categories.some((c) => c.name.toLowerCase() === category)) {
    throw new Error(`There is no category named "${query.category}". Categories: ${data.categories.map((c) => c.name).join(', ')}.`);
  }
  const paidWith = query.paidWith?.trim().toLowerCase();
  if (paidWith !== undefined && (paidWith === '' || !isPayMethod(paidWith))) throw new Error(`paidWith must be ${PAY_METHODS.slice(0, -1).join(', ')} or ${PAY_METHODS[PAY_METHODS.length - 1]}.`);
  const search = query.search?.trim().toLowerCase();
  const bills = new Map(data.bills.map((b) => [b.id, b.name]));
  const limit = Math.min(Math.max(Math.trunc(query.limit ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const matches = data.txs
    .filter((tx) => (query.from === undefined || tx.day >= query.from) && (query.to === undefined || tx.day <= query.to))
    .filter((tx) => !category || name.get(tx.categoryId)?.toLowerCase() === category)
    .filter((tx) => !search || tx.note.toLowerCase().includes(search))
    .filter((tx) => paidWith === undefined || tx.paidWith === paidWith)
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  return {
    count: matches.length,
    total: rupees(matches.reduce((sum, tx) => sum + tx.amount, 0)),
    shown: Math.min(matches.length, limit),
    expenses: matches.slice(0, limit).map((tx) => ({
      day: tx.day,
      amount: rupees(tx.amount),
      category: name.get(tx.categoryId) ?? 'Unknown',
      note: tx.note,
      paidWith: tx.paidWith === '' ? null : tx.paidWith,
      bill: tx.billId === null ? null : (bills.get(tx.billId) ?? null),
    })),
  };
}

/** Recurring bills, soonest first. */
export function listBills(data: BackupData, today: string) {
  const name = names(data);
  return [...data.bills]
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue))
    .map((bill) => ({
      name: bill.name,
      amount: rupees(bill.amount),
      category: name.get(bill.categoryId) ?? 'Unknown',
      repeats: cycleLabel(bill.every, bill.unit),
      nextDue: bill.nextDue,
      status: statusLabel(billStatus(bill.nextDue, today)),
    }));
}

/** Savings goals with what has been put in so far. */
export function listGoals(data: BackupData) {
  return data.goals.map((goal) => {
    const saved = data.goalEntries.filter((entry) => entry.goalId === goal.id).reduce((total, entry) => total + entry.amount, 0);
    return { name: goal.name, target: rupees(goal.target), saved: rupees(saved), left: rupees(Math.max(goal.target - saved, 0)) };
  });
}
