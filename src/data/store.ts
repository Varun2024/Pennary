import { create } from 'zustand';

import { parseBackup } from '@/lib/backup';
import { dueToRestore, nextDueAfterPay } from '@/lib/bills';
import { isDayKey, parts, todayKey } from '@/lib/dates';
import { isValidAmount } from '@/lib/money';
import type { Bill, BillUnit, Category, Goal, GoalEntry, ThemePref, Tx } from '@/lib/types';

import * as db from './db';

const NAME_MAX = 32;
const NOTE_MAX = 80;

export type Settings = {
  budget: number;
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
};

type Status = 'loading' | 'ready' | 'error';

export type TxInput = { amount: number; categoryId: number; note: string; day: string };
export type BillInput = { name: string; amount: number; categoryId: number; every: number; unit: BillUnit; nextDue: string };

type State = {
  status: Status;
  error: string | null;
  categories: Category[];
  txs: Tx[];
  bills: Bill[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  noSpendDays: string[];
  settings: Settings;
  load: () => Promise<void>;
  addTx: (input: TxInput) => Promise<void>;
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
  setTheme: (theme: ThemePref) => Promise<void>;
  setWelcomed: () => Promise<void>;
  setReminders: (on: boolean) => Promise<void>;
  setLock: (on: boolean) => Promise<void>;
  /** Replaces all data with a backup file's contents. Throws, changing nothing, if the file is not valid. */
  restore: (backupText: string) => Promise<void>;
  recordGame: (score: number) => Promise<void>;
};

const DEFAULT_SETTINGS: Settings = { budget: 0, theme: 'system', gameBest: 0, gameLastDay: '', gameLastScore: 0, welcomed: false, reminders: false, lock: false };

function parseSettings(raw: Record<string, string>): Settings {
  const int = (key: string) => {
    const n = Number(raw[key]);
    return Number.isInteger(n) && n >= 0 ? n : 0;
  };
  const theme = raw.theme;
  return {
    budget: int('budget'),
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    gameBest: int('gameBest'),
    gameLastDay: raw.gameLastDay && isDayKey(raw.gameLastDay) ? raw.gameLastDay : '',
    gameLastScore: int('gameLastScore'),
    welcomed: raw.welcomed === '1',
    reminders: raw.reminders === '1',
    lock: raw.lock === '1',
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

  const cleanTx = (input: TxInput): TxInput => {
    assertAmount(input.amount);
    assertDay(input.day);
    requireCategory(input.categoryId);
    if (input.day > todayKey()) throw new Error('An expense cannot be in the future.');
    return { ...input, note: input.note.trim().slice(0, NOTE_MAX) };
  };

  return {
    status: 'loading',
    error: null,
    categories: [],
    txs: [],
    bills: [],
    goals: [],
    goalEntries: [],
    noSpendDays: [],
    settings: DEFAULT_SETTINGS,

    load: async () => {
      set({ status: 'loading', error: null });
      try {
        const snapshot = await db.loadAll();
        set({ ...snapshot, settings: parseSettings(snapshot.settings), status: 'ready' });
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
      const row = { amount: bill.amount, categoryId: bill.categoryId, note: bill.name, day, createdAt: Date.now(), billId: id, prevDue: bill.nextDue };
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

    setLock: async (on) => {
      await db.putSettings({ lock: on ? '1' : '0' });
      set((s) => ({ settings: { ...s.settings, lock: on } }));
    },

    restore: async (backupText) => {
      const data = parseBackup(backupText);
      // The app lock belongs to this phone, not to the backup: a restore neither removes it nor adds one.
      const settings = { ...data.settings, lock: get().settings.lock ? '1' : '0' };
      await db.replaceAll({ ...data, settings });
      await get().load();
      if (get().status === 'error') throw new Error(get().error ?? 'The restored data could not be opened.');
    },

    recordGame: async (score) => {
      const day = todayKey();
      const gameBest = Math.max(get().settings.gameBest, score);
      await db.putSettings({ gameLastDay: day, gameLastScore: String(score), gameBest: String(gameBest) });
      set((s) => ({ settings: { ...s.settings, gameBest, gameLastDay: day, gameLastScore: score } }));
    },
  };
});
