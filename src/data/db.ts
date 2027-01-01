import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { isPayMethod } from '@/lib/pay';
import type { Bill, BillUnit, Category, Goal, GoalEntry, Iou, Tx } from '@/lib/types';

const SCHEMA_VERSION = 7;

const DEFAULT_CATEGORIES: readonly (readonly [name: string, icon: string, color: string])[] = [
  ['Food', 'food', '#D9482B'],
  ['Groceries', 'basket', '#2F8F4E'],
  ['Transport', 'transit', '#2F6BD8'],
  ['Shopping', 'bag', '#C73E86'],
  ['Bills', 'receipt', '#B07508'],
  ['Rent', 'home', '#16807F'],
  ['Health', 'health', '#7453C4'],
  ['Fun', 'ticket', '#6B7F12'],
  ['Recharge', 'phone', '#8A5A2B'],
  ['Other', 'dots', '#646B78'],
];

let opening: Promise<SQLiteDatabase> | null = null;

/** One shared connection. A failed open is not cached, so a retry can succeed. */
export function getDb(): Promise<SQLiteDatabase> {
  if (!opening) {
    opening = open().catch((error: unknown) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

async function open(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('pennary.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!row) throw new Error('Could not read the database version');
  if (row.user_version > SCHEMA_VERSION) {
    throw new Error('This data was saved by a newer version of the app. Update the app to open it.');
  }
  if (row.user_version === SCHEMA_VERSION) return;

  // One step per version, each guarded, so an install on any older version runs only what it lacks.
  await db.withTransactionAsync(async () => {
    if (row.user_version < 1) await createV1(db);
    if (row.user_version < 2) await db.execAsync('ALTER TABLE transactions ADD COLUMN prev_due TEXT');
    if (row.user_version < 3) await db.execAsync('ALTER TABLE categories ADD COLUMN budget INTEGER NOT NULL DEFAULT 0');
    if (row.user_version < 4) {
      await db.execAsync(`
        CREATE TABLE ious (
          id INTEGER PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          amount INTEGER NOT NULL CHECK (amount > 0),
          note TEXT NOT NULL DEFAULT '',
          day TEXT NOT NULL,
          settled INTEGER NOT NULL DEFAULT 0
        );
      `);
    }
    if (row.user_version < 5) await db.execAsync('ALTER TABLE ious ADD COLUMN owes_me INTEGER NOT NULL DEFAULT 1');
    if (row.user_version < 6) await db.execAsync('CREATE TABLE sms_seen (id TEXT PRIMARY KEY NOT NULL)');
    if (row.user_version < 7) await db.execAsync("ALTER TABLE transactions ADD COLUMN paid_with TEXT NOT NULL DEFAULT ''");
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

async function createV1(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE bills (
      id INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      category_id INTEGER NOT NULL REFERENCES categories(id),
      every INTEGER NOT NULL CHECK (every > 0),
      unit TEXT NOT NULL CHECK (unit IN ('day', 'month')),
      anchor_day INTEGER NOT NULL,
      next_due TEXT NOT NULL
    );
    CREATE TABLE transactions (
      id INTEGER PRIMARY KEY NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      category_id INTEGER NOT NULL REFERENCES categories(id),
      note TEXT NOT NULL DEFAULT '',
      day TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      bill_id INTEGER REFERENCES bills(id) ON DELETE SET NULL
    );
    CREATE INDEX transactions_day ON transactions(day);
    CREATE TABLE goals (
      id INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      target INTEGER NOT NULL CHECK (target > 0),
      icon TEXT NOT NULL
    );
    CREATE TABLE goal_entries (
      id INTEGER PRIMARY KEY NOT NULL,
      goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL CHECK (amount <> 0),
      day TEXT NOT NULL
    );
    CREATE TABLE no_spend_days (day TEXT PRIMARY KEY NOT NULL);
    CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `);
  for (const [name, icon, color] of DEFAULT_CATEGORIES) {
    await db.runAsync('INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)', name, icon, color);
  }
}

type CategoryRow = { id: number; name: string; icon: string; color: string; archived: number; budget: number };
type TxRow = {
  id: number;
  amount: number;
  category_id: number;
  note: string;
  day: string;
  created_at: number;
  bill_id: number | null;
  prev_due: string | null;
  paid_with: string;
};
type BillRow = {
  id: number;
  name: string;
  amount: number;
  category_id: number;
  every: number;
  unit: BillUnit;
  anchor_day: number;
  next_due: string;
};
type GoalEntryRow = { id: number; goal_id: number; amount: number; day: string };
type IouRow = { id: number; name: string; amount: number; note: string; day: string; settled: number; owes_me: number };

export type Snapshot = {
  categories: Category[];
  txs: Tx[];
  bills: Bill[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  ious: Iou[];
  noSpendDays: string[];
  settings: Record<string, string>;
};

// ponytail: loads every row into memory. Fine for years of personal logging;
// page transactions by month if a database ever passes ~50k rows.
export async function loadAll(): Promise<Snapshot> {
  const db = await getDb();
  const [categories, txs, bills, goals, goalEntries, noSpend, settings] = await Promise.all([
    db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY id'),
    db.getAllAsync<TxRow>('SELECT * FROM transactions ORDER BY day DESC, created_at DESC, id DESC'),
    db.getAllAsync<BillRow>('SELECT * FROM bills ORDER BY next_due'),
    db.getAllAsync<Goal>('SELECT * FROM goals ORDER BY id'),
    db.getAllAsync<GoalEntryRow>('SELECT * FROM goal_entries ORDER BY id'),
    db.getAllAsync<{ day: string }>('SELECT day FROM no_spend_days'),
    db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings'),
  ]);
  const ious = await db.getAllAsync<IouRow>('SELECT * FROM ious ORDER BY id');
  return {
    ious: ious.map((i) => ({ id: i.id, name: i.name, amount: i.amount, note: i.note, day: i.day, settled: i.settled === 1, owesMe: i.owes_me === 1 })),
    categories: categories.map((c) => ({ ...c, archived: c.archived === 1 })),
    txs: txs.map(toTx),
    bills: bills.map(toBill),
    goals,
    goalEntries: goalEntries.map((e) => ({ id: e.id, goalId: e.goal_id, amount: e.amount, day: e.day })),
    noSpendDays: noSpend.map((r) => r.day),
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  };
}

const toTx = (r: TxRow): Tx => ({
  id: r.id,
  amount: r.amount,
  categoryId: r.category_id,
  note: r.note,
  day: r.day,
  createdAt: r.created_at,
  billId: r.bill_id,
  prevDue: r.prev_due,
  paidWith: isPayMethod(r.paid_with) ? r.paid_with : '',
});

const toBill = (r: BillRow): Bill => ({
  id: r.id,
  name: r.name,
  amount: r.amount,
  categoryId: r.category_id,
  every: r.every,
  unit: r.unit,
  anchorDay: r.anchor_day,
  nextDue: r.next_due,
});

export type NewTx = Omit<Tx, 'id'>;
export type NewBill = Omit<Bill, 'id'>;

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs writes one at a time. expo-sqlite transactions are not exclusive, so two
 * overlapping writes could otherwise share, or be rolled back by, each other's transaction.
 */
function write<T>(work: (db: SQLiteDatabase) => Promise<T>): Promise<T> {
  const run = queue.then(async () => work(await getDb()));
  queue = run.catch(() => undefined);
  return run;
}

const INSERT_TX =
  'INSERT INTO transactions (amount, category_id, note, day, created_at, bill_id, prev_due, paid_with) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
const CLEAR_NO_SPEND = 'DELETE FROM no_spend_days WHERE day = ?';

/** A spend and a no-spend mark cannot share a day, so the mark is cleared in the same transaction. */
export function insertTx(tx: NewTx): Promise<number> {
  return write(async (db) => {
    let id = 0;
    await db.withTransactionAsync(async () => {
      const result = await db.runAsync(INSERT_TX, tx.amount, tx.categoryId, tx.note, tx.day, tx.createdAt, tx.billId, tx.prevDue, tx.paidWith);
      id = result.lastInsertRowId;
      await db.runAsync(CLEAR_NO_SPEND, tx.day);
    });
    return id;
  });
}

/** Your share of a split bill and what each friend owes, saved together or not at all. */
export function insertSplitTx(tx: NewTx, ious: readonly Omit<Iou, 'id'>[]): Promise<{ txId: number; iouIds: number[] }> {
  return write(async (db) => {
    let txId = 0;
    const iouIds: number[] = [];
    await db.withTransactionAsync(async () => {
      const result = await db.runAsync(INSERT_TX, tx.amount, tx.categoryId, tx.note, tx.day, tx.createdAt, tx.billId, tx.prevDue, tx.paidWith);
      txId = result.lastInsertRowId;
      await db.runAsync(CLEAR_NO_SPEND, tx.day);
      for (const iou of ious) {
        const row = await db.runAsync('INSERT INTO ious (name, amount, note, day, owes_me) VALUES (?, ?, ?, ?, ?)', iou.name, iou.amount, iou.note, iou.day, iou.owesMe ? 1 : 0);
        iouIds.push(row.lastInsertRowId);
      }
    });
    return { txId, iouIds };
  });
}

export function settleIou(id: number): Promise<void> {
  return write(async (db) => {
    await db.runAsync('UPDATE ious SET settled = 1 WHERE id = ?', id);
  });
}

/** Many expenses at once, such as an imported statement: all of them are saved, or none. */
export function insertManyTx(txs: readonly NewTx[]): Promise<number[]> {
  return write(async (db) => {
    const ids: number[] = [];
    await db.withTransactionAsync(async () => {
      for (const tx of txs) {
        const result = await db.runAsync(INSERT_TX, tx.amount, tx.categoryId, tx.note, tx.day, tx.createdAt, tx.billId, tx.prevDue, tx.paidWith);
        ids.push(result.lastInsertRowId);
        await db.runAsync(CLEAR_NO_SPEND, tx.day);
      }
    });
    return ids;
  });
}

export function updateTx(tx: Tx): Promise<void> {
  return write((db) =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        'UPDATE transactions SET amount = ?, category_id = ?, note = ?, day = ?, paid_with = ? WHERE id = ?',
        tx.amount, tx.categoryId, tx.note, tx.day, tx.paidWith, tx.id,
      );
      await db.runAsync(CLEAR_NO_SPEND, tx.day);
    }),
  );
}

/** Deleting a bill payment can also put the bill's due date back, in the same transaction. */
export function deleteTx(id: number, restore?: { billId: number; nextDue: string }): Promise<void> {
  return write((db) =>
    db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
      if (restore) await db.runAsync('UPDATE bills SET next_due = ? WHERE id = ?', restore.nextDue, restore.billId);
    }),
  );
}

export function insertCategory(name: string, icon: string, color: string): Promise<number> {
  return write(async (db) => {
    const result = await db.runAsync('INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)', name, icon, color);
    return result.lastInsertRowId;
  });
}

export function setCategoryArchived(id: number, archived: boolean): Promise<void> {
  return write(async (db) => {
    await db.runAsync('UPDATE categories SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
  });
}

export function setCategoryBudget(id: number, budget: number): Promise<void> {
  return write(async (db) => {
    await db.runAsync('UPDATE categories SET budget = ? WHERE id = ?', budget, id);
  });
}

export function insertBill(bill: NewBill): Promise<number> {
  return write(async (db) => {
    const result = await db.runAsync(
      'INSERT INTO bills (name, amount, category_id, every, unit, anchor_day, next_due) VALUES (?, ?, ?, ?, ?, ?, ?)',
      bill.name, bill.amount, bill.categoryId, bill.every, bill.unit, bill.anchorDay, bill.nextDue,
    );
    return result.lastInsertRowId;
  });
}

export function updateBill(bill: Bill): Promise<void> {
  return write(async (db) => {
    await db.runAsync(
      'UPDATE bills SET name = ?, amount = ?, category_id = ?, every = ?, unit = ?, anchor_day = ?, next_due = ? WHERE id = ?',
      bill.name, bill.amount, bill.categoryId, bill.every, bill.unit, bill.anchorDay, bill.nextDue, bill.id,
    );
  });
}

export function updateCategory(id: number, name: string, icon: string, color: string): Promise<void> {
  return write(async (db) => {
    await db.runAsync('UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?', name, icon, color, id);
  });
}

export function updateGoal(id: number, name: string, target: number, icon: string): Promise<void> {
  return write(async (db) => {
    await db.runAsync('UPDATE goals SET name = ?, target = ?, icon = ? WHERE id = ?', name, target, icon, id);
  });
}

export function deleteBill(id: number): Promise<void> {
  return write(async (db) => {
    await db.runAsync('DELETE FROM bills WHERE id = ?', id);
  });
}

/** Records the payment and moves the due date together, so a crash cannot leave one without the other. */
export function payBill(billId: number, nextDue: string, tx: NewTx): Promise<number> {
  return write(async (db) => {
    let txId = 0;
    await db.withTransactionAsync(async () => {
      const result = await db.runAsync(INSERT_TX, tx.amount, tx.categoryId, tx.note, tx.day, tx.createdAt, billId, tx.prevDue, tx.paidWith);
      txId = result.lastInsertRowId;
      await db.runAsync('UPDATE bills SET next_due = ? WHERE id = ?', nextDue, billId);
      await db.runAsync(CLEAR_NO_SPEND, tx.day);
    });
    return txId;
  });
}

export function insertGoal(name: string, target: number, icon: string): Promise<number> {
  return write(async (db) => {
    const result = await db.runAsync('INSERT INTO goals (name, target, icon) VALUES (?, ?, ?)', name, target, icon);
    return result.lastInsertRowId;
  });
}

export function deleteGoal(id: number): Promise<void> {
  return write(async (db) => {
    await db.runAsync('DELETE FROM goals WHERE id = ?', id);
  });
}

export function insertGoalEntry(goalId: number, amount: number, day: string): Promise<number> {
  return write(async (db) => {
    const result = await db.runAsync('INSERT INTO goal_entries (goal_id, amount, day) VALUES (?, ?, ?)', goalId, amount, day);
    return result.lastInsertRowId;
  });
}

/** Ids of bank messages already added or dismissed. They belong to this phone, so backups leave them out. */
export async function loadSmsSeen(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM sms_seen');
  return rows.map((row) => row.id);
}

export function insertSmsSeen(id: string): Promise<void> {
  return write(async (db) => {
    await db.runAsync('INSERT OR IGNORE INTO sms_seen (id) VALUES (?)', id);
  });
}

export function insertNoSpendDay(day: string): Promise<void> {
  return write(async (db) => {
    await db.runAsync('INSERT OR IGNORE INTO no_spend_days (day) VALUES (?)', day);
  });
}

/** Several settings saved together land together or not at all. */
export function putSettings(entries: Readonly<Record<string, string>>): Promise<void> {
  return write((db) =>
    db.withTransactionAsync(async () => {
      for (const [key, value] of Object.entries(entries)) {
        await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
      }
    }),
  );
}

/** A brand-new diary: the starter categories and nothing else, keeping only the given settings. */
export function eraseAll(keepSettings: Readonly<Record<string, string>>): Promise<void> {
  return replaceAll({
    categories: DEFAULT_CATEGORIES.map(([name, icon, color], index) => ({ id: index + 1, name, icon, color, archived: false, budget: 0 })),
    txs: [],
    bills: [],
    goals: [],
    goalEntries: [],
    ious: [],
    noSpendDays: [],
    settings: { ...keepSettings },
  });
}

/**
 * Replaces everything with the contents of a validated backup. All or nothing: if any row
 * fails, the transaction rolls back and the existing data is untouched.
 */
export function replaceAll(data: Snapshot): Promise<void> {
  return write((db) =>
    db.withTransactionAsync(async () => {
      // Children before parents, so foreign keys hold at every step.
      await db.execAsync(
        'DELETE FROM ious; DELETE FROM goal_entries; DELETE FROM goals; DELETE FROM transactions; DELETE FROM bills; DELETE FROM categories; DELETE FROM no_spend_days; DELETE FROM settings;',
      );
      for (const c of data.categories) {
        await db.runAsync('INSERT INTO categories (id, name, icon, color, archived, budget) VALUES (?, ?, ?, ?, ?, ?)', c.id, c.name, c.icon, c.color, c.archived ? 1 : 0, c.budget);
      }
      for (const b of data.bills) {
        await db.runAsync(
          'INSERT INTO bills (id, name, amount, category_id, every, unit, anchor_day, next_due) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          b.id, b.name, b.amount, b.categoryId, b.every, b.unit, b.anchorDay, b.nextDue,
        );
      }
      for (const t of data.txs) {
        await db.runAsync(
          'INSERT INTO transactions (id, amount, category_id, note, day, created_at, bill_id, prev_due, paid_with) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          t.id, t.amount, t.categoryId, t.note, t.day, t.createdAt, t.billId, t.prevDue, t.paidWith,
        );
      }
      for (const g of data.goals) {
        await db.runAsync('INSERT INTO goals (id, name, target, icon) VALUES (?, ?, ?, ?)', g.id, g.name, g.target, g.icon);
      }
      for (const e of data.goalEntries) {
        await db.runAsync('INSERT INTO goal_entries (id, goal_id, amount, day) VALUES (?, ?, ?, ?)', e.id, e.goalId, e.amount, e.day);
      }
      for (const i of data.ious) {
        await db.runAsync(
          'INSERT INTO ious (id, name, amount, note, day, settled, owes_me) VALUES (?, ?, ?, ?, ?, ?, ?)',
          i.id, i.name, i.amount, i.note, i.day, i.settled ? 1 : 0, i.owesMe ? 1 : 0,
        );
      }
      for (const day of data.noSpendDays) {
        await db.runAsync('INSERT INTO no_spend_days (day) VALUES (?)', day);
      }
      for (const [key, value] of Object.entries(data.settings)) {
        await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', key, value);
      }
    }),
  );
}
