import { buyCheck, workTime } from './afford';
import { findExpenses, listBills, listGoals, monthSummary } from './agent';
import { parseBackup, toBackup, toCsv, type BackupData } from './backup';
import { billStatus, dueCountBy, dueToRestore, nextDueAfterPay, reservedBy, statusLabel } from './bills';
import { addDays, addMonthsClamped, calendarWeeks, cycleOf, cycleRange, diffDays, inPeriod, isDayKey, isStartDay, monthEnd, ordinal, periodLabel, recapName, relativeDay, shiftMonth } from './dates';
import { categoryLimits } from './budgets';
import { buildGuessRound, buildRound, roundNice } from './game';
import {
  keptOfIncome,
  categoryBreakdown,
  checkedInDays,
  dailySeries,
  dayUsed,
  monthSpend,
  monthToDateCompare,
  safeToSpend,
  streak,
} from './insights';
import { parseAddLink } from './link';
import { mascotSay, moodForScore, pennPose, type MascotFacts } from './mascot';
import {
  compactINR,
  formatINR,
  formatRupees,
  isValidAmount,
  keypadDisplay,
  keypadPress,
  keypadToPaise,
  paiseToKeypad,
  type KeypadKey,
} from './money';
import { NOTES, noteForDay } from './notes';
import { monthRecap } from './recap';
import { paidWithBreakdown, payLabel } from './pay';
import { planReminders } from './reminders';
import { findRepeats, repeatKey } from './repeats';
import { mergePayments, parseBankSms, parseReceiptText } from './sms';
import { readSheet } from './sheet';
import { isNewer, readRelease } from './update';
import { parseUpiCode, parseUpiResult, upiPayLink } from './upi';
import { parseCsv, parsePdfStatement, parseStatement, parseStatementAmount, parseStatementDate, parseStatementTable, unloggedRows } from './statement';
import { listNames, parseFriends, parseRupees, splitShares } from './split';
import { featureTour, nextTip, type TipFacts } from './tips';
import type { Tx } from './types';

let nextId = 1;
const tx = (day: string, rupees: number, categoryId = 1): Tx => ({
  id: nextId++,
  amount: rupees * 100,
  categoryId,
  note: '',
  day,
  createdAt: 0,
  billId: null,
  prevDue: null,
  paidWith: '',
});

const type = (keys: string) =>
  keys.split('').reduce((text, key) => keypadPress(text, (key === '<' ? 'del' : key) as KeypadKey), '');

describe('dates', () => {
  test('addDays crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  test('diffDays counts forward as positive', () => {
    expect(diffDays('2026-12-25', '2027-01-01')).toBe(7);
    expect(diffDays('2027-01-01', '2026-12-25')).toBe(-7);
  });

  test('shiftMonth wraps years in both directions', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -15)).toBe('2024-12');
  });

  test('addMonthsClamped lands on the last day of short months and recovers the anchor', () => {
    expect(addMonthsClamped('2027-01-31', 1, 31)).toBe('2027-02-28');
    expect(addMonthsClamped('2027-02-28', 1, 31)).toBe('2027-03-31');
  });

  test('rejects malformed and impossible day keys', () => {
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-2-3')).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(() => addDays('nope', 1)).toThrow('Invalid day key');
  });

  test('relativeDay names today and yesterday, otherwise weekday and date', () => {
    expect(relativeDay('2026-12-31', '2026-12-31')).toBe('Today');
    expect(relativeDay('2026-12-30', '2026-12-31')).toBe('Yesterday');
    expect(relativeDay('2026-12-25', '2026-12-31')).toBe('Fri, 25 Dec');
  });

  test('monthEnd knows leap years', () => {
    expect(monthEnd('2028-02')).toBe('2028-02-29');
  });
});

describe('money', () => {
  test('formats with Indian digit grouping', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(99_900)).toBe('₹999');
    expect(formatINR(1_234_567_00)).toBe('₹12,34,567');
    expect(formatINR(1_00_000_00)).toBe('₹1,00,000');
  });

  test('shows paise only when present, and keeps the sign outside the symbol', () => {
    expect(formatINR(1250)).toBe('₹12.50');
    expect(formatINR(1205)).toBe('₹12.05');
    expect(formatINR(-45_000)).toBe('-₹450');
    expect(formatINR(45_000, { sign: true })).toBe('+₹450');
  });

  test('keypad builds amounts and never holds more than two decimals', () => {
    expect(type('120')).toBe('120');
    expect(type('12.345')).toBe('12.34');
    expect(type('.5')).toBe('0.5');
    expect(type('1..2')).toBe('1.2');
  });

  test('keypad drops leading zeros, deletes, and caps at seven digits', () => {
    expect(type('007')).toBe('7');
    expect(type('12<')).toBe('1');
    expect(type('<')).toBe('');
    expect(type('123456789')).toBe('1234567');
  });

  test('keypad text converts to paise and back', () => {
    expect(keypadToPaise('')).toBe(0);
    expect(keypadToPaise('12.5')).toBe(1250);
    expect(keypadToPaise('12.')).toBe(1200);
    expect(keypadToPaise('0.07')).toBe(7);
    expect(paiseToKeypad(1250)).toBe('12.50');
    expect(paiseToKeypad(45_000)).toBe('450');
    expect(keypadToPaise(paiseToKeypad(1_999_99))).toBe(1_999_99);
  });

  test('keypad display groups digits while keeping what was typed', () => {
    expect(keypadDisplay('')).toBe('0');
    expect(keypadDisplay('125000.')).toBe('1,25,000.');
  });

  test('amount validation rejects zero, negatives, fractions and absurd values', () => {
    expect(isValidAmount(1)).toBe(true);
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(-5)).toBe(false);
    expect(isValidAmount(1.5)).toBe(false);
    expect(isValidAmount(1e12)).toBe(false);
  });
});

describe('bills', () => {
  test('monthly bill moves to the same date next month', () => {
    const bill = { every: 1, unit: 'month' as const, anchorDay: 5, nextDue: '2026-12-05' };
    expect(nextDueAfterPay(bill, '2026-12-03')).toBe('2027-01-05');
  });

  test('monthly bill paid very late skips the cycles already missed', () => {
    const bill = { every: 1, unit: 'month' as const, anchorDay: 5, nextDue: '2026-09-05' };
    expect(nextDueAfterPay(bill, '2026-12-10')).toBe('2027-01-05');
  });

  test('bill paid on a later due date does not come due again the same day', () => {
    const bill = { every: 1, unit: 'month' as const, anchorDay: 5, nextDue: '2026-11-05' };
    expect(nextDueAfterPay(bill, '2026-12-05')).toBe('2027-01-05');
  });

  test('bill anchored on the 31st survives February', () => {
    const jan = { every: 1, unit: 'month' as const, anchorDay: 31, nextDue: '2027-01-31' };
    const feb = nextDueAfterPay(jan, '2027-01-31');
    expect(feb).toBe('2027-02-28');
    expect(nextDueAfterPay({ ...jan, nextDue: feb }, feb)).toBe('2027-03-31');
  });

  test('prepaid recharge restarts from the day it is paid', () => {
    const bill = { every: 28, unit: 'day' as const, anchorDay: 1, nextDue: '2026-12-01' };
    expect(nextDueAfterPay(bill, '2026-12-04')).toBe('2027-01-01');
  });

  test('status and label', () => {
    expect(billStatus('2026-12-29', '2026-12-31')).toEqual({ kind: 'overdue', days: 2 });
    expect(billStatus('2026-12-31', '2026-12-31').kind).toBe('today');
    expect(billStatus('2027-01-02', '2026-12-31').kind).toBe('soon');
    expect(billStatus('2027-01-20', '2026-12-31').kind).toBe('later');
    expect(statusLabel({ kind: 'overdue', days: 1 })).toBe('1 day late');
    expect(statusLabel({ kind: 'soon', days: 1 })).toBe('Due tomorrow');
  });
});

describe('safe to spend', () => {
  const budget = 30_000_00;
  const monthly = { every: 1, unit: 'month' as const };

  test('splits the untouched budget over the days left, today included', () => {
    const result = safeToSpend(budget, [], [], '2026-11-01');
    expect(result.daysLeft).toBe(30);
    expect(result.allowance).toBe(1_000_00);
    expect(result.leftToday).toBe(1_000_00);
  });

  test('today’s spending reduces today, not the allowance it is measured against', () => {
    const result = safeToSpend(budget, [tx('2026-11-01', 400)], [], '2026-11-01');
    expect(result.allowance).toBe(1_000_00);
    expect(result.leftToday).toBe(600_00);
  });

  test('earlier overspending shrinks every remaining day', () => {
    const result = safeToSpend(budget, [tx('2026-11-01', 15_500)], [], '2026-11-02');
    expect(result.allowance).toBe(500_00);
  });

  test('holds back unpaid bills due this month, including overdue ones, but not next month’s', () => {
    const bills = [
      { amount: 2_000_00, nextDue: '2026-11-20', ...monthly },
      { amount: 900_00, nextDue: '2026-10-28', ...monthly },
      { amount: 5_000_00, nextDue: '2026-12-02', ...monthly },
    ];
    const result = safeToSpend(budget, [], bills, '2026-11-01');
    expect(result.reserved).toBe(2_900_00);
    expect(result.monthLeft).toBe(27_100_00);
  });

  test('goes negative when today is overspent', () => {
    const result = safeToSpend(budget, [tx('2026-11-30', 2_500)], [], '2026-11-30');
    expect(result.daysLeft).toBe(1);
    expect(result.leftToday).toBe(27_500_00);
    expect(safeToSpend(1_000_00, [tx('2026-11-30', 2_500)], [], '2026-11-30').leftToday).toBe(-1_500_00);
  });

  test('ignores other months', () => {
    const result = safeToSpend(budget, [tx('2026-10-31', 9_000)], [], '2026-11-01');
    expect(result.spentMonth).toBe(0);
  });
});

describe('insights', () => {
  const txs = [
    tx('2026-12-01', 300, 1),
    tx('2026-12-01', 200, 2),
    tx('2026-12-15', 500, 1),
    tx('2026-11-10', 1_000, 3),
    tx('2026-11-20', 400, 3),
  ];

  test('category breakdown is sorted by total with shares that add to one', () => {
    const rows = categoryBreakdown(txs, '2026-12');
    expect(rows.map((r) => r.categoryId)).toEqual([1, 2]);
    expect(rows[0]?.total).toBe(800_00);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
  });

  test('category breakdown of an empty month is empty', () => {
    expect(categoryBreakdown(txs, '2026-01')).toEqual([]);
  });

  test('daily series has one slot per day', () => {
    const series = dailySeries(txs, '2026-12');
    expect(series).toHaveLength(31);
    expect(series[0]).toBe(500_00);
    expect(series[14]).toBe(500_00);
    expect(series[30]).toBe(0);
  });

  test('month to date compares the same number of days', () => {
    expect(monthToDateCompare(txs, '2026-12-15')).toEqual({
      current: 1_000_00,
      previous: 1_000_00,
      throughDay: 15,
    });
  });

  test('streak counts back from today, and survives a day not yet logged', () => {
    const days = new Set(['2026-12-28', '2026-12-29', '2026-12-30']);
    expect(streak(days, '2026-12-30')).toBe(3);
    expect(streak(days, '2026-12-31')).toBe(3);
    expect(streak(days, '2027-01-01')).toBe(0);
    expect(streak(new Set(), '2026-12-31')).toBe(0);
  });

  test('no-spend days count as check-ins', () => {
    const days = checkedInDays([tx('2026-12-30', 50)], ['2026-12-31']);
    expect(streak(days, '2026-12-31')).toBe(2);
  });
});

describe('game', () => {
  const contenders = [
    { id: 1, label: 'Food', total: 500 },
    { id: 2, label: 'Travel', total: 300 },
    { id: 3, label: 'Fun', total: 300 },
    { id: 4, label: 'Rent', total: 0 },
  ];

  test('every question has a correct answer and no ties', () => {
    const round = buildRound(contenders, 20261231);
    expect(round.length).toBe(2);
    for (const q of round) {
      expect(q.a.total).not.toBe(q.b.total);
      expect(q[q.answer].total).toBeGreaterThan(q[q.answer === 'a' ? 'b' : 'a'].total);
    }
  });

  test('same seed gives the same round', () => {
    expect(buildRound(contenders, 7)).toEqual(buildRound(contenders, 7));
  });

  test('returns nothing when fewer than three categories have spending', () => {
    expect(buildRound(contenders.slice(1), 7)).toEqual([]);
  });

  test('caps a round at five questions', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: i, label: `c${i}`, total: (i + 1) * 10 }));
    expect(buildRound(many, 1)).toHaveLength(5);
  });
});

describe('notes', () => {
  test('gives a note for any day, before or after the epoch', () => {
    expect(NOTES).toContain(noteForDay('2025-06-01'));
    expect(NOTES).toContain(noteForDay('2031-06-01'));
  });

  test('changes from one day to the next', () => {
    expect(noteForDay('2026-12-31')).not.toBe(noteForDay('2027-01-01'));
  });

  test('no note uses an em dash', () => {
    expect(NOTES.some((note) => note.includes('\u2014'))).toBe(false);
  });
});

describe('headline rupees', () => {
  test('drops paise by rounding down, including below zero', () => {
    expect(formatRupees(24_735_50)).toBe('₹24,735');
    expect(formatRupees(-150_50)).toBe('-₹151');
  });
});

describe('safe to spend with bills paid today', () => {
  test('paying a held-back bill leaves today’s figure unchanged', () => {
    const budget = 30_000_00;
    const rent = { amount: 15_000_00, nextDue: '2026-11-05', every: 1, unit: 'month' as const };
    const before = safeToSpend(budget, [], [rent], '2026-11-01');
    const payment: Tx = { ...tx('2026-11-01', 15_000), billId: 7 };
    const after = safeToSpend(budget, [payment], [], '2026-11-01');
    expect(before.leftToday).toBe(500_00);
    expect(after.leftToday).toBe(500_00);
    expect(after.spentToday).toBe(15_000_00);
  });
});

describe('mascot', () => {
  const base: MascotFacts = {
    hasHistory: true,
    hasBudget: true,
    leftToday: 500_50,
    loggedToday: 2,
    noSpendMarked: false,
    streak: 1,
    overdueBills: 0,
  };

  test('introduces itself before anything is logged', () => {
    expect(mascotSay({ ...base, hasHistory: false, loggedToday: 0 })).toMatchObject({ mood: 'calm' });
  });

  test('an overdue bill outranks everything else', () => {
    const say = mascotSay({ ...base, overdueBills: 2, leftToday: -100, streak: 9 });
    expect(say.mood).toBe('worried');
    expect(say.line).toContain('2 bills are');
  });

  test('overspending is stated in whole rupees, never understated', () => {
    const say = mascotSay({ ...base, leftToday: -1_499_50 });
    expect(say.mood).toBe('worried');
    expect(say.line).toContain('₹1,500');
  });

  test('a streak is only mentioned once it is three days long', () => {
    expect(mascotSay({ ...base, streak: 2 }).line).toContain('₹500 still safe');
    expect(mascotSay({ ...base, streak: 3 })).toMatchObject({ mood: 'proud' });
  });

  test('sleepy when nothing is logged today, proud on a marked no-spend day', () => {
    expect(mascotSay({ ...base, loggedToday: 0 }).mood).toBe('sleepy');
    expect(mascotSay({ ...base, loggedToday: 0, noSpendMarked: true }).mood).toBe('proud');
  });

  test('without a budget it points to setting one and quotes no figure', () => {
    expect(mascotSay({ ...base, hasBudget: false }).line).not.toContain('₹');
  });

  test('game mood follows the score', () => {
    expect(moodForScore(5, 5)).toBe('proud');
    expect(moodForScore(3, 5)).toBe('happy');
    expect(moodForScore(1, 5)).toBe('worried');
  });
});

describe('bills held back', () => {
  test('a 28-day plan that falls twice before month end is counted twice', () => {
    const plan = { amount: 299_00, every: 28, unit: 'day' as const, nextDue: '2026-12-02' };
    expect(dueCountBy(plan, '2026-12-01', '2026-12-31')).toBe(2);
    expect(reservedBy([plan], '2026-12-01', '2026-12-31')).toBe(598_00);
  });

  test('a long-overdue day plan is counted from today, since paying restarts it', () => {
    const plan = { every: 28, unit: 'day' as const, nextDue: '2026-10-01' };
    expect(dueCountBy(plan, '2026-12-20', '2026-12-31')).toBe(1);
  });

  test('a monthly bill counts once however late, and not at all when due next month', () => {
    expect(dueCountBy({ every: 1, unit: 'month', nextDue: '2026-09-05' }, '2026-12-20', '2026-12-31')).toBe(1);
    expect(dueCountBy({ every: 1, unit: 'month', nextDue: '2027-01-05' }, '2026-12-20', '2026-12-31')).toBe(0);
  });
});

describe('undoing a bill payment', () => {
  const bills = [{ id: 7 }];
  const pay = (id: number, createdAt: number, prevDue: string | null): Tx => ({ ...tx('2026-12-10', 799), id, createdAt, billId: 7, prevDue });

  test('deleting the latest payment restores the due date it replaced', () => {
    const first = pay(1, 100, '2026-11-05');
    const second = pay(2, 200, '2026-12-05');
    expect(dueToRestore(second, [first, second], bills)).toBe('2026-12-05');
  });

  test('deleting an older payment leaves the bill alone', () => {
    const first = pay(1, 100, '2026-11-05');
    const second = pay(2, 200, '2026-12-05');
    expect(dueToRestore(first, [first, second], bills)).toBeNull();
  });

  test('nothing is restored for ordinary expenses, deleted bills, or payments from before this feature', () => {
    expect(dueToRestore(tx('2026-12-10', 50), [], bills)).toBeNull();
    expect(dueToRestore(pay(1, 100, '2026-11-05'), [], [])).toBeNull();
    expect(dueToRestore(pay(1, 100, null), [], bills)).toBeNull();
  });
});

describe('backup', () => {
  const data: BackupData = {
    categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 2_000_00 }],
    bills: [{ id: 3, name: 'Wifi', amount: 799_00, categoryId: 1, every: 1, unit: 'month', anchorDay: 5, nextDue: '2027-01-05' }],
    txs: [{ id: 9, amount: 450_50, categoryId: 1, note: 'Lunch, "special"', day: '2026-12-30', createdAt: 5, billId: 3, prevDue: '2026-12-05', paidWith: 'upi' }],
    goals: [{ id: 2, name: 'Trip', target: 50_000_00, icon: 'plane' }],
    goalEntries: [{ id: 4, goalId: 2, amount: -500_00, day: '2026-12-01' }],
    ious: [{ id: 6, name: 'Asha', amount: 150_00, note: 'Dinner', day: '2026-12-20', settled: false, owesMe: true }],
    noSpendDays: ['2026-12-29'],
    settings: { budget: '3000000', theme: 'dark' },
  };
  const file = (change: (d: Record<string, unknown>) => void = () => undefined, envelope: Record<string, unknown> = {}) => {
    const copy = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
    change(copy);
    return JSON.stringify({ app: 'pennary', version: 1, exportedAt: 'x', data: copy, ...envelope });
  };
  const rowOf = (d: Record<string, unknown>, key: string) => (d[key] as Record<string, unknown>[])[0]!;

  test('a backup restores to exactly what was saved', () => {
    expect(parseBackup(toBackup(data, '2026-12-31T00:00:00.000Z'))).toEqual(data);
  });

  test('rejects files that are not ours or from a newer version', () => {
    expect(() => parseBackup('not json')).toThrow('not a Pennary backup');
    expect(() => parseBackup('{"app":"other","data":{}}')).toThrow('not a Pennary backup');
    expect(() => parseBackup(file(undefined, { version: 2 }))).toThrow('newer version');
  });

  test('rejects damaged amounts, dates and colours', () => {
    expect(() => parseBackup(file((d) => { rowOf(d, 'txs').amount = -5; }))).toThrow('an expense is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'txs').amount = 1.5; }))).toThrow('an expense is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'txs').day = '2026-02-30'; }))).toThrow('an expense is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'categories').color = 'red'; }))).toThrow('a category is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'bills').unit = 'week'; }))).toThrow('a bill is damaged');
  });

  test('rejects references to rows that do not exist, and repeated ids', () => {
    expect(() => parseBackup(file((d) => { rowOf(d, 'txs').categoryId = 99; }))).toThrow('an expense is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'txs').billId = 99; }))).toThrow('an expense is damaged');
    expect(() => parseBackup(file((d) => { rowOf(d, 'goalEntries').goalId = 99; }))).toThrow('a savings entry is damaged');
    expect(() => parseBackup(file((d) => { (d.goals as unknown[]).push(rowOf(d, 'goals')); }))).toThrow('repeats an id');
  });

  test('rejects missing tables and a backup with no categories', () => {
    expect(() => parseBackup(file((d) => { delete d.bills; }))).toThrow('"bills" is missing');
    expect(() => parseBackup(file((d) => { d.categories = []; d.txs = []; d.bills = []; }))).toThrow('no categories');
  });

  test('drops unknown settings and accepts payments saved before prevDue existed', () => {
    const restored = parseBackup(file((d) => {
      (d.settings as Record<string, unknown>).evil = 'x';
      delete rowOf(d, 'txs').prevDue;
    }));
    expect(restored.settings).toEqual(data.settings);
    expect(restored.txs[0]?.prevDue).toBeNull();
  });

  test('csv quotes commas and quotes, and defuses spreadsheet formulas', () => {
    const csv = toCsv(
      [data.txs[0]!, { ...tx('2026-12-28', 20), note: '=HYPERLINK("http://x")' }],
      data.categories,
    );
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('Date,Amount (INR),Category,Note,Bill payment,Paid with');
    expect(lines[1]).toBe('2026-12-30,450.50,Food,"Lunch, ""special""",Yes,UPI');
    expect(lines[2]).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(lines[2]?.endsWith(',No,')).toBe(true);
  });
});

describe('bill reminders', () => {
  const wifi = { id: 1, name: 'Wifi', amount: 799_00, nextDue: '2026-12-10' };

  test('plans one reminder the day before and one on the due day', () => {
    const plan = planReminders([wifi], '2026-12-01', 12);
    expect(plan.map((r) => [r.key, r.day])).toEqual([['1:before', '2026-12-09'], ['1:due', '2026-12-10']]);
    expect(plan[0]?.title).toBe('Wifi is due tomorrow');
    expect(plan[1]?.body).toContain('₹799');
  });

  test('a reminder for today is kept before nine and dropped from nine onward', () => {
    expect(planReminders([wifi], '2026-12-09', 8).map((r) => r.key)).toEqual(['1:before', '1:due']);
    expect(planReminders([wifi], '2026-12-09', 9).map((r) => r.key)).toEqual(['1:due']);
    expect(planReminders([wifi], '2026-12-10', 9)).toEqual([]);
  });

  test('overdue bills get no reminder, and several bills come out in date order', () => {
    const late = { id: 2, name: 'Gym', amount: 1_200_00, nextDue: '2026-11-20' };
    const soon = { id: 3, name: 'Rent', amount: 15_000_00, nextDue: '2026-12-05' };
    expect(planReminders([wifi, late, soon], '2026-12-01', 12).map((r) => r.key)).toEqual(['3:before', '3:due', '1:before', '1:due']);
  });
});

describe('category limits', () => {
  const cats = [
    { id: 1, name: 'Food', budget: 2_000_00, archived: false },
    { id: 2, name: 'Fun', budget: 1_000_00, archived: false },
    { id: 3, name: 'Rent', budget: 0, archived: false },
    { id: 4, name: 'Old', budget: 500_00, archived: true },
  ];

  test('reports spent, left and state for the month, tightest first', () => {
    const txs = [tx('2026-12-02', 1_200, 2), tx('2026-12-03', 1_600, 1), tx('2026-11-30', 900, 1), tx('2026-12-04', 400, 4)];
    const limits = categoryLimits(cats, txs, '2026-12');
    expect(limits.map((l) => [l.name, l.state, l.left])).toEqual([
      ['Fun', 'over', -200_00],
      ['Food', 'near', 400_00],
    ]);
  });

  test('exactly on the limit is near, not over; just under four fifths is ok', () => {
    expect(categoryLimits(cats, [tx('2026-12-02', 1_000, 2)], '2026-12')[0]?.state).toBe('near');
    expect(categoryLimits(cats, [tx('2026-12-02', 799, 2)], '2026-12').find((l) => l.name === 'Fun')?.state).toBe('ok');
  });

  test('categories without a limit and hidden ones are left out', () => {
    expect(categoryLimits(cats, [], '2026-12').map((l) => l.name)).toEqual(['Food', 'Fun']);
  });

  test('Penn warns about a passed limit before a low one, and both rank below overdue bills', () => {
    const facts: MascotFacts = { hasHistory: true, hasBudget: true, leftToday: 100_00, loggedToday: 1, noSpendMarked: false, streak: 5, overdueBills: 0 };
    const over = { name: 'Fun', by: 200_50 };
    const near = { name: 'Food', left: 400_00 };
    expect(mascotSay({ ...facts, categoryOver: over, categoryNear: near }).line).toBe('Fun is ₹201 past its limit for this month.');
    expect(mascotSay({ ...facts, categoryNear: near })).toEqual({ mood: 'calm', line: 'Food has ₹400 left for this month. Go easy.' });
    expect(mascotSay({ ...facts, overdueBills: 1, categoryOver: over }).line).toContain('past the due date');
  });

  test('a backup made before limits existed restores with no limits', () => {
    const old = JSON.stringify({ app: 'pennary', version: 1, data: {
      categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false }],
      txs: [], bills: [], goals: [], goalEntries: [], noSpendDays: [], settings: {},
    } });
    expect(parseBackup(old).categories[0]?.budget).toBe(0);
  });
});

describe('regular payments', () => {
  const sub = (day: string, note = 'Netflix', rupees = 199): Tx => ({ ...tx(day, rupees, 8), note });
  const none = new Set<string>();

  test('suggests a note and amount seen in two recent months, due a month after the last one', () => {
    const found = findRepeats([sub('2026-11-12'), sub('2026-12-12')], [], none, '2026-12-20');
    expect(found).toEqual([{ key: 'netflix|19900', name: 'Netflix', amount: 199_00, categoryId: 8, months: 2, nextDue: '2027-01-12', known: false }]);
  });

  test('ignores one-offs, changed amounts, blank notes and patterns that stopped', () => {
    expect(findRepeats([sub('2026-12-12')], [], none, '2026-12-20')).toEqual([]);
    expect(findRepeats([sub('2026-11-12'), sub('2026-12-12', 'Netflix', 249)], [], none, '2026-12-20')).toEqual([]);
    expect(findRepeats([sub('2026-11-12', ''), sub('2026-12-12', '')], [], none, '2026-12-20')).toEqual([]);
    expect(findRepeats([sub('2026-09-12'), sub('2026-10-12')], [], none, '2026-12-20')).toEqual([]);
  });

  test('leaves out bills already tracked, payments of bills, and dismissed patterns', () => {
    const txs = [sub('2026-11-12'), sub('2026-12-12')];
    expect(findRepeats(txs, [{ name: 'netflix' }], none, '2026-12-20')).toEqual([]);
    expect(findRepeats(txs.map((t) => ({ ...t, billId: 3 })), [], none, '2026-12-20')).toEqual([]);
    expect(findRepeats(txs, [], new Set([repeatKey('Netflix', 199_00)]), '2026-12-20')).toEqual([]);
  });

  test('suggests a recharge or utility from one payment, whatever the amount, until dismissed', () => {
    const txs = [sub('2026-11-03', 'BESCOM electricity', 1_420), sub('2026-12-04', 'BESCOM electricity', 1_610), sub('2026-12-10', 'Airtel recharge', 299)];
    const found = findRepeats(txs, [], none, '2026-12-20');
    expect(found.map((r) => [r.name, r.amount, r.months, r.nextDue, r.known])).toEqual([
      ['BESCOM electricity', 1_610_00, 2, '2027-01-04', true],
      ['Airtel recharge', 299_00, 1, '2027-01-10', true],
    ]);
    const dismissed = new Set([repeatKey('BESCOM electricity', 0)]);
    expect(findRepeats(txs, [{ name: 'airtel recharge' }], dismissed, '2026-12-20')).toEqual([]);
    expect(findRepeats([sub('2026-12-10', 'Violin strings', 299)], [], none, '2026-12-20')).toEqual([]);
  });

  test('the suggested due date is never in the past', () => {
    const found = findRepeats([sub('2026-10-05'), sub('2026-11-05')], [], none, '2026-12-20');
    expect(found[0]?.nextDue).toBe('2027-01-05');
  });
});

describe('month recap', () => {
  const cats = [{ id: 1, name: 'Food' }, { id: 2, name: 'Fun' }];

  test('gathers the month’s facts', () => {
    const txs = [tx('2026-11-03', 300, 1), tx('2026-11-03', 500, 2), tx('2026-11-20', 100, 1), tx('2026-10-09', 1_000, 1)];
    const recap = monthRecap(txs, cats, [{ id: 1, goalId: 1, amount: 2_000_00, day: '2026-11-15' }], ['2026-11-04', '2026-12-01'], '2026-11');
    expect(recap).toMatchObject({
      total: 900_00, previous: 1_000_00, count: 3, daysLogged: 2, noSpendDays: 1, saved: 2_000_00,
      top: { name: 'Fun', total: 500_00 }, peak: { day: '2026-11-03', total: 800_00 },
    });
  });

  test('an empty month has no recap', () => {
    expect(monthRecap([], cats, [], [], '2026-11')).toBeNull();
  });
});

describe('guessing game', () => {
  test('rounds to a guessable figure for its size', () => {
    expect(roundNice(47_30)).toBe(45_00);
    expect(roundNice(1_240_50)).toBe(1_250_00);
    expect(roundNice(23_480_00)).toBe(23_500_00);
    expect(roundNice(1_00)).toBe(5_00);
  });

  test('each question offers three different amounts and the answer is the real one, rounded', () => {
    const round = buildGuessRound([{ id: 1, label: 'Food', total: 1_240_50 }, { id: 2, label: 'Fun', total: 399_00 }, { id: 3, label: 'Rent', total: 0 }], 42);
    expect(round).toHaveLength(2);
    for (const q of round) {
      expect(new Set(q.options).size).toBe(3);
      expect(q.options[q.answer]).toBe(roundNice(q.exact));
    }
  });

  test('skips amounts too small to make three distinct options', () => {
    expect(buildGuessRound([{ id: 1, label: 'Tiny', total: 2_00 }], 1)).toEqual([]);
  });
});

describe('splitting a bill', () => {
  test('parts always add up to the total, with odd paise staying with the payer', () => {
    expect(splitShares(450_00, 2)).toEqual({ each: 150_00, mine: 150_00 });
    expect(splitShares(100_00, 2)).toEqual({ each: 33_33, mine: 33_34 });
    const { each, mine } = splitShares(999_99, 6);
    expect(each * 6 + mine).toBe(999_99);
  });

  test('refuses nonsense', () => {
    expect(() => splitShares(450_00, 0)).toThrow('at least one friend');
    expect(() => splitShares(2, 5)).toThrow('too small');
  });

  test('friend names are trimmed, de-duplicated and capped', () => {
    expect(parseFriends(' Asha, ravi ,, asha ,Meera ')).toEqual(['Asha', 'ravi', 'Meera']);
    expect(parseFriends('a,b,c,d,e,f,g,h,i,j')).toHaveLength(8);
    expect(parseFriends('  ,  ')).toEqual([]);
  });

  test('names read naturally in a sentence', () => {
    expect(listNames(['Asha'])).toBe('Asha');
    expect(listNames(['Asha', 'Ravi'])).toBe('Asha and Ravi');
    expect(listNames(['Asha', 'Ravi', 'Meera'])).toBe('Asha, Ravi and Meera');
  });

  test('a backup made before splitting existed restores with no splits', () => {
    const old = JSON.stringify({ app: 'pennary', version: 1, data: {
      categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false }],
      txs: [], bills: [], goals: [], goalEntries: [], noSpendDays: [], settings: {},
    } });
    expect(parseBackup(old).ious).toEqual([]);
  });
});

describe('unequal splits and income', () => {
  test('with your own share given, friends divide the rest and the parts still add up', () => {
    expect(splitShares(1_000_00, 2, 400_00)).toEqual({ each: 300_00, mine: 400_00 });
    const odd = splitShares(1_000_00, 3, 0);
    expect(odd.each * 3 + odd.mine).toBe(1_000_00);
    expect(odd.each).toBe(333_33);
  });

  test('your share cannot be the whole bill or more', () => {
    expect(() => splitShares(500_00, 2, 500_00)).toThrow('less than the whole bill');
    expect(() => splitShares(500_00, 2, -1)).toThrow('less than the whole bill');
  });

  test('typed rupee amounts become paise, and anything else is refused', () => {
    expect(parseRupees('150')).toBe(150_00);
    expect(parseRupees(' 150.5 ')).toBe(150_50);
    expect(parseRupees('0.07')).toBe(7);
    expect(parseRupees('1,500')).toBeNull();
    expect(parseRupees('12.345')).toBeNull();
    expect(parseRupees('-5')).toBeNull();
    expect(parseRupees('')).toBeNull();
  });

  test('kept of income is what is left after spending, and can be negative', () => {
    expect(keptOfIncome(50_000_00, 30_000_00)).toEqual({ kept: 20_000_00, rate: 0.4 });
    expect(keptOfIncome(50_000_00, 60_000_00)?.kept).toBe(-10_000_00);
    expect(keptOfIncome(0, 30_000_00)).toBeNull();
  });

  test('a split saved before "who owes whom" existed restores as owed to you', () => {
    const old = JSON.stringify({ app: 'pennary', version: 1, data: {
      categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false }],
      txs: [], bills: [], goals: [], goalEntries: [], noSpendDays: [], settings: {},
      ious: [{ id: 1, name: 'Asha', amount: 100_00, note: '', day: '2026-12-01', settled: false }],
    } });
    expect(parseBackup(old).ious[0]?.owesMe).toBe(true);
  });
});

describe('bank message parsing', () => {
  // These follow commonly seen Indian bank and UPI wordings. They are not copied from a real inbox.
  test('reads UPI debits and who was paid', () => {
    expect(parseBankSms('Rs.450.00 debited from A/c XX1234 on 31-12-26 to VPA swiggy@icici (UPI Ref No 123456789012).')).toEqual({ amount: 450_00, merchant: 'swiggy@icici' });
    expect(parseBankSms('Sent Rs.120 from HDFC Bank A/c 1234 to RAMESH KUMAR on 31/12/26. Ref 4455.')).toEqual({ amount: 120_00, merchant: 'RAMESH KUMAR' });
    expect(parseBankSms('You have paid Rs 1,299.50 to Amazon Pay via UPI.')).toEqual({ amount: 1_299_50, merchant: 'Amazon Pay' });
  });

  test('reads card spends and withdrawals', () => {
    expect(parseBankSms('INR 2,300.00 spent on your SBI Card ending 4321 at DECATHLON on 28/12/26.')).toEqual({ amount: 2_300_00, merchant: 'DECATHLON' });
    expect(parseBankSms('Your a/c XX9876 is debited for Rs 5000 on 30-12-26. Avl Bal Rs 12,000.')).toEqual({ amount: 5_000_00, merchant: '' });
    expect(parseBankSms('Rs 2000 withdrawn from ATM, A/c XX1234. Avl bal Rs 8,000.')).toEqual({ amount: 2_000_00, merchant: '' });
  });

  test('takes the first amount, not the balance that follows', () => {
    expect(parseBankSms('Rs 99 debited from A/c XX1 to JIO RECHARGE. Avl Bal Rs 45,210.55')?.amount).toBe(99_00);
  });

  test('ignores codes, money received, reminders, refunds and failed payments', () => {
    expect(parseBankSms('123456 is your OTP for a payment of Rs 450 to Swiggy. Do not share.')).toBeNull();
    expect(parseBankSms('Rs 25,000 credited to your A/c XX1234 by NEFT from ACME PVT LTD.')).toBeNull();
    expect(parseBankSms('Your credit card payment due of Rs 8,450 is due on 05-01-27.')).toBeNull();
    expect(parseBankSms('Refund of Rs 499 for your order has been credited.')).toBeNull();
    expect(parseBankSms('Your payment of Rs 300 to ZOMATO failed. Amount if debited will be reversed.')).toBeNull();
    expect(parseBankSms('Rs 199 will be debited from your account on 02-01-27 for NETFLIX autopay.')).toBeNull();
  });

  test('ignores ordinary messages and nonsense amounts', () => {
    expect(parseBankSms('Hi, are we still on for dinner? I paid last time.')).toBeNull();
    expect(parseBankSms('')).toBeNull();
    expect(parseBankSms('Rs 0 debited from your account.')).toBeNull();
  });
});

describe('payment notifications and merging', () => {
  test('reads the wordings payment apps use in notifications', () => {
    expect(parseBankSms('Google Pay. You paid ₹450.00 to Swiggy')).toEqual({ amount: 450_00, merchant: 'Swiggy' });
    expect(parseBankSms('PhonePe. Payment of ₹120 to Ramesh Kumar successful')).toEqual({ amount: 120_00, merchant: 'Ramesh Kumar' });
    expect(parseBankSms('Paytm. Payment of ₹50 to Metro failed')).toBeNull();
    // Money coming in is not an expense.
    expect(parseBankSms('Google Pay. Asha paid you ₹300')).toBeNull();
  });

  test('the same payment seen by text and by notification is offered once, keeping the payee', () => {
    const merged = mergePayments([
      { id: 's:1', amount: 450_00, merchant: '', day: '2026-12-31' },
      { id: 'n:9', amount: 450_00, merchant: 'Swiggy', day: '2026-12-31' },
      { id: 's:2', amount: 450_00, merchant: 'Zomato', day: '2026-12-31' },
      { id: 's:3', amount: 450_00, merchant: 'Swiggy', day: '2026-12-30' },
    ]);
    expect(merged.map((p) => [p.id, p.merchant])).toEqual([['s:1', 'Swiggy'], ['s:2', 'Zomato'], ['s:3', 'Swiggy']]);
  });
});

describe('statement import', () => {
  test('csv cells keep commas, quotes and line breaks that are inside quotes', () => {
    expect(parseCsv('a,"b, c","say ""hi""",d\r\n1,"two\nlines",3,4\n')).toEqual([['a', 'b, c', 'say "hi"', 'd'], ['1', 'two\nlines', '3', '4']]);
  });

  test('dates are read day first, in the forms banks use', () => {
    expect(parseStatementDate('31/12/2026')).toBe('2026-12-31');
    expect(parseStatementDate('05-01-27')).toBe('2027-01-05');
    expect(parseStatementDate('31-Dec-2026')).toBe('2026-12-31');
    expect(parseStatementDate('3 January 2027')).toBe('2027-01-03');
    expect(parseStatementDate('2026-12-31 14:05:00')).toBe('2026-12-31');
    expect(parseStatementDate('31/02/2026')).toBeNull();
    expect(parseStatementDate('Opening balance')).toBeNull();
  });

  test('amounts lose their symbols and keep their sign', () => {
    expect(parseStatementAmount('1,234.50')).toBe(1_234_50);
    expect(parseStatementAmount('₹ 99')).toBe(99_00);
    expect(parseStatementAmount('(250.00)')).toBe(-250_00);
    expect(parseStatementAmount('-45.5')).toBe(-45_50);
    expect(parseStatementAmount('300.00 Dr')).toBe(300_00);
    expect(parseStatementAmount('')).toBeNull();
    expect(parseStatementAmount('N/A')).toBeNull();
  });

  test('reads a statement with separate debit and credit columns, skipping preamble and credits', () => {
    const csv = [
      'Account statement for XXXX1234,,,,',
      'Date,Narration,Chq/Ref No,Withdrawal Amt,Deposit Amt,Closing Balance',
      '30/12/26,UPI-SWIGGY-swiggy@icici,123,450.00,,"12,000.00"',
      '30/12/26,SALARY ACME,,,"50,000.00","62,000.00"',
      '31/12/26,"POS DECATHLON, BLR",456,"2,300.00",,"59,700.00"',
      'Closing balance,,,,,',
    ].join('\n');
    expect(parseStatement(csv)).toEqual({
      rows: [
        { day: '2026-12-30', amount: 450_00, description: 'UPI-SWIGGY-swiggy@icici' },
        { day: '2026-12-31', amount: 2_300_00, description: 'POS DECATHLON, BLR' },
      ],
      skipped: 1,
    });
  });

  test('reads a single amount column with a debit or credit marker', () => {
    const csv = 'Txn Date,Description,Amount,Dr/Cr\n31-12-2026,Metro card,120.00,DR\n31-12-2026,Refund,50.00,CR\n';
    expect(parseStatement(csv).rows).toEqual([{ day: '2026-12-31', amount: 120_00, description: 'Metro card' }]);
  });

  test('reads signed amounts, taking the negatives as money out', () => {
    const csv = 'Date,Details,Amount\n2026-12-30,Coffee,-180.00\n2026-12-30,Cashback,25.00\n';
    expect(parseStatement(csv).rows).toEqual([{ day: '2026-12-30', amount: 180_00, description: 'Coffee' }]);
  });

  test('refuses files it cannot interpret instead of guessing', () => {
    expect(() => parseStatement('hello,world\n1,2\n')).toThrow('does not look like a bank statement');
    expect(() => parseStatement('Date,Details,Amount\n2026-12-30,Coffee,180.00\n')).toThrow('does not say which amounts are money out');
  });

  test('only lines not already in the diary are offered, one expense per line', () => {
    const rows = [
      { day: '2026-12-30', amount: 450_00, description: 'a' },
      { day: '2026-12-30', amount: 450_00, description: 'b' },
      { day: '2026-12-31', amount: 99_00, description: 'c' },
    ];
    expect(unloggedRows(rows, [tx('2026-12-30', 450)]).map((r) => r.description)).toEqual(['b', 'c']);
  });
});

describe('parseReceiptText', () => {
  test('reads the amount and payee from a receipt with the name on the same line', () => {
    expect(parseReceiptText('To Ramesh Kumar\n₹250\nCompleted\n31 Dec 2026, 9:14 am\nUPI transaction ID\n636512345678')).toEqual({ amount: 250_00, merchant: 'Ramesh Kumar' });
  });

  test('takes the payee from the line after a "Paid to" label', () => {
    expect(parseReceiptText('Transaction Successful\nPaid to\nSwiggy Limited\n₹1,450.50\nTransaction ID\nT2612310914')).toEqual({ amount: 1_450_50, merchant: 'Swiggy Limited' });
  });

  test('falls back to a line holding only a figure when the rupee sign is not recognised', () => {
    expect(parseReceiptText('Paid Successfully\n120\nTo: Chai Point\n9876543210\nRef 636512345678')).toEqual({ amount: 120_00, merchant: 'Chai Point' });
  });

  test('returns the amount with no payee when the receipt names none', () => {
    expect(parseReceiptText('Payment done\nRs. 80')).toEqual({ amount: 80_00, merchant: '' });
  });

  test('returns null for failed payments, money received and images with no amount', () => {
    expect(parseReceiptText('Payment failed\n₹250\nTo Ramesh')).toBeNull();
    expect(parseReceiptText('₹500\nReceived from Asha')).toBeNull();
    expect(parseReceiptText('Good morning\nSee you at 9876543210')).toBeNull();
    expect(parseReceiptText('')).toBeNull();
  });
});

describe('nextTip', () => {
  const fresh: TipFacts = { expenses: 0, hasBudget: false, bills: 0, goals: 0, limits: 0, hasIncome: false, remindersOn: false, backupOn: false, lockOn: false, splits: 0, tagged: 0, played: false, canShare: true };
  const none = new Set<string>();
  // The reminders about gestures and small controls, marked as read where a test is about the others.
  const hints = ['tear', 'paidWith', 'buy', 'ring', 'calendar'];

  test('offers the budget first, and nothing else until something is logged', () => {
    expect(nextTip(fresh, none, '', '2026-12-31')?.id).toBe('budget');
    expect(nextTip(fresh, new Set(['budget']), '', '2026-12-31')).toBeNull();
    expect(nextTip({ ...fresh, expenses: 2 }, new Set(['budget']), '', '2026-12-31')?.id).toBe('bills');
  });

  test('skips features already in use and reminders marked as read', () => {
    const using = { ...fresh, expenses: 3, hasBudget: true, bills: 2, limits: 1, goals: 1, splits: 1 };
    expect(nextTip(using, new Set(['share', ...hints]), '', '2026-12-31')?.id).toBe('income');
    expect(nextTip({ ...using, hasIncome: true }, new Set(['share', ...hints]), '', '2026-12-31')?.id).toBe('reminders');
    expect(nextTip({ ...using, hasIncome: true, remindersOn: true, backupOn: true, lockOn: true, played: true, canShare: false }, new Set(hints), '', '2026-12-31')).toBeNull();
  });

  test('features that need some history wait for it, and phone-only ones stay off other devices', () => {
    const settled = { ...fresh, hasBudget: true, bills: 2, limits: 1, goals: 1, splits: 1, hasIncome: true, remindersOn: true, backupOn: true, lockOn: true, played: true, canShare: false };
    expect(nextTip({ ...settled, expenses: 5 }, new Set(hints), '', '2026-12-31')?.id).toBe('import');
    expect(nextTip({ ...settled, expenses: 12 }, new Set(['import', ...hints]), '', '2026-12-31')?.id).toBe('recap');
    expect(nextTip({ ...settled, expenses: 12, canShare: true }, new Set(['import', 'share', ...hints]), '', '2026-12-31')?.id).toBe('widget');
  });

  test('shows nothing more on a day one was already marked as read', () => {
    expect(nextTip({ ...fresh, expenses: 2 }, new Set(['budget']), '2026-12-31', '2026-12-31')).toBeNull();
    expect(nextTip({ ...fresh, expenses: 2 }, new Set(['budget']), '2026-12-30', '2026-12-31')?.id).toBe('bills');
  });

  test('the guide lists every feature this device has, marked in use where that can be known', () => {
    const tour = featureTour({ ...fresh, hasBudget: true, canShare: false });
    expect(tour.some((item) => item.id === 'share' || item.id === 'widget')).toBe(false);
    expect(tour.find((item) => item.id === 'budget')?.inUse).toBe(true);
    expect(tour.find((item) => item.id === 'bills')?.inUse).toBe(false);
    expect(tour.find((item) => item.id === 'import')?.inUse).toBeNull();
    expect(featureTour(fresh)).toHaveLength(19);
  });
});

describe('PDF and Excel statements', () => {
  test('a PDF line is money out when the balance falls by an amount on that line', () => {
    const text = [
      'Statement of account 01/12/2026 to 31/12/2026',
      'Opening Balance 10,000.00',
      '01/12/26 UPI-CAFE BLUE-123456 0000123456 01/12/26 450.00 9,550.00',
      '02/12/26 NEFT SALARY ACME 0000999 02/12/26 50,000.00 59,550.00',
      'continued narration line',
      '03.12.2026 ATM WDL 2,000.00 0.00 57,550.00',
      'Page 1 of 2',
    ].join('\n');
    expect(parsePdfStatement(text)).toEqual({
      rows: [
        { day: '2026-12-01', amount: 450_00, description: 'UPI-CAFE BLUE-123456 0000123456 01/12/26' },
        { day: '2026-12-03', amount: 2_000_00, description: 'ATM WDL' },
      ],
      skipped: 0,
    });
  });

  test('a PDF printed newest first is read oldest first, and the line with no earlier balance is counted as unread', () => {
    const text = ['03 Dec 2026 Groceries 300.00 700.00', '02 Dec 2026 Refund 500.00 1,000.00', '01 Dec 2026 Tea 20.00 500.00'].join('\n');
    expect(parsePdfStatement(text)).toEqual({ rows: [{ day: '2026-12-03', amount: 300_00, description: 'Groceries' }], skipped: 1 });
  });

  test('Dr and Cr marks decide when there is no balance to compare', () => {
    const text = ['1 05-12-2026 Chemist 120.00 Dr', '2 06-12-2026 Interest 15.00 (Cr)', '3 07-12-2026 Unknown 80.00'].join('\n');
    expect(parsePdfStatement(text)).toEqual({ rows: [{ day: '2026-12-05', amount: 120_00, description: 'Chemist' }], skipped: 1 });
  });

  test('a PDF with no dated amounts is refused', () => {
    expect(() => parsePdfStatement('Dear customer\nThank you')).toThrow('No dated lines');
  });

  test('an Excel sheet is read as text, with date cells read as the day and not their month-first display', () => {
    const XLSX = jest.requireActual<typeof import('xlsx')>('xlsx');
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Account statement'],
      ['Txn Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.'],
      [new Date(Date.UTC(2026, 11, 5)), 'Metro card', 120.5, ''],
      ['06/12/2026', 'Salary', '', 50000],
    ], { cellDates: false, UTC: true });
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Sheet1');
    const bytes = new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
    const table = readSheet(bytes);
    expect(table[2]).toEqual(['2026-12-05', 'Metro card', '120.5', '']);
    expect(parseStatementTable(table).rows).toEqual([{ day: '2026-12-05', amount: 120_50, description: 'Metro card' }]);
  });

  test('a file that is not a spreadsheet is refused', () => {
    expect(() => readSheet(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]))).toThrow('could not be opened');
  });
});

describe('app updates', () => {
  const asset = { name: 'Pennary.apk', browser_download_url: 'https://github.com/Varun2024/Pennary/releases/download/v1.6.0/Pennary.apk', size: 150_000_000 };

  test('versions are compared number by number, and anything malformed is never newer', () => {
    expect(isNewer('1.6.0', '1.5.0')).toBe(true);
    expect(isNewer('v1.10.0', '1.9.9')).toBe(true);
    expect(isNewer('1.5.0', '1.5.0')).toBe(false);
    expect(isNewer('1.4.9', '1.5.0')).toBe(false);
    expect(isNewer('2.0', '1.5.0')).toBe(false);
    expect(isNewer('1.6.0', '')).toBe(false);
  });

  test('the installable file is picked out of a release', () => {
    expect(readRelease({ tag_name: 'v1.6.0', assets: [{ name: 'notes.txt' }, asset] })).toEqual({ version: '1.6.0', url: asset.browser_download_url, bytes: 150_000_000 });
  });

  test('pre-releases, other download hosts and malformed answers are refused', () => {
    expect(readRelease({ tag_name: 'v1.6.0', prerelease: true, assets: [asset] })).toBeNull();
    expect(readRelease({ tag_name: 'v1.6.0', assets: [{ ...asset, browser_download_url: 'https://example.com/Pennary.apk' }] })).toBeNull();
    expect(readRelease({ tag_name: 'latest', assets: [asset] })).toBeNull();
    expect(readRelease({ tag_name: 'v1.6.0', assets: [{ ...asset, size: 0 }] })).toBeNull();
    expect(readRelease({ tag_name: 'v1.6.0' })).toBeNull();
    expect(readRelease('nope')).toBeNull();
  });
});

describe('add links', () => {
  const categories = [
    { id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 0 },
    { id: 2, name: 'Old', icon: 'food', color: '#D9482B', archived: true, budget: 0 },
  ];
  const today = '2027-01-10';

  test('a full link fills amount, category, note and day', () => {
    expect(parseAddLink({ amount: '450.5', category: ' food ', note: ' Lunch ', day: '2027-01-08' }, categories, today)).toEqual({
      amount: 450_50, categoryId: 1, note: 'Lunch', day: '2027-01-08',
    });
  });

  test('a link without a usable amount is refused', () => {
    for (const amount of [undefined, '', '0', '-5', '1e5', '4,50', '99999999', 'abc']) {
      expect(parseAddLink({ amount }, categories, today)).toBeNull();
    }
  });

  test('bad parts fall back instead of reaching the sheet', () => {
    const link = parseAddLink({ amount: ['20', '30'], category: 'Old', note: 'x'.repeat(200), day: '2027-02-30' }, categories, today);
    expect(link).toEqual({ amount: 20_00, categoryId: null, note: 'x'.repeat(80), day: today });
    expect(parseAddLink({ amount: '20', day: '2027-01-11' }, categories, today)?.day).toBe(today);
    expect(parseAddLink({ amount: '20', category: 'Travel' }, categories, today)?.categoryId).toBeNull();
  });
});

describe('agent answers', () => {
  const data: BackupData = {
    categories: [
      { id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 2_000_00 },
      { id: 2, name: 'Travel', icon: 'bus', color: '#D9482B', archived: false, budget: 0 },
    ],
    bills: [
      { id: 3, name: 'Wifi', amount: 799_00, categoryId: 1, every: 1, unit: 'month', anchorDay: 20, nextDue: '2027-01-20' },
      { id: 4, name: 'Gym', amount: 1_000_00, categoryId: 1, every: 1, unit: 'month', anchorDay: 5, nextDue: '2027-01-05' },
    ],
    txs: [
      { id: 1, amount: 450_50, categoryId: 1, note: 'Lunch at Cafe', day: '2027-01-08', createdAt: 1, billId: null, prevDue: null, paidWith: 'card' },
      { id: 2, amount: 120_00, categoryId: 2, note: 'Metro', day: '2027-01-09', createdAt: 2, billId: null, prevDue: null, paidWith: 'cash' },
      { id: 3, amount: 799_00, categoryId: 1, note: '', day: '2026-12-20', createdAt: 0, billId: 3, prevDue: null, paidWith: '' },
    ],
    goals: [{ id: 2, name: 'Trip', target: 50_000_00, icon: 'plane' }],
    goalEntries: [{ id: 4, goalId: 2, amount: 5_000_00, day: '2026-12-01' }, { id: 5, goalId: 2, amount: -500_00, day: '2026-12-02' }],
    ious: [
      { id: 6, name: 'Asha', amount: 150_00, note: '', day: '2026-12-20', settled: false, owesMe: true },
      { id: 7, name: 'Ravi', amount: 90_00, note: '', day: '2026-12-20', settled: false, owesMe: false },
      { id: 8, name: 'Meera', amount: 999_00, note: '', day: '2026-12-20', settled: true, owesMe: true },
    ],
    noSpendDays: [],
    settings: { budget: '3000000' },
  };

  test('the running month reports spend in rupees and the safe-to-spend figure', () => {
    const summary = monthSummary(data, '2027-01', '2027-01-10');
    expect(summary).toMatchObject({ budget: 30_000, spent: 570.5, expenseCount: 2, friendsOweMe: 150, iOweFriends: 90, heldBackForBills: 1_799 });
    expect(summary.byCategory).toEqual([
      { category: 'Food', spent: 450.5, monthlyLimit: 2_000 },
      { category: 'Travel', spent: 120, monthlyLimit: 0 },
    ]);
    expect(summary.safeToSpendToday).toBe(safeToSpend(30_000_00, data.txs, data.bills, '2027-01-10').leftToday / 100);
  });

  test('a past month has no safe-to-spend figure, and a malformed month is refused', () => {
    expect(monthSummary(data, '2026-12', '2027-01-10')).toMatchObject({ spent: 799, safeToSpendToday: null, leftThisMonth: null });
    expect(() => monthSummary(data, '2027-13', '2027-01-10')).toThrow('month must look like');
    expect(() => monthSummary(data, 'January', '2027-01-10')).toThrow('month must look like');
  });

  test('expenses are filtered, totalled over every match and cut at the limit', () => {
    expect(findExpenses(data, {}).expenses.map((e) => e.day)).toEqual(['2027-01-09', '2027-01-08', '2026-12-20']);
    expect(findExpenses(data, { from: '2027-01-01', to: '2027-01-08' })).toMatchObject({ count: 1, total: 450.5 });
    expect(findExpenses(data, { category: 'food', limit: 1 })).toMatchObject({ count: 2, total: 1_249.5, shown: 1 });
    expect(findExpenses(data, { search: 'CAFE' }).expenses).toEqual([{ day: '2027-01-08', amount: 450.5, category: 'Food', note: 'Lunch at Cafe', paidWith: 'card', bill: null }]);
    expect(findExpenses(data, { category: 'Food' }).expenses[1]?.bill).toBe('Wifi');
    expect(findExpenses(data, { limit: 0 }).shown).toBe(3);
  });

  test('an unknown category or a malformed day is refused with the reason', () => {
    expect(() => findExpenses(data, { category: 'Rent' })).toThrow('Categories: Food, Travel');
    expect(() => findExpenses(data, { from: '2027-1-1' })).toThrow('must look like');
  });

  test('bills come soonest first with their status, and goals with what is saved', () => {
    expect(listBills(data, '2027-01-10')).toEqual([
      { name: 'Gym', amount: 1_000, category: 'Food', repeats: 'Monthly', nextDue: '2027-01-05', status: '5 days late' },
      { name: 'Wifi', amount: 799, category: 'Food', repeats: 'Monthly', nextDue: '2027-01-20', status: 'Due in 10 days' },
    ]);
    expect(listGoals(data)).toEqual([{ name: 'Trip', target: 50_000, saved: 4_500, left: 45_500 }]);
  });
});

describe('budget month with a chosen start day', () => {
  const tx = (id: number, day: string, amount: number, categoryId = 1, billId: number | null = null): Tx => ({ id, amount, categoryId, note: '', day, createdAt: id, billId, prevDue: null, paidWith: '' });
  const txs = [
    tx(1, '2026-12-24', 100_00),
    tx(2, '2026-12-25', 200_00),
    tx(3, '2027-01-10', 300_00, 2),
    tx(4, '2027-01-24', 400_00),
    tx(5, '2027-01-25', 500_00),
  ];

  test('a budget month runs from the start day to the day before the next one', () => {
    expect(cycleRange('2027-01', 25)).toEqual({ start: '2027-01-25', end: '2027-02-24' });
    expect(cycleRange('2027-02', 28)).toEqual({ start: '2027-02-28', end: '2027-03-27' });
    expect(cycleRange('2026-12', 2)).toEqual({ start: '2026-12-02', end: '2027-01-01' });
    expect(cycleRange('2027-02')).toEqual({ start: '2027-02-01', end: '2027-02-28' });
  });

  test('a day belongs to the budget month that started on or before it', () => {
    expect(cycleOf('2027-01-24', 25)).toBe('2026-12');
    expect(cycleOf('2027-01-25', 25)).toBe('2027-01');
    expect(cycleOf('2027-01-01', 25)).toBe('2026-12');
    expect(cycleOf('2027-01-01')).toBe('2027-01');
    expect(isStartDay(1) && isStartDay(28)).toBe(true);
    expect(isStartDay(0) || isStartDay(29) || isStartDay(2.5)).toBe(false);
  });

  test('spend, breakdown and the daily series follow the budget month', () => {
    expect(monthSpend(txs, '2026-12', 25)).toBe(900_00);
    expect(monthSpend(txs, '2027-01', 25)).toBe(500_00);
    expect(monthSpend(txs, '2026-12')).toBe(300_00);
    expect(categoryBreakdown(txs, '2026-12', 25).map((row) => [row.categoryId, row.total])).toEqual([[1, 600_00], [2, 300_00]]);
    const series = dailySeries(txs, '2026-12', 25);
    expect(series).toHaveLength(31);
    expect([series[0], series[16], series[30]]).toEqual([200_00, 300_00, 400_00]);
  });

  test('safe to spend splits what is left over the days to the end of the budget month', () => {
    const bills = [
      { amount: 1_000_00, nextDue: '2027-01-20', every: 1, unit: 'month' as const },
      { amount: 5_000_00, nextDue: '2027-01-28', every: 1, unit: 'month' as const },
    ];
    // 15 Jan, month runs 25 Dec to 24 Jan: 10 days left, 500 spent, only the bill due by the 24th is held back.
    const safe = safeToSpend(10_000_00, txs.slice(0, 3), bills, '2027-01-15', 25);
    expect(safe).toMatchObject({ spentMonth: 500_00, reserved: 1_000_00, daysLeft: 10, monthLeft: 8_500_00, allowance: 850_00, leftToday: 850_00 });
    // The same day on the calendar month: 17 days left and both bills fall inside it.
    expect(safeToSpend(10_000_00, txs.slice(0, 3), bills, '2027-01-15')).toMatchObject({ spentMonth: 300_00, reserved: 6_000_00, daysLeft: 17 });
  });

  test('category limits and the month-to-date comparison use the same window', () => {
    const categories = [{ id: 1, name: 'Food', budget: 1_000_00, archived: false }];
    expect(categoryLimits(categories, txs, '2026-12', 25)[0]).toMatchObject({ spent: 600_00, left: 400_00 });
    // 26 Jan is day 2 of the month from 25 Jan; the first 2 days of the month before hold only the 25 Dec spend.
    expect(monthToDateCompare(txs, '2027-01-26', 25)).toEqual({ current: 500_00, previous: 200_00, throughDay: 2 });
  });

  test('the recap names its biggest day inside the budget month', () => {
    const recap = monthRecap(txs, [{ id: 1, name: 'Food' }, { id: 2, name: 'Travel' }], [{ id: 1, goalId: 1, amount: 50_00, day: '2027-01-02' }], ['2026-12-24', '2026-12-26'], '2026-12', 25);
    expect(recap).toMatchObject({ total: 900_00, previous: 100_00, count: 3, peak: { day: '2027-01-24', total: 400_00 }, noSpendDays: 1, saved: 50_00 });
  });

  test('labels say the dates when the month starts mid-month', () => {
    expect(periodLabel('2027-01', 25)).toBe('25 Jan to 24 Feb');
    expect(periodLabel('2027-01', 1, true)).toBe('January 2027');
    expect(inPeriod('2027-01', 25)).toBe('from 25 Jan to 24 Feb');
    expect(recapName('2026-12')).toBe('December recap');
    expect(recapName('2026-12', 25)).toBe('recap for 25 Dec to 24 Jan');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '28th']);
  });

  test('the agent summary follows the start day saved in the backup', () => {
    const data: BackupData = {
      categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 0 }, { id: 2, name: 'Travel', icon: 'bus', color: '#D9482B', archived: false, budget: 0 }],
      bills: [], txs, goals: [], goalEntries: [], ious: [], noSpendDays: [],
      settings: { budget: '1000000', budgetStart: '25' },
    };
    expect(monthSummary(data, undefined, '2027-01-15')).toMatchObject({ month: '2026-12', from: '2026-12-25', to: '2027-01-24', spent: 900, expenseCount: 3 });
    expect(monthSummary(data, '2027-01', '2027-01-15')).toMatchObject({ from: '2027-01-25', spent: 500, safeToSpendToday: null });
    expect(monthSummary({ ...data, settings: { budget: '1000000', budgetStart: '40' } }, undefined, '2027-01-15')).toMatchObject({ month: '2027-01', from: '2027-01-01' });
  });
});

describe('calendar view', () => {
  test('lays a calendar month out in weeks that start on Monday', () => {
    // 1 January 2027 is a Friday.
    const weeks = calendarWeeks('2027-01');
    expect(weeks[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual(['2027-01-25', '2027-01-26', '2027-01-27', '2027-01-28', '2027-01-29', '2027-01-30', '2027-01-31']);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  test('follows a budget month that starts mid-month', () => {
    const days = calendarWeeks('2026-12', 25).flat().filter((day) => day !== null);
    expect(days[0]).toBe('2026-12-25');
    expect(days[days.length - 1]).toBe('2027-01-24');
    expect(days).toHaveLength(31);
  });

  test('a month that starts on a Monday has no empty lead', () => {
    // 1 February 2027 is a Monday, and February 2027 has 28 days: exactly four weeks.
    const weeks = calendarWeeks('2027-02');
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().includes(null)).toBe(false);
  });

  test('shortens amounts to fit a day cell, rounding down', () => {
    expect(compactINR(0)).toBe('₹0');
    expect(compactINR(450_50)).toBe('₹450');
    expect(compactINR(999_99)).toBe('₹999');
    expect(compactINR(1_000_00)).toBe('₹1k');
    expect(compactINR(1_290_00)).toBe('₹1.2k');
    expect(compactINR(12_900_00)).toBe('₹12k');
    expect(compactINR(99_999_00)).toBe('₹99k');
    expect(compactINR(1_00_000_00)).toBe('₹1L');
    expect(compactINR(1_25_000_00)).toBe('₹1.2L');
    expect(compactINR(12_50_000_00)).toBe('₹12L');
  });
});

describe('paid with', () => {
  const paid = (day: string, rupees: number, paidWith: Tx['paidWith']): Tx => ({ ...tx(day, rupees), paidWith });
  const txs = [paid('2027-01-05', 100, 'card'), paid('2027-01-06', 50, 'cash'), paid('2027-01-07', 200, 'card'), paid('2027-01-08', 30, ''), paid('2027-02-01', 999, 'upi')];

  test('totals one month by how it was paid, largest first, untagged last', () => {
    expect(paidWithBreakdown(txs, '2027-01')).toEqual([
      { paidWith: 'card', total: 300_00 },
      { paidWith: 'cash', total: 50_00 },
      { paidWith: '', total: 30_00 },
    ]);
  });

  test('is empty when nothing in the month is tagged', () => {
    expect(paidWithBreakdown([paid('2027-01-08', 30, '')], '2027-01')).toEqual([]);
  });

  test('follows the budget month start day', () => {
    expect(paidWithBreakdown(txs, '2027-01', 25)).toEqual([{ paidWith: 'upi', total: 999_00 }]);
  });

  test('names each way of paying', () => {
    expect([payLabel('cash'), payLabel('upi'), payLabel('card'), payLabel('')]).toEqual(['Cash', 'UPI', 'Card', 'Not set']);
  });

  test('backups keep the tag, accept files without it and reject unknown values', () => {
    const base = {
      categories: [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 0 }],
      bills: [], goals: [], goalEntries: [], ious: [], noSpendDays: [], settings: {},
    };
    const row = { id: 1, amount: 100, categoryId: 1, note: '', day: '2027-01-01', createdAt: 1, billId: null, prevDue: null };
    const file = (extra: object) => JSON.stringify({ app: 'pennary', version: 1, exportedAt: 'x', data: { ...base, txs: [{ ...row, ...extra }] } });
    expect(parseBackup(file({ paidWith: 'card' })).txs[0]?.paidWith).toBe('card');
    expect(parseBackup(file({})).txs[0]?.paidWith).toBe('');
    expect(() => parseBackup(file({ paidWith: 'cheque' }))).toThrow('an expense is damaged');
  });

  test('the CSV and the agent answers carry the tag', () => {
    const categories = [{ id: 1, name: 'Food', icon: 'food', color: '#D9482B', archived: false, budget: 0 }];
    expect(toCsv([paid('2027-01-05', 100, 'card')], categories)).toContain('2027-01-05,100.00,Food,,No,Card');
    const data: BackupData = { categories, txs, bills: [], goals: [], goalEntries: [], ious: [], noSpendDays: [], settings: {} };
    expect(findExpenses(data, { from: '2027-01-07', to: '2027-01-07' }).expenses[0]?.paidWith).toBe('card');
    expect(findExpenses(data, { paidWith: 'Cash' }).count).toBe(1);
    expect(() => findExpenses(data, { paidWith: 'cheque' })).toThrow('paidWith must be upi, cash or card');
    expect(monthSummary(data, '2027-01', '2027-01-10').byPaidWith).toEqual([
      { paidWith: 'card', spent: 300 },
      { paidWith: 'cash', spent: 50 },
      { paidWith: 'not set', spent: 30 },
    ]);
  });
});

describe('home screen touches', () => {
  test('the add button ring fills with the share of today used', () => {
    expect(dayUsed({ allowance: 1_000_00, leftToday: 1_000_00 })).toBe(0);
    expect(dayUsed({ allowance: 1_000_00, leftToday: 750_00 })).toBe(0.25);
    expect(dayUsed({ allowance: 1_000_00, leftToday: 0 })).toBe(1);
  });

  test('the ring is full when over the limit or when nothing can be allowed', () => {
    expect(dayUsed({ allowance: 1_000_00, leftToday: -200_00 })).toBe(1);
    expect(dayUsed({ allowance: 0, leftToday: 0 })).toBe(1);
    expect(dayUsed({ allowance: -500_00, leftToday: -500_00 })).toBe(1);
  });

  test('Penn ducks on bad news and stands tall otherwise', () => {
    expect(pennPose('worried', 12).peek).toBeLessThan(pennPose('happy', 12).peek);
    expect(pennPose('proud', 12)).toEqual({ mood: 'proud', peek: 0.62 });
  });

  test('Penn sleeps at night unless there is something to say', () => {
    expect(pennPose('happy', 23).mood).toBe('sleepy');
    expect(pennPose('calm', 3).mood).toBe('sleepy');
    expect(pennPose('happy', 6).mood).toBe('happy');
    expect(pennPose('worried', 23).mood).toBe('worried');
    expect(pennPose('proud', 23).mood).toBe('proud');
  });
});

describe('should I buy it', () => {
  // ₹700 left today, ₹22,000 left this month, 23 days left: the other 22 days get ₹1,000 each.
  const safe = { leftToday: 700_00, monthLeft: 22_000_00, daysLeft: 23 };

  test('a price within today fits and leaves the rest', () => {
    expect(buyCheck(safe, 450_00)).toEqual({ kind: 'fits', leftTodayAfter: 250_00 });
    expect(buyCheck(safe, 700_00)).toEqual({ kind: 'fits', leftTodayAfter: 0 });
  });

  test('a price over today but within the month lowers the other days', () => {
    expect(buyCheck(safe, 2_900_00)).toEqual({ kind: 'stretch', overToday: 2_200_00, otherDays: 22, dailyBefore: 1_000_00, dailyAfter: 868_18 });
  });

  test('when today is already overspent, all of the price is over today', () => {
    expect(buyCheck({ ...safe, leftToday: -100_00 }, 500_00)).toMatchObject({ kind: 'stretch', overToday: 500_00 });
  });

  test('a price beyond what the month has left is over by the difference', () => {
    expect(buyCheck(safe, 25_000_00)).toEqual({ kind: 'over', overBy: 3_000_00 });
    expect(buyCheck({ leftToday: -50_00, monthLeft: -200_00, daysLeft: 5 }, 100_00)).toEqual({ kind: 'over', overBy: 300_00 });
  });

  test('on the last day there are no other days to take it from', () => {
    expect(buyCheck({ leftToday: 300_00, monthLeft: 500_00, daysLeft: 1 }, 400_00)).toEqual({ kind: 'fits', leftTodayAfter: 100_00 });
    expect(buyCheck({ leftToday: 300_00, monthLeft: 500_00, daysLeft: 1 }, 600_00)).toEqual({ kind: 'over', overBy: 100_00 });
  });
});

describe('cost in hours of work', () => {
  // ₹35,200 a month over 22 days of 8 hours is ₹200 an hour.
  const income = 35_200_00;

  test('needs an income and a price', () => {
    expect(workTime(500_00, 0)).toBeNull();
    expect(workTime(0, income)).toBeNull();
  });

  test('small prices are minutes', () => {
    expect(workTime(10_00, income)).toBe('a few minutes of your work');
    expect(workTime(70_00, income)).toBe('about 20 minutes of your work');
  });

  test('prices under a working day are hours, to the half hour', () => {
    expect(workTime(200_00, income)).toBe('about 1 hour of your work');
    expect(workTime(500_00, income)).toBe('about 2.5 hours of your work');
    expect(workTime(620_00, income)).toBe('about 3 hours of your work');
  });

  test('bigger prices are working days, then months of income', () => {
    expect(workTime(1_600_00, income)).toBe('about 1 working day');
    expect(workTime(4_000_00, income)).toBe('about 2.5 working days');
    expect(workTime(35_200_00, income)).toBe('about 1 month of your income');
    expect(workTime(50_000_00, income)).toBe('about 1.4 months of your income');
  });
});

describe('reminders for the small controls', () => {
  const base: TipFacts = { expenses: 4, hasBudget: true, bills: 1, goals: 1, limits: 1, hasIncome: true, remindersOn: true, backupOn: true, lockOn: true, splits: 1, tagged: 0, played: true, canShare: false };

  test('the tear gesture is offered once there is a bill, before anything else', () => {
    expect(nextTip(base, new Set(), '', '2027-01-02')?.id).toBe('tear');
    expect(nextTip({ ...base, bills: 0 }, new Set(['bills']), '', '2027-01-02')?.id).toBe('paidWith');
  });

  test('the paid-with reminder stops once an expense is tagged', () => {
    expect(nextTip(base, new Set(['tear']), '', '2027-01-02')?.id).toBe('paidWith');
    expect(nextTip({ ...base, tagged: 1 }, new Set(['tear']), '', '2027-01-02')?.id).toBe('buy');
    expect(featureTour({ ...base, tagged: 1 }).find((item) => item.id === 'paidWith')?.inUse).toBe(true);
  });

  test('the price check and the ring wait for a budget, the calendar for a few expenses', () => {
    const seen = new Set(['tear', 'paidWith']);
    expect(nextTip({ ...base, hasBudget: false }, new Set([...seen, 'budget']), '', '2027-01-02')?.id).toBe('calendar');
    expect(nextTip({ ...base, expenses: 2 }, new Set([...seen, 'buy', 'ring']), '', '2027-01-02')).toBeNull();
    expect(nextTip(base, new Set([...seen, 'buy']), '', '2027-01-02')?.id).toBe('ring');
  });
});

describe('a rupee sign read as the digit 7', () => {
  test('a bare figure starting with 7 is read without it, and the other reading is kept', () => {
    expect(parseReceiptText('Paid to\nChai Point\n7450\nCompleted')).toEqual({ amount: 450_00, merchant: 'Chai Point', other: 7_450_00 });
    expect(parseReceiptText('To Ramesh\n71,450.50')).toEqual({ amount: 1_450_50, merchant: 'Ramesh', other: 71_450_50 });
    expect(parseReceiptText('Payment done\n750')).toEqual({ amount: 50_00, merchant: '', other: 750_00 });
  });

  test('a 7 that can only be part of the amount is left alone', () => {
    // "₹,450", "₹050" and "₹" alone are not amounts an app would print.
    expect(parseReceiptText('Payment done\n7,450')).toEqual({ amount: 7_450_00, merchant: '' });
    expect(parseReceiptText('Payment done\n7050')).toEqual({ amount: 7_050_00, merchant: '' });
    expect(parseReceiptText('Payment done\n7')).toEqual({ amount: 7_00, merchant: '' });
    expect(parseReceiptText('Payment done\n70')).toEqual({ amount: 70_00, merchant: '' });
  });

  test('a recognised rupee sign settles it, whatever the figure starts with', () => {
    expect(parseReceiptText('Payment done\n₹7450')).toEqual({ amount: 7_450_00, merchant: '' });
    expect(parseReceiptText('Payment done\nRs. 750')).toEqual({ amount: 750_00, merchant: '' });
  });

  test('figures that do not start with 7 have one reading', () => {
    expect(parseReceiptText('Payment done\n1,450')).toEqual({ amount: 1_450_00, merchant: '' });
  });
});

describe('scan to pay', () => {
  const shop = 'upi://pay?pa=chaipoint@okaxis&pn=Chai%20Point&mc=5812&tr=abc123';

  test('a shop code gives the address and name, and leaves the amount open', () => {
    expect(parseUpiCode(shop)).toEqual({ address: 'chaipoint@okaxis', name: 'Chai Point', amount: 0, fixed: false, query: 'pa=chaipoint@okaxis&pn=Chai%20Point&mc=5812&tr=abc123' });
  });

  test('a code with its own amount is fixed and passed on untouched', () => {
    const code = parseUpiCode('UPI://pay?pa=a.b-c@ybl&pn=Asha+Rao&am=120.50&cu=INR&sign=XyZ');
    expect(code).toMatchObject({ name: 'Asha Rao', amount: 120_50, fixed: true });
    expect(upiPayLink(code!, 999_00)).toBe('upi://pay?pa=a.b-c@ybl&pn=Asha+Rao&am=120.50&cu=INR&sign=XyZ');
  });

  test('anything that is not a UPI payment code is refused', () => {
    expect(parseUpiCode('https://example.com/pay?pa=a@b')).toBeNull();
    expect(parseUpiCode('000201010211')).toBeNull();
    expect(parseUpiCode('upi://pay?pn=No%20Address')).toBeNull();
    expect(parseUpiCode('upi://pay?pa=not-an-address')).toBeNull();
    expect(parseUpiCode('upi://pay?pa=a@b&x=' + 'y'.repeat(2100))).toBeNull();
    expect(parseUpiCode('')).toBeNull();
  });

  test('a broken name or amount does not spoil a good address', () => {
    expect(parseUpiCode('upi://pay?pa=shop@upi&pn=%E0%A4%A&am=abc')).toMatchObject({ address: 'shop@upi', amount: 0, fixed: false });
    expect(parseUpiCode('upi://pay?pa=shop@upi&pn=' + 'n'.repeat(90))?.name).toHaveLength(60);
  });

  test('the typed amount is added once, with the currency', () => {
    expect(upiPayLink(parseUpiCode(shop)!, 45_00)).toBe(`${shop}&am=45.00&cu=INR`);
    expect(upiPayLink(parseUpiCode('upi://pay?pa=shop@upi&am=&cu=INR')!, 12_50)).toBe('upi://pay?pa=shop@upi&cu=INR&am=12.50');
  });

  test('the answer from the UPI app is read loosely, and silence is unknown', () => {
    expect(parseUpiResult('txnId=1&responseCode=00&Status=SUCCESS&txnRef=2')).toBe('paid');
    expect(parseUpiResult('status=Failure')).toBe('failed');
    expect(parseUpiResult('Status=FAILED&x=1')).toBe('failed');
    expect(parseUpiResult('Status=SUBMITTED')).toBe('pending');
    expect(parseUpiResult('txnStatus=SUCCESS')).toBe('unknown');
    expect(parseUpiResult('')).toBe('unknown');
    expect(parseUpiResult(null)).toBe('unknown');
  });
});
