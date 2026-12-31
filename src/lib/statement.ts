import { isDayKey, toKey } from './dates';
import { isValidAmount } from './money';
import type { Tx } from './types';

export type StatementRow = { day: string; amount: number; description: string };
export type Statement = { rows: StatementRow[]; /** Lines that looked like entries but could not be read. */ skipped: number };

export const MAX_STATEMENT_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 5_000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Splits CSV text into rows of cells, honouring quotes, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim()));
}

/** Indian statements write the day first: 31/12/2026, 31-12-26, 31-Dec-2026, 31 Dec 2026. ISO dates are read too. */
export function parseStatementDate(text: string): string | null {
  const value = text.trim().split(/[ T]\d{1,2}:\d{2}/)[0]?.trim() ?? '';
  let y = 0;
  let m = 0;
  let d = 0;
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  const numeric = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(value);
  const named = /^(\d{1,2})[-/ .]([A-Za-z]{3})[A-Za-z]*[-/ .,]+(\d{2}|\d{4})$/.exec(value);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (numeric) [d, m, y] = [Number(numeric[1]), Number(numeric[2]), Number(numeric[3])];
  else if (named) [d, m, y] = [Number(named[1]), MONTHS.indexOf((named[2] ?? '').toLowerCase()) + 1, Number(named[3])];
  else return null;
  if (y < 100) y += 2000;
  if (m < 1 || m > 12) return null;
  const key = toKey(y, m, d);
  return isDayKey(key) ? key : null;
}

/** "1,234.50", "₹ 1,234.5", "(250.00)", "250.00 Dr" -> paise, negative for brackets or a minus. Null if not a number. */
export function parseStatementAmount(text: string): number | null {
  const negative = /^\(.*\)$/.test(text.trim()) || /^-/.test(text.trim());
  const cleaned = text.replace(/[₹,\s()]/g, '').replace(/^(?:rs\.?|inr)/i, '').replace(/(?:dr|cr)\.?$/i, '').replace(/^-/, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [int = '0', frac = ''] = cleaned.split('.');
  const paise = Number(int) * 100 + Number(frac.padEnd(2, '0'));
  return negative ? -paise : paise;
}

const find = (header: readonly string[], pattern: RegExp) => header.findIndex((cell) => pattern.test(cell));

/**
 * Reads the money-out lines of a bank statement saved as CSV or as a spreadsheet. Banks lay their files out
 * differently, so the columns are found by their headings: a date, a description, and either a
 * debit column, an amount with a debit/credit marker, or signed amounts. Money coming in is ignored.
 */
export function parseStatement(text: string): Statement {
  return parseStatementTable(parseCsv(text));
}

/** The same reading for a table already split into cells, which is what a spreadsheet gives. */
export function parseStatementTable(table: readonly (readonly string[])[]): Statement {
  const headerIndex = table.slice(0, 40).findIndex((row) => {
    const cells = row.map((c) => c.toLowerCase());
    return find(cells, /date/) >= 0 && find(cells, /debit|withdraw|amount|\bdr\b/) >= 0;
  });
  if (headerIndex < 0) throw new Error('This file does not look like a bank statement. It needs a row of headings with a date and an amount.');
  const header = (table[headerIndex] ?? []).map((c) => c.toLowerCase());

  const dateCol = find(header, /date/);
  const descCol = find(header, /narration|description|particular|remark|detail|merchant|payee/);
  const typeCol = find(header, /type|dr\s*\/\s*cr|cr\s*\/\s*dr|debit\s*\/\s*credit/);
  // A heading such as "Dr/Cr" names the marker column, not a column of debit amounts.
  const debitCol = header.findIndex((cell, i) => i !== typeCol && /debit|withdraw|\bdr\b|paid out|money out/.test(cell) && !/credit|\bcr\b/.test(cell));
  const amountCol = header.findIndex((cell, i) => i !== debitCol && /amount/.test(cell));

  const rows: StatementRow[] = [];
  let skipped = 0;
  let sawSign = false;
  const pending: { day: string; value: number; description: string }[] = [];

  for (const line of table.slice(headerIndex + 1, headerIndex + 1 + MAX_ROWS)) {
    if (line.every((c) => c === '')) continue;
    const day = parseStatementDate(line[dateCol] ?? '');
    if (!day) {
      skipped += 1;
      continue;
    }
    const description = (descCol >= 0 ? (line[descCol] ?? '') : '').replace(/\s+/g, ' ').slice(0, 80);
    if (debitCol >= 0 && debitCol !== amountCol) {
      const value = parseStatementAmount(line[debitCol] ?? '');
      if (value !== null && isValidAmount(Math.abs(value))) rows.push({ day, amount: Math.abs(value), description });
      continue;
    }
    const raw = line[amountCol] ?? '';
    const value = parseStatementAmount(raw);
    if (value === null) {
      skipped += 1;
      continue;
    }
    const marker = `${typeCol >= 0 ? (line[typeCol] ?? '') : ''} ${raw}`.toLowerCase();
    if (/\bcr\b|credit/.test(marker)) continue;
    if (/\bdr\b|debit/.test(marker)) {
      if (isValidAmount(Math.abs(value))) rows.push({ day, amount: Math.abs(value), description });
      continue;
    }
    if (value < 0) sawSign = true;
    pending.push({ day, value, description });
  }

  if (pending.length > 0) {
    // Unmarked amounts can only be told apart by sign. With no minus anywhere there is no way to know.
    if (!sawSign) throw new Error('This file does not say which amounts are money out. Export a version with separate debit and credit columns.');
    for (const item of pending) {
      if (item.value < 0 && isValidAmount(-item.value)) rows.push({ day: item.day, amount: -item.value, description: item.description });
    }
  }
  return { rows, skipped };
}

const LINE_DATE = /^(?:\d{1,4}\s+)?(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[-/ .][A-Za-z]{3,9}[-/ .,]+\d{2,4})(?=\s|$)(.*)$/;
// Two decimals are required so reference numbers are not read as money; dates written with dots are excluded.
const LINE_MONEY = /(?<![\d.,/-])(-?\d[\d,]*\.\d{2})(?![\d/-]|\.\d)\s*\(?(dr|cr)?\b\)?/gi;

/**
 * Reads the money-out lines from the text of a PDF statement. A PDF has no columns, only lines
 * such as "01/12/26 UPI-CAFE 450.00 12,345.00", so a line is money out when the running balance
 * (the last number) fell by an amount printed on that line, or when the amount is marked Dr.
 */
// ponytail: a description that wraps onto a second line keeps only its first line, and a line
// with no balance and no Dr/Cr mark is skipped. Read word positions from the PDF if banks need more.
export function parsePdfStatement(text: string): Statement {
  type Entry = { day: string; description: string; values: { paise: number; mark: string }[] };
  const entries: Entry[] = [];
  let opening: number | null = null;
  for (const raw of text.split(/\r?\n/).slice(0, MAX_ROWS * 4)) {
    const line = raw.trim();
    if (opening === null && entries.length === 0 && /opening balance|balance b\/f|brought forward/i.test(line)) {
      opening = parseStatementAmount([...line.matchAll(LINE_MONEY)].at(-1)?.[1] ?? '');
      continue;
    }
    const dated = LINE_DATE.exec(line);
    const day = dated ? parseStatementDate(dated[1] ?? '') : null;
    if (!dated || !day) continue;
    const rest = dated[2] ?? '';
    const money = [...rest.matchAll(LINE_MONEY)];
    if (money.length === 0) continue;
    const values = money.map((m) => ({ paise: Math.abs(parseStatementAmount(m[1] ?? '') ?? 0), mark: (m[2] ?? '').toLowerCase() }));
    const description = rest.slice(0, money[0]?.index ?? 0).replace(/\s+/g, ' ').trim().slice(0, 80);
    entries.push({ day, description, values });
  }
  if (entries.length === 0) throw new Error('No dated lines with amounts were found in that PDF. If it is a scanned statement, download a CSV or Excel version.');
  // Some banks print the newest line first; the balance only adds up when read oldest first.
  const newestFirst = (entries[0]?.day ?? '') > (entries.at(-1)?.day ?? '');
  const ordered = newestFirst ? [...entries].reverse() : entries;

  const rows: StatementRow[] = [];
  let skipped = 0;
  let previous = newestFirst ? null : opening;
  for (const entry of ordered) {
    const others = entry.values.slice(0, -1);
    const balance = entry.values.at(-1)?.paise ?? 0;
    const fall = previous === null ? null : previous - balance;
    const marked = (others.length > 0 ? others : entry.values).find((v) => v.mark !== '' && v.paise > 0);
    let amount: number | null = null;
    if (others.length > 0 && fall !== null && others.some((v) => v.paise === Math.abs(fall))) amount = fall > 0 ? fall : 0;
    else if (marked) amount = marked.mark === 'dr' ? marked.paise : 0;
    if (amount === null) skipped += 1;
    else if (amount > 0 && isValidAmount(amount)) rows.push({ day: entry.day, amount, description: entry.description });
    if (others.length > 0) previous = balance;
  }
  return { rows: newestFirst ? rows.reverse() : rows, skipped };
}

/**
 * The statement lines not already in the diary. A line counts as logged when an expense of the
 * same amount exists on the same day; each expense can account for only one line.
 */
export function unloggedRows(rows: readonly StatementRow[], txs: readonly Pick<Tx, 'day' | 'amount'>[]): StatementRow[] {
  const available = new Map<string, number>();
  for (const tx of txs) {
    const key = `${tx.day}|${tx.amount}`;
    available.set(key, (available.get(key) ?? 0) + 1);
  }
  return rows.filter((row) => {
    const key = `${row.day}|${row.amount}`;
    const left = available.get(key) ?? 0;
    if (left === 0) return true;
    available.set(key, left - 1);
    return false;
  });
}
