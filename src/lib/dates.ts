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
