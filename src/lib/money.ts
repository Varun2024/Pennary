export const MAX_PAISE = 99_99_999_99;
const MAX_INT_DIGITS = 7;

/** Indian digit grouping: 1234567 -> 12,34,567 */
function groupIndian(rupees: number): string {
  const digits = String(rupees);
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** Paise are shown only when they are not zero, unless forced. */
export function formatINR(paise: number, opts: { paise?: boolean; sign?: boolean } = {}): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const showPaise = opts.paise ?? rem !== 0;
  const body = `₹${groupIndian(rupees)}${showPaise ? `.${String(rem).padStart(2, '0')}` : ''}`;
  if (negative) return `-${body}`;
  return opts.sign ? `+${body}` : body;
}

/** Headline figures drop paise, rounding down so the app never promises money that is not there. */
export function formatRupees(paise: number): string {
  return formatINR(Math.floor(paise / 100) * 100);
}

/** A short amount for tight spaces such as a calendar cell: ₹450, ₹1.2k, ₹12k, ₹1.2L. Rounds down. */
export function compactINR(paise: number): string {
  const rupees = Math.floor(paise / 100);
  if (rupees < 1_000) return `₹${rupees}`;
  const [unit, suffix] = rupees < 1_00_000 ? [1_000, 'k'] : [1_00_000, 'L'];
  const tenths = Math.floor((rupees * 10) / unit);
  return `₹${tenths >= 100 || tenths % 10 === 0 ? Math.floor(tenths / 10) : tenths / 10}${suffix}`;
}

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'del';

/** Next keypad text after a key press. Text is digits with an optional decimal part, '' when empty. */
export function keypadPress(text: string, key: KeypadKey): string {
  if (key === 'del') return text.slice(0, -1);
  const [int = '', frac] = text.split('.');
  if (key === '.') {
    if (frac !== undefined) return text;
    return `${int === '' ? '0' : int}.`;
  }
  if (frac !== undefined) return frac.length >= 2 ? text : text + key;
  if (int === '0') return key;
  if (int.length >= MAX_INT_DIGITS) return text;
  return text + key;
}

export function keypadToPaise(text: string): number {
  if (text === '') return 0;
  const [int = '0', frac = ''] = text.split('.');
  return Number(int) * 100 + Number(frac.padEnd(2, '0'));
}

export function paiseToKeypad(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  if (rem === 0) return rupees === 0 ? '' : String(rupees);
  return `${rupees}.${String(rem).padStart(2, '0')}`;
}

/** Keypad text with Indian grouping for display, keeping a trailing '.' while typing. */
export function keypadDisplay(text: string): string {
  if (text === '') return '0';
  const [int = '0', frac] = text.split('.');
  const grouped = groupIndian(Number(int));
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

export function isValidAmount(paise: number): boolean {
  return Number.isInteger(paise) && paise > 0 && paise <= MAX_PAISE;
}
