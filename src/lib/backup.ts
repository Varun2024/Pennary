import { isDayKey } from './dates';
import { isValidAmount } from './money';
import { isPayMethod, payLabel } from './pay';
import type { Bill, Category, Goal, GoalEntry, Iou, Tx } from './types';

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const MAX_ROWS = 200_000;
const MAX_TEXT = 80;
const SETTING_KEYS = ['budget', 'income', 'theme', 'gameBest', 'gameLastDay', 'gameLastScore', 'welcomed', 'reminders', 'habitDay', 'guessBest', 'dismissedRepeats', 'budgetStart', 'paidWith'] as const;

export type BackupData = {
  categories: Category[];
  txs: Tx[];
  bills: Bill[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  ious: Iou[];
  noSpendDays: string[];
  settings: Record<string, string>;
};

export function toBackup(data: BackupData, exportedAt: string): string {
  return JSON.stringify({ app: 'pennary', version: BACKUP_VERSION, exportedAt, data });
}

class BackupError extends Error {}

const fail = (what: string): never => {
  throw new BackupError(`This backup cannot be used: ${what}.`);
};

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const isText = (v: unknown, max = MAX_TEXT): v is string => typeof v === 'string' && v.length <= max;
const isDay = (v: unknown): v is string => typeof v === 'string' && isDayKey(v);
const isMoney = (v: unknown): v is number => typeof v === 'number' && isValidAmount(v);

function rows(source: Obj, key: string): Obj[] {
  const list = source[key];
  if (!Array.isArray(list)) return fail(`"${key}" is missing`);
  if (list.length > MAX_ROWS) return fail(`"${key}" has too many rows`);
  if (!list.every(isObj)) return fail(`"${key}" has a damaged row`);
  return list;
}

function uniqueIds(list: readonly { id: number }[], key: string): Set<number> {
  const ids = new Set(list.map((row) => row.id));
  if (ids.size !== list.length) fail(`"${key}" repeats an id`);
  return ids;
}

/**
 * Reads a backup file. The file is untrusted: it may be damaged, hand-edited or not ours at
 * all, so every field is checked and every reference must resolve before anything is restored.
 */
export function parseBackup(text: string): BackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail('it is not a Pennary backup file');
  }
  if (!isObj(parsed) || parsed.app !== 'pennary' || !isObj(parsed.data)) return fail('it is not a Pennary backup file');
  if (parsed.version !== BACKUP_VERSION) return fail('it was made by a newer version of the app');
  const data = parsed.data;

  const categories = rows(data, 'categories').map((r): Category => {
    const ok = isId(r.id) && isText(r.name) && r.name !== '' && isText(r.icon, 24) &&
      typeof r.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(r.color) && typeof r.archived === 'boolean' &&
      // Backups made before category limits existed have no budget field.
      (r.budget === undefined || r.budget === 0 || isMoney(r.budget));
    if (!ok) fail('a category is damaged');
    return {
      id: r.id as number, name: r.name as string, icon: r.icon as string, color: r.color as string,
      archived: r.archived as boolean, budget: (r.budget as number | undefined) ?? 0,
    };
  });
  if (categories.length === 0) fail('it has no categories');
  const categoryIds = uniqueIds(categories, 'categories');

  const bills = rows(data, 'bills').map((r): Bill => {
    const ok = isId(r.id) && isText(r.name) && r.name !== '' && isMoney(r.amount) && isId(r.categoryId) &&
      categoryIds.has(r.categoryId) && isId(r.every) && r.every <= 366 && (r.unit === 'day' || r.unit === 'month') &&
      isId(r.anchorDay) && r.anchorDay <= 31 && isDay(r.nextDue);
    if (!ok) fail('a bill is damaged');
    return {
      id: r.id as number, name: r.name as string, amount: r.amount as number, categoryId: r.categoryId as number,
      every: r.every as number, unit: r.unit as Bill['unit'], anchorDay: r.anchorDay as number, nextDue: r.nextDue as string,
    };
  });
  const billIds = uniqueIds(bills, 'bills');

  const txs = rows(data, 'txs').map((r): Tx => {
    const ok = isId(r.id) && isMoney(r.amount) && isId(r.categoryId) && categoryIds.has(r.categoryId) &&
      isText(r.note) && isDay(r.day) && Number.isInteger(r.createdAt) && (r.createdAt as number) >= 0 &&
      (r.billId === null || (isId(r.billId) && billIds.has(r.billId))) &&
      (r.prevDue === null || r.prevDue === undefined || isDay(r.prevDue)) &&
      // Backups made before the paid-with tag existed have no such field.
      (r.paidWith === undefined || isPayMethod(r.paidWith));
    if (!ok) fail('an expense is damaged');
    return {
      id: r.id as number, amount: r.amount as number, categoryId: r.categoryId as number, note: r.note as string,
      day: r.day as string, createdAt: r.createdAt as number, billId: r.billId as number | null,
      prevDue: (r.prevDue as string | null | undefined) ?? null,
      paidWith: (r.paidWith as Tx['paidWith'] | undefined) ?? '',
    };
  });
  uniqueIds(txs, 'txs');

  const goals = rows(data, 'goals').map((r): Goal => {
    if (!(isId(r.id) && isText(r.name) && r.name !== '' && isMoney(r.target) && isText(r.icon, 24))) fail('a goal is damaged');
    return { id: r.id as number, name: r.name as string, target: r.target as number, icon: r.icon as string };
  });
  const goalIds = uniqueIds(goals, 'goals');

  const goalEntries = rows(data, 'goalEntries').map((r): GoalEntry => {
    const ok = isId(r.id) && isId(r.goalId) && goalIds.has(r.goalId) && typeof r.amount === 'number' &&
      r.amount !== 0 && isValidAmount(Math.abs(r.amount)) && isDay(r.day);
    if (!ok) fail('a savings entry is damaged');
    return { id: r.id as number, goalId: r.goalId as number, amount: r.amount as number, day: r.day as string };
  });
  uniqueIds(goalEntries, 'goalEntries');

  // Backups made before splitting existed have no "ious".
  const ious = (data.ious === undefined ? [] : rows(data, 'ious')).map((r): Iou => {
    const ok = isId(r.id) && isText(r.name, 24) && r.name !== '' && isMoney(r.amount) && isText(r.note) && isDay(r.day) && typeof r.settled === 'boolean' &&
      (r.owesMe === undefined || typeof r.owesMe === 'boolean');
    if (!ok) fail('a split is damaged');
    return { id: r.id as number, name: r.name as string, amount: r.amount as number, note: r.note as string, day: r.day as string, settled: r.settled as boolean, owesMe: (r.owesMe as boolean | undefined) ?? true };
  });
  uniqueIds(ious, 'ious');

  const noSpend = data.noSpendDays;
  if (!Array.isArray(noSpend) || noSpend.length > MAX_ROWS || !noSpend.every(isDay)) return fail('the no-spend days are damaged');

  if (!isObj(data.settings)) return fail('the settings are damaged');
  const settings: Record<string, string> = {};
  for (const key of SETTING_KEYS) {
    const value = data.settings[key];
    if (value === undefined) continue;
    if (!isText(value, key === 'dismissedRepeats' ? 8_000 : 32)) return fail('the settings are damaged');
    settings[key] = value;
  }

  return { categories, txs, bills, goals, goalEntries, ious, noSpendDays: [...new Set(noSpend)], settings };
}

/** Spreadsheets run cells that start with these as formulas, so such text is defused with a quote. */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Expenses as CSV, newest first, amounts in rupees with two decimals. */
export function toCsv(txs: readonly Tx[], categories: readonly Category[]): string {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const lines = ['Date,Amount (INR),Category,Note,Bill payment,Paid with'];
  for (const tx of txs) {
    const amount = `${Math.floor(tx.amount / 100)}.${String(tx.amount % 100).padStart(2, '0')}`;
    lines.push([tx.day, amount, cell(names.get(tx.categoryId) ?? 'Uncategorised'), cell(tx.note), tx.billId === null ? 'No' : 'Yes', tx.paidWith === '' ? '' : payLabel(tx.paidWith)].join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}
