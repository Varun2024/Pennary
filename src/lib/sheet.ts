import { read, SSF, utils, type WorkSheet } from 'xlsx';

import { toKey } from './dates';

const MAX_SHEET_ROWS = 6_000;
const MAX_SHEET_COLS = 40;

function cellText(sheet: WorkSheet, r: number, c: number): string {
  const cell = sheet[utils.encode_cell({ r, c })] as { t?: string; v?: unknown; z?: unknown } | undefined;
  if (!cell || cell.v === undefined || cell.v === null) return '';
  if (cell.t === 'n' && typeof cell.v === 'number') {
    // A true date cell holds a day count. Its display format is often month-first, so read the day itself.
    if (typeof cell.z === 'string' && SSF.is_date(cell.z)) {
      const date = SSF.parse_date_code(cell.v);
      return toKey(date.y, date.m, date.d);
    }
    return String(Number(cell.v.toFixed(2)));
  }
  return String(cell.v).trim();
}

/** The first sheet of an Excel file (.xlsx or .xls) as rows of text cells. */
export function readSheet(bytes: Uint8Array): string[][] {
  let sheet: WorkSheet | undefined;
  try {
    const book = read(bytes, { type: 'array', cellNF: true, sheetRows: MAX_SHEET_ROWS });
    sheet = book.Sheets[book.SheetNames[0] ?? ''];
  } catch {
    throw new Error('That Excel file could not be opened. If it is password protected, save a copy without the password first.');
  }
  const ref = sheet?.['!ref'];
  if (!sheet || !ref) throw new Error('That Excel file has no rows in its first sheet.');
  const range = utils.decode_range(ref);
  const rows: string[][] = [];
  const lastRow = Math.min(range.e.r, range.s.r + MAX_SHEET_ROWS);
  const lastCol = Math.min(range.e.c, range.s.c + MAX_SHEET_COLS);
  for (let r = range.s.r; r <= lastRow; r += 1) {
    const row: string[] = [];
    for (let c = range.s.c; c <= lastCol; c += 1) row.push(cellText(sheet, r, c));
    rows.push(row);
  }
  return rows;
}
