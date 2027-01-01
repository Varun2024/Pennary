import { isDayKey } from './dates';
import { isValidAmount } from './money';
import { parseRupees } from './split';
import type { Category } from './types';

const NOTE_MAX = 80;

/** What a pennary://add link asks the add-expense sheet to start with. */
export type AddLink = { amount: number; note: string; day: string; categoryId: number | null };

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? '';

/**
 * Reads pennary://add?amount=450&category=Food&note=Lunch&day=2027-01-01. Any app or web page
 * can open such a link, so every part is checked and a bad part falls back to the sheet's own
 * default. The link only fills the sheet in; nothing is saved until the person taps Save.
 * Null when the link carries no usable amount.
 */
export function parseAddLink(params: Params, categories: readonly Category[], today: string): AddLink | null {
  const amount = parseRupees(first(params.amount));
  if (amount === null || !isValidAmount(amount)) return null;
  const wanted = first(params.category).trim().toLowerCase();
  const category = wanted === '' ? undefined : categories.find((c) => !c.archived && c.name.toLowerCase() === wanted);
  const day = first(params.day);
  return {
    amount,
    note: first(params.note).trim().slice(0, NOTE_MAX),
    // A day that is malformed or still to come becomes today.
    day: isDayKey(day) && day <= today ? day : today,
    categoryId: category?.id ?? null,
  };
}
