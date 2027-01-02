import { create } from 'zustand';

import { parseBackup } from '@/lib/backup';
import { dueToRestore, nextDueAfterPay } from '@/lib/bills';
import { isDayKey, isStartDay, parts, todayKey } from '@/lib/dates';
import { isValidAmount } from '@/lib/money';
import { isPayMethod } from '@/lib/pay';
import { repeatKey } from '@/lib/repeats';
import { splitShares } from '@/lib/split';
import type { Bill, BillUnit, Category, Goal, GoalEntry, Iou, PayMethod, ThemePref, Tx } from '@/lib/types';

import * as db from './db';

const NAME_MAX = 32;
const NOTE_MAX = 80;

export type Settings = {
  budget: number;
  /** Day of the calendar month the budget month starts on, 1 to 28. 1 is the plain calendar month. */
  budgetStart: number;
  /** Monthly income in paise, for the "kept" figure on Insights. 0 when not given. */
  income: number;
  theme: ThemePref;
  gameBest: number;
  gameLastDay: string;
  gameLastScore: number;
  /** The first-run welcome has been seen or skipped. */
  welcomed: boolean;
  /** Bill reminders are switched on. Off until the person grants notification permission. */
  reminders: boolean;
  /** The app asks for the phone's fingerprint or screen lock before opening. */
  lock: boolean;
  /** The day the habit of the day was last marked as read. */
  habitDay: string;
  guessBest: number;
  /** Regular-payment suggestions the person said are not bills. */
  dismissedRepeats: string[];
  /** Home-screen reminders the person marked "Got it", and the day of the latest one. */
  dismissedTips: string[];
  tipDay: string;
  /** Folder outside the app where a backup file is kept up to date. Empty when automatic backup is off. */
  backupFolder: string;
  /** When the automatic backup was last written, as an ISO time. */
  backupSavedAt: string;
  /** Bank messages are read on this phone to suggest expenses. */
  smsOn: boolean;
  /** The paid-with tag of the last expense added by hand, offered again on the next one. */
  paidWith: PayMethod;
};

type Status = 'loading' | 'ready' | 'error';

/** `paidWith` left out means not tagged. */
export type TxInput = { amount: number; categoryId: number; note: string; day: string; paidWith?: PayMethod };
export type BillInput = { name: string; amount: number; categoryId: number; every: number; unit: BillUnit; nextDue: string };

type State = {
  status: Status;
  error: string | null;
  categories: Category[];
  txs: Tx[];
  bills: Bill[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  ious: Iou[];
  /** Bank messages already added or dismissed, by their id on this phone. */
  smsSeen: string[];
  noSpendDays: string[];
  settings: Settings;
  load: () => Promise<void>;
  addTx: (input: TxInput) => Promise<void>;
  /** Adds several expenses together, such as lines chosen from a bank statement. */
  addManyTx: (inputs: readonly TxInput[]) => Promise<void>;
  /** Logs your share of a bill you paid and records what each friend owes. `input.amount` is the whole bill. Returns your share. */
  addSplitTx: (input: TxInput, friends: readonly string[], myShare?: number) => Promise<number>;
  /** A friend paid: logs `input.amount` as your share and records that you owe them that much. */
  addOwedTx: (input: TxInput, payer: string) => Promise<void>;
  updateBill: (id: number, input: BillInput) => Promise<void>;
  updateCategory: (id: number, name: string, icon: string, color: string) => Promise<void>;
  updateGoal: (id: number, name: string, target: number, icon: string) => Promise<void>;
  settleIou: (id: number) => Promise<void>;
  dismissRepeat: (name: string, amount: number) => Promise<void>;
  recordGuess: (score: number) => Promise<void>;
  updateTx: (id: number, input: TxInput) => Promise<void>;
  deleteTx: (id: number) => Promise<void>;
  addCategory: (name: string, icon: string, color: string) => Promise<number>;
  setCategoryArchived: (id: number, archived: boolean) => Promise<void>;
  /** Monthly limit for one category, in paise. 0 removes it. */
  setCategoryBudget: (id: number, paise: number) => Promise<void>;
  addBill: (input: BillInput) => Promise<void>;
  deleteBill: (id: number) => Promise<void>;
  payBill: (id: number) => Promise<void>;
  addGoal: (name: string, target: number, icon: string) => Promise<void>;
  deleteGoal: (id: number) => Promise<void>;
  addGoalEntry: (goalId: number, amount: number) => Promise<void>;
  markNoSpend: (day: string) => Promise<void>;
  setBudget: (paise: number) => Promise<void>;
  setBudgetStart: (day: number) => Promise<void>;
  setIncome: (paise: number) => Promise<void>;
  setTheme: (theme: ThemePref) => Promise<void>;
  setWelcomed: () => Promise<void>;
  setReminders: (on: boolean) => Promise<void>;
  setLock: (on: boolean) => Promise<void>;
  setSmsOn: (on: boolean) => Promise<void>;
  markSmsSeen: (id: string) => Promise<void>;
  markHabitRead: (day: string) => Promise<void>;
  rememberPaidWith: (method: PayMethod) => Promise<void>;
  dismissTip: (id: string, day: string) => Promise<void>;
  /** Replaces all data with a backup file's contents. Throws, changing nothing, if the file is not valid. */
  restore: (backupText: string) => Promise<void>;
  setBackupFolder: (uri: string) => Promise<void>;
  setBackupSaved: (iso: string) => Promise<void>;
  /** Deletes every expense, bill, goal, split and setting, leaving a fresh diary. Cannot be undone. */
  eraseAll: () => Promise<void>;
  recordGame: (score: number) => Promise<void>;
};

const DEFAULT_SETTINGS: Settings = { budget: 0, budgetStart: 1, income: 0, theme: 'system', gameBest: 0, gameLastDay: '', gameLastScore: 0, welcomed: false, reminders: false, lock: false, habitDay: '', guessBest: 0, dismissedRepeats: [], dismissedTips: [], tipDay: '', backupFolder: '', backupSavedAt: '', smsOn: false, paidWith: '' };

/** Settings tied to this phone rather than to the diary, kept through a restore. */
function deviceSettings(settings: Settings): Record<string, string> {
  return {
    lock: settings.lock ? '1' : '0',
    backupFolder: settings.backupFolder,
    backupSavedAt: settings.backupSavedAt,
    smsOn: settings.smsOn ? '1' : '0',
  };
}

const MAX_DISMISSED = 100;
const MAX_IMPORT = 2_000;

/** A stored list of keys. Anything unreadable counts as an empty list. */
function parseKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string').slice(-MAX_DISMISSED) : [];
  } catch {
    return [];
  }
}

function parseSettings(raw: Record<string, string>): Settings {
  const int = (key: string) => {
    const n = Number(raw[key]);
    return Number.isInteger(n) && n >= 0 ? n : 0;
  };
  const theme = raw.theme;
  return {
    budget: int('budget'),
    budgetStart: isStartDay(int('budgetStart')) ? int('budgetStart') : 1,
    income: int('income'),
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    gameBest: int('gameBest'),
    gameLastDay: raw.gameLastDay && isDayKey(raw.gameLastDay) ? raw.gameLastDay : '',
    gameLastScore: int('gameLastScore'),
    welcomed: raw.welcomed === '1',
    reminders: raw.reminders === '1',
    lock: raw.lock === '1',
    habitDay: raw.habitDay && isDayKey(raw.habitDay) ? raw.habitDay : '',
    guessBest: int('guessBest'),
    dismissedRepeats: parseKeys(raw.dismissedRepeats),
    dismissedTips: parseKeys(raw.dismissedTips),
    tipDay: raw.tipDay && isDayKey(raw.tipDay) ? raw.tipDay : '',
    backupFolder: raw.backupFolder ?? '',
    backupSavedAt: raw.backupSavedAt ?? '',
    smsOn: raw.smsOn === '1',
    paidWith: isPayMethod(raw.paidWith) ? raw.paidWith : '',
  };
}

function cleanName(name: string, what: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (trimmed === '') throw new Error(`Give the ${what} a name.`);
  if (trimmed.length > NAME_MAX) throw new Error(`Keep the ${what} name under ${NAME_MAX} characters.`);
  return trimmed;
}

function assertAmount(paise: number): void {
  if (!isValidAmount(paise)) throw new Error('Enter an amount above ₹0.');
}

function assertDay(day: string): void {
  if (!isDayKey(day)) throw new Error('That date is not valid.');
}

/** Newest first, matching the order the database returns. */
const byNewest = (a: Tx, b: Tx) =>
  b.day.localeCompare(a.day) || b.createdAt - a.createdAt || b.id - a.id;

const byDue = (a: Bill, b: Bill) => a.nextDue.localeCompare(b.nextDue) || a.id - b.id;

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

const paying = new Set<number>();

export const useStore = create<State>((set, get) => {
  const requireCategory = (id: number): void => {
    if (!get().categories.some((c) => c.id === id)) throw new Error('Pick a category.');
  };

  const cleanTx = (input: TxInput): Required<TxInput> => {
    assertAmount(input.amount);
    assertDay(input.day);
    requireCategory(input.categoryId);
    if (input.day > todayKey()) throw new Error('An expense cannot be in the future.');
    const paidWith = input.paidWith ?? '';
    if (!isPayMethod(paidWith)) throw new Error('Pick cash, UPI or card.');
    return { ...input, note: input.note.trim().slice(0, NOTE_MAX), paidWith };
  };

  return {
    status: 'loading',
    error: null,
    categories: [],
    txs: [],
    bills: [],
    goals: [],
    goalEntries: [],
    ious: [],
    smsSeen: [],
    noSpendDays: [],
    settings: DEFAULT_SETTINGS,

    load: async () => {
      // After a restore or an erase the app is already on screen: reload underneath it, with no blank in between.
      set((s) => ({ status: s.status === 'ready' ? 'ready' : 'loading', error: null }));
      try {
        const snapshot = await db.loadAll();
        const smsSeen = await db.loadSmsSeen();
        set({ ...snapshot, smsSeen, settings: parseSettings(snapshot.settings), status: 'ready' });
      } catch (error: unknown) {
        set({ status: 'error', error: describeError(error) });
      }
    },

    addTx: async (input) => {
      const clean = cleanTx(input);
      const row = { ...clean, createdAt: Date.now(), billId: null, prevDue: null };
      const id = await db.insertTx(row);
      set((s) => ({
        txs: [...s.txs, { ...row, id }].sort(byNewest),
        noSpendDays: s.noSpendDays.filter((d) => d !== clean.day),
      }));
    },

    addManyTx: async (inputs) => {
      if (inputs.length === 0) return;
      if (inputs.length > MAX_IMPORT) throw new Error(`Add at most ${MAX_IMPORT} expenses at a time.`);
      const now = Date.now();
      // Every line is checked before anything is written, so one bad line stops the whole import.
      const rows = inputs.map((input, index) => ({ ...cleanTx(input), createdAt: now + index, billId: null, prevDue: null }));
      const ids = await db.insertManyTx(rows);
      const days = new Set(rows.map((row) => row.day));
      set((s) => ({
        txs: [...s.txs, ...rows.map((row, index) => ({ ...row, id: ids[index] ?? 0 }))].sort(byNewest),
        noSpendDays: s.noSpendDays.filter((d) => !days.has(d)),
      }));
    },

    addOwedTx: async (input, payer) => {
      const clean = cleanTx(input);
      const name = cleanName(payer, 'friend');
      const row = { ...clean, createdAt: Date.now(), billId: null, prevDue: null };
      const note = clean.note === '' ? (get().categories.find((c) => c.id === clean.categoryId)?.name ?? '') : clean.note;
      const owed = [{ name, amount: clean.amount, note, day: clean.day, settled: false, owesMe: false }];
      const { txId, iouIds } = await db.insertSplitTx(row, owed);
      set((s) => ({
        txs: [...s.txs, { ...row, id: txId }].sort(byNewest),
        ious: [...s.ious, { ...owed[0]!, id: iouIds[0] ?? 0 }],
        noSpendDays: s.noSpendDays.filter((d) => d !== clean.day),
      }));
    },

    updateBill: async (id, input) => {
      if (!get().bills.some((b) => b.id === id)) throw new Error('That bill no longer exists.');
      const name = cleanName(input.name, 'bill');
      assertAmount(input.amount);
      assertDay(input.nextDue);
      requireCategory(input.categoryId);
      if (!Number.isInteger(input.every) || input.every < 1 || input.every > 366) throw new Error('Pick how often this bill repeats.');
      const next = { ...input, id, name, anchorDay: parts(input.nextDue).d };
      await db.updateBill(next);
      set((s) => ({ bills: s.bills.map((b) => (b.id === id ? next : b)).sort(byDue) }));
    },

    updateCategory: async (id, name, icon, color) => {
      requireCategory(id);
      const clean = cleanName(name, 'category');
      const taken = get().categories.some((c) => c.id !== id && !c.archived && c.name.toLowerCase() === clean.toLowerCase());
      if (taken) throw new Error(`You already have a category called ${clean}.`);
      await db.updateCategory(id, clean, icon, color);
      set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, name: clean, icon, color } : c)) }));
    },

    updateGoal: async (id, name, target, icon) => {
      if (!get().goals.some((g) => g.id === id)) throw new Error('That goal no longer exists.');
      const clean = cleanName(name, 'goal');
      assertAmount(target);
      await db.updateGoal(id, clean, target, icon);
      set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { id, name: clean, target, icon } : g)) }));
    },

    addSplitTx: async (input, friends, myShare) => {
      const clean = cleanTx(input);
      if (friends.length === 0) throw new Error('Add at least one friend to split with.');
      const shares = splitShares(clean.amount, friends.length, myShare);
      const row = { ...clean, amount: shares.mine, createdAt: Date.now(), billId: null, prevDue: null };
      const note = clean.note === '' ? (get().categories.find((c) => c.id === clean.categoryId)?.name ?? '') : clean.note;
      const owed = friends.map((name) => ({ name, amount: shares.each, note, day: clean.day, settled: false, owesMe: true }));
      const { txId, iouIds } = await db.insertSplitTx(row, owed);
      set((s) => ({
        txs: [...s.txs, { ...row, id: txId }].sort(byNewest),
        ious: [...s.ious, ...owed.map((iou, index) => ({ ...iou, id: iouIds[index] ?? 0 }))],
        noSpendDays: s.noSpendDays.filter((d) => d !== clean.day),
      }));
      return shares.mine;
    },

    settleIou: async (id) => {
      await db.settleIou(id);
      set((s) => ({ ious: s.ious.map((iou) => (iou.id === id ? { ...iou, settled: true } : iou)) }));
    },

    dismissRepeat: async (name, amount) => {
      const dismissedRepeats = [...new Set([...get().settings.dismissedRepeats, repeatKey(name, amount)])].slice(-MAX_DISMISSED);
      await db.putSettings({ dismissedRepeats: JSON.stringify(dismissedRepeats) });
      set((s) => ({ settings: { ...s.settings, dismissedRepeats } }));
    },

    recordGuess: async (score) => {
      const guessBest = Math.max(get().settings.guessBest, score);
      await db.putSettings({ guessBest: String(guessBest) });
      set((s) => ({ settings: { ...s.settings, guessBest } }));
    },

    updateTx: async (id, input) => {
      const existing = get().txs.find((t) => t.id === id);
      if (!existing) throw new Error('That expense no longer exists.');
      const next = { ...existing, ...cleanTx(input) };
      await db.updateTx(next);
      set((s) => ({
        txs: s.txs.map((t) => (t.id === id ? next : t)).sort(byNewest),
        noSpendDays: s.noSpendDays.filter((d) => d !== next.day),
      }));
    },

    deleteTx: async (id) => {
      const tx = get().txs.find((t) => t.id === id);
      // Deleting the latest payment of a bill undoes "Mark paid": the bill becomes due again.
      const nextDue = tx ? dueToRestore(tx, get().txs, get().bills) : null;
      const restore = tx && tx.billId !== null && nextDue !== null ? { billId: tx.billId, nextDue } : undefined;
      await db.deleteTx(id, restore);
      set((s) => ({
        txs: s.txs.filter((t) => t.id !== id),
        bills: restore ? s.bills.map((b) => (b.id === restore.billId ? { ...b, nextDue: restore.nextDue } : b)).sort(byDue) : s.bills,
      }));
    },

    addCategory: async (name, icon, color) => {
      const clean = cleanName(name, 'category');
      const taken = get().categories.some((c) => !c.archived && c.name.toLowerCase() === clean.toLowerCase());
      if (taken) throw new Error(`You already have a category called ${clean}.`);
      const id = await db.insertCategory(clean, icon, color);
      set((s) => ({ categories: [...s.categories, { id, name: clean, icon, color, archived: false, budget: 0 }] }));
      return id;
    },

    setCategoryArchived: async (id, archived) => {
      const active = get().categories.filter((c) => !c.archived);
      if (archived && active.length <= 1) throw new Error('Keep at least one category.');
      await db.setCategoryArchived(id, archived);
      set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, archived } : c)) }));
    },

    setCategoryBudget: async (id, paise) => {
      requireCategory(id);
      if (paise !== 0) assertAmount(paise);
      await db.setCategoryBudget(id, paise);
      set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, budget: paise } : c)) }));
    },

    addBill: async (input) => {
      const name = cleanName(input.name, 'bill');
      assertAmount(input.amount);
      assertDay(input.nextDue);
      requireCategory(input.categoryId);
      if (!Number.isInteger(input.every) || input.every < 1 || input.every > 366) {
        throw new Error('Pick how often this bill repeats.');
      }
      const row = { ...input, name, anchorDay: parts(input.nextDue).d };
      const id = await db.insertBill(row);
      set((s) => ({ bills: [...s.bills, { ...row, id }].sort(byDue) }));
    },

    deleteBill: async (id) => {
      await db.deleteBill(id);
      set((s) => ({
        bills: s.bills.filter((b) => b.id !== id),
        txs: s.txs.map((t) => (t.billId === id ? { ...t, billId: null } : t)),
      }));
    },

    payBill: async (id) => {
      // A second tap while the first payment is still saving must not log the bill twice.
      if (paying.has(id)) return;
      const bill = get().bills.find((b) => b.id === id);
      if (!bill) throw new Error('That bill no longer exists.');
      const day = todayKey();
      const nextDue = nextDueAfterPay(bill, day);
      const row = { amount: bill.amount, categoryId: bill.categoryId, note: bill.name, day, createdAt: Date.now(), billId: id, prevDue: bill.nextDue, paidWith: '' as const };
      paying.add(id);
      let txId: number;
      try {
        txId = await db.payBill(id, nextDue, row);
      } finally {
        paying.delete(id);
      }
      set((s) => ({
        txs: [...s.txs, { ...row, id: txId }].sort(byNewest),
        bills: s.bills.map((b) => (b.id === id ? { ...b, nextDue } : b)).sort(byDue),
        noSpendDays: s.noSpendDays.filter((d) => d !== day),
      }));
    },

    addGoal: async (name, target, icon) => {
      const clean = cleanName(name, 'goal');
      assertAmount(target);
      const id = await db.insertGoal(clean, target, icon);
      set((s) => ({ goals: [...s.goals, { id, name: clean, target, icon }] }));
    },

    deleteGoal: async (id) => {
      await db.deleteGoal(id);
      set((s) => ({
        goals: s.goals.filter((g) => g.id !== id),
        goalEntries: s.goalEntries.filter((e) => e.goalId !== id),
      }));
    },

    addGoalEntry: async (goalId, amount) => {
      if (!isValidAmount(Math.abs(amount))) throw new Error('Enter an amount above ₹0.');
      const saved = get().goalEntries.filter((e) => e.goalId === goalId).reduce((t, e) => t + e.amount, 0);
      if (saved + amount < 0) throw new Error('You cannot take out more than you have saved.');
      const day = todayKey();
      const id = await db.insertGoalEntry(goalId, amount, day);
      set((s) => ({ goalEntries: [...s.goalEntries, { id, goalId, amount, day }] }));
    },

    markNoSpend: async (day) => {
      assertDay(day);
      if (get().txs.some((t) => t.day === day)) throw new Error('You already logged a spend that day.');
      await db.insertNoSpendDay(day);
      set((s) => ({ noSpendDays: s.noSpendDays.includes(day) ? s.noSpendDays : [...s.noSpendDays, day] }));
    },

    setBudget: async (paise) => {
      if (paise !== 0) assertAmount(paise);
      await db.putSettings({ budget: String(paise) });
      set((s) => ({ settings: { ...s.settings, budget: paise } }));
    },

    setBudgetStart: async (day) => {
      if (!isStartDay(day)) throw new Error('Pick a start day from the 1st to the 28th.');
      await db.putSettings({ budgetStart: String(day) });
      set((s) => ({ settings: { ...s.settings, budgetStart: day } }));
    },

    setIncome: async (paise) => {
      if (paise !== 0) assertAmount(paise);
      await db.putSettings({ income: String(paise) });
      set((s) => ({ settings: { ...s.settings, income: paise } }));
    },

    setTheme: async (theme) => {
      await db.putSettings({ theme });
      set((s) => ({ settings: { ...s.settings, theme } }));
    },

    setWelcomed: async () => {
      await db.putSettings({ welcomed: '1' });
      set((s) => ({ settings: { ...s.settings, welcomed: true } }));
    },

    setReminders: async (on) => {
      await db.putSettings({ reminders: on ? '1' : '0' });
      set((s) => ({ settings: { ...s.settings, reminders: on } }));
    },

    dismissTip: async (id, day) => {
      const dismissedTips = [...new Set([...get().settings.dismissedTips, id])];
      await db.putSettings({ dismissedTips: JSON.stringify(dismissedTips), tipDay: day });
      set((s) => ({ settings: { ...s.settings, dismissedTips, tipDay: day } }));
    },

    rememberPaidWith: async (method) => {
      if (method === get().settings.paidWith) return;
      await db.putSettings({ paidWith: method });
      set((s) => ({ settings: { ...s.settings, paidWith: method } }));
    },

    markHabitRead: async (day) => {
      assertDay(day);
      await db.putSettings({ habitDay: day });
      set((s) => ({ settings: { ...s.settings, habitDay: day } }));
    },

    setSmsOn: async (on) => {
      await db.putSettings({ smsOn: on ? '1' : '0' });
      set((s) => ({ settings: { ...s.settings, smsOn: on } }));
    },

    markSmsSeen: async (id) => {
      if (id === '' || id.length > 64) throw new Error('That message could not be marked.');
      await db.insertSmsSeen(id);
      set((s) => ({ smsSeen: s.smsSeen.includes(id) ? s.smsSeen : [...s.smsSeen, id] }));
    },

    setLock: async (on) => {
      await db.putSettings({ lock: on ? '1' : '0' });
      set((s) => ({ settings: { ...s.settings, lock: on } }));
    },

    restore: async (backupText) => {
      const data = parseBackup(backupText);
      // The app lock and backup folder belong to this phone, not to the backup: a restore leaves them as they are.
      const settings = { ...data.settings, ...deviceSettings(get().settings) };
      await db.replaceAll({ ...data, settings });
      await get().load();
      if (get().status === 'error') throw new Error(get().error ?? 'The restored data could not be opened.');
    },

    setBackupFolder: async (uri) => {
      await db.putSettings({ backupFolder: uri, backupSavedAt: '' });
      set((s) => ({ settings: { ...s.settings, backupFolder: uri, backupSavedAt: '' } }));
    },

    setBackupSaved: async (iso) => {
      await db.putSettings({ backupSavedAt: iso });
      set((s) => ({ settings: { ...s.settings, backupSavedAt: iso } }));
    },

    eraseAll: async () => {
      // Only the app lock is kept. Dropping the backup folder switches automatic backup off, so the
      // erased diary can never overwrite the last good backup file.
      await db.eraseAll({ lock: get().settings.lock ? '1' : '0' });
      await get().load();
      if (get().status === 'error') throw new Error(get().error ?? 'The app could not reopen after erasing.');
    },

    recordGame: async (score) => {
      const day = todayKey();
      const gameBest = Math.max(get().settings.gameBest, score);
      await db.putSettings({ gameLastDay: day, gameLastScore: String(score), gameBest: String(gameBest) });
      set((s) => ({ settings: { ...s.settings, gameBest, gameLastDay: day, gameLastScore: score } }));
    },
  };
});
