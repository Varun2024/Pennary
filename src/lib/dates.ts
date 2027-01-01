const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function dayKey(date: Date): string {
  return toKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function todayKey(): string {
  return dayKey(new Date());
}

export function parts(key: string): { y: number; m: number; d: number } {
  const match = DAY_RE.exec(key);
  if (!match) throw new Error(`Invalid day key: ${key}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) throw new Error(`Invalid day key: ${key}`);
  return { y, m, d };
}

export function isDayKey(key: string): boolean {
  try {
    parts(key);
    return true;
  } catch {
    return false;
  }
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate();
}

/** Noon, so daylight-saving shifts can never push the date across midnight. */
function toDate(key: string): Date {
  const { y, m, d } = parts(key);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: string, n: number): string {
  const date = toDate(key);
  date.setDate(date.getDate() + n);
  return dayKey(date);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

/** 'YYYY-MM' */
export function monthOf(key: string): string {
  parts(key);
  return key.slice(0, 7);
}

export function shiftMonth(month: string, n: number): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

export function monthLength(month: string): number {
  return daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
}

export function monthEnd(month: string): string {
  return `${month}-${pad(monthLength(month))}`;
}

/** The latest day of a calendar month a budget month may start on, so that every month has it. */
export const MAX_START_DAY = 28;

export function isStartDay(day: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= MAX_START_DAY;
}

/**
 * A budget month is named after the calendar month it starts in: with start day 25,
 * '2027-01' runs from 25 January to 24 February. Start day 1 is the plain calendar month.
 */
export function cycleRange(month: string, startDay = 1): { start: string; end: string } {
  const start = `${month}-${pad(startDay)}`;
  return { start, end: startDay === 1 ? monthEnd(month) : addDays(`${shiftMonth(month, 1)}-${pad(startDay)}`, -1) };
}

/** The budget month a day falls in. */
export function cycleOf(key: string, startDay = 1): string {
  const month = monthOf(key);
  return Number(key.slice(8, 10)) >= startDay ? month : shiftMonth(month, -1);
}

/**
 * The days of a budget month in rows of seven, Monday first, for a calendar grid. Slots before
 * its first day and after its last are null.
 */
export function calendarWeeks(month: string, startDay = 1): (string | null)[][] {
  const { start, end } = cycleRange(month, startDay);
  const cells: (string | null)[] = Array.from({ length: (toDate(start).getDay() + 6) % 7 }, () => null);
  for (let day = start; day <= end; day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** 1st, 2nd, 3rd, 4th ... */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** 'in January 2027', or 'from 25 Jan to 24 Feb' for a budget month that starts mid-month. */
export function inPeriod(month: string, startDay = 1): string {
  return startDay === 1 ? `in ${monthLabel(month, true)}` : `from ${periodLabel(month, startDay)}`;
}

/** 'January recap', or 'recap for 25 Jan to 24 Feb'. */
export function recapName(month: string, startDay = 1): string {
  return startDay === 1 ? `${monthLabel(month, true).split(' ')[0]} recap` : `recap for ${periodLabel(month, startDay)}`;
}

/** 'Jan 2027' for a calendar month, '25 Jan to 24 Feb' for a budget month that starts mid-month. */
export function periodLabel(month: string, startDay = 1, long = false): string {
  if (startDay === 1) return monthLabel(month, long);
  const { start, end } = cycleRange(month, startDay);
  return `${shortDate(start)} to ${shortDate(end)}`;
}

/** Moves n months ahead, landing on anchorDay or the month's last day if it is shorter. */
export function addMonthsClamped(key: string, n: number, anchorDay: number): string {
  const month = shiftMonth(monthOf(key), n);
  return `${month}-${pad(Math.min(anchorDay, monthLength(month)))}`;
}

export function monthLabel(month: string, long = false): string {
  const m = Number(month.slice(5, 7));
  const name = (long ? MONTHS_LONG : MONTHS)[m - 1] ?? '';
  return `${name} ${month.slice(0, 4)}`;
}

export function weekdayOf(key: string): string {
  return WEEKDAYS[toDate(key).getDay()] ?? '';
}

export function shortDate(key: string): string {
  const { m, d } = parts(key);
  return `${d} ${MONTHS[m - 1]}`;
}

export function relativeDay(key: string, today: string): string {
  const gap = diffDays(key, today);
  if (gap === 0) return 'Today';
  if (gap === 1) return 'Yesterday';
  if (gap === -1) return 'Tomorrow';
  return `${weekdayOf(key)}, ${shortDate(key)}`;
}
