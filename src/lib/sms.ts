import { isValidAmount } from './money';

export type SmsPayment = {
  /** Paise. */
  amount: number;
  /** Who was paid, as far as the message says. Empty when it does not say. */
  merchant: string;
  /**
   * A second way a receipt image's figure may read, in paise, when the rupee sign could have
   * been recognised as a digit. The person picks between the two.
   */
  other?: number;
};

const NOT_A_PAYMENT = /\b(otp|one time password|verification code|will be debited|payment due|min(?:imum)? due|due on|due date|failed|declined|unsuccessful|reversed|refund(?:ed)?|requested money|request for|paid you|sent you)\b/i;
// "Payment of ₹450 to X successful" is how several payment apps word their notifications.
const MONEY_OUT = /\b(debited|spent|paid|sent|withdrawn|purchase)\b|\bpayment\s+(?:of|to)\b.*\bsuccess/i;
const MONEY_IN_ONLY = /\b(credited|received|deposited)\b/i;
const AMOUNT = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
const AMOUNT_AFTER_VERB = /debited\s+(?:by|for|with)\s+([\d,]+(?:\.\d{1,2})?)/i;
const PAYEE = /\b(?:to|at|towards)\s+(?:vpa\s+)?([A-Za-z0-9][A-Za-z0-9@._&'’ -]{1,39}?)(?=\s+(?:on|ref|refno|upi|via|avl|avail|bal|using|from|dt|successful|successfully|was|is|has)\b|\s*[.,;(]|\s+-|\s*$)/i;

function toPaise(text: string): number {
  const [int = '0', frac = ''] = text.replace(/,/g, '').split('.');
  return Number(int) * 100 + Number(frac.padEnd(2, '0'));
}

/**
 * Reads a bank or UPI text message and, if it reports money leaving the account, returns the
 * amount and who it went to. Anything else (one-time codes, money received, reminders, failed
 * payments) returns null. Bank formats vary and change, so a result is a suggestion for the
 * person to confirm, never something to log unseen.
 */
export function parseBankSms(body: string): SmsPayment | null {
  const text = body.replace(/\s+/g, ' ').trim();
  if (text === '' || NOT_A_PAYMENT.test(text)) return null;
  if (!MONEY_OUT.test(text)) return null;
  if (MONEY_IN_ONLY.test(text) && !/\bdebited\b/i.test(text) && !/\b(spent|paid|sent)\b/i.test(text)) return null;

  const found = AMOUNT.exec(text) ?? AMOUNT_AFTER_VERB.exec(text);
  if (!found?.[1]) return null;
  const amount = toPaise(found[1]);
  if (!isValidAmount(amount)) return null;

  // Look for the payee after the amount, so "from A/c" and similar before it are not mistaken for one.
  const rest = text.slice(found.index + found[0].length);
  const payee = PAYEE.exec(rest)?.[1] ?? '';
  const merchant = /^(?:a\/c|ac|acct|account|your|card)\b/i.test(payee) ? '' : payee.trim().slice(0, 40);
  return { amount, merchant };
}

const RECEIPT_NOT_PAID = /\b(failed|declined|unsuccessful|received from|requested)\b/i;
const RECEIPT_PAYEE = /^(?:paid to|sent to|to)\b\s*:?\s*(.*)$/i;
// A line holding only a figure, for when the rupee sign was not recognised. Capped at six
// digits before the decimals so phone numbers and reference ids are not read as amounts.
const BARE_AMOUNT = /^\D{0,2}?(\d{1,3}(?:,\d{2,3})*|\d{1,6})(\.\d{1,2})?$/;

/**
 * Text recognition often reads the rupee sign as the digit 7, turning ₹450 into 7450. This only
 * matters where no rupee sign was recognised at all, so the sign went somewhere. Returns the
 * figure without that 7, or null where the 7 can only be part of the amount: alone, before a
 * comma (no app prints "₹,450") or before a zero (none prints "₹050").
 */
function rupeeReadAsSeven(figure: string): string | null {
  return /^7[1-9]/.test(figure) ? figure.slice(1) : null;
}

/**
 * Reads the words recognised in a payment receipt screenshot, one line per line of the image.
 * Text recognition is imperfect (the rupee sign is often misread), so like [parseBankSms] the
 * result is only a suggestion for the person to confirm.
 */
export function parseReceiptText(body: string): SmsPayment | null {
  const lines = body.split(/\r?\n/).map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line !== '');
  if (lines.length === 0 || RECEIPT_NOT_PAID.test(lines.join(' '))) return null;

  let figure = lines.map((line) => AMOUNT.exec(line)?.[1]).find((found) => found !== undefined);
  let other: number | undefined;
  if (figure === undefined) {
    const bare = lines.map((line) => BARE_AMOUNT.exec(line)).find((found) => found !== null);
    if (bare?.[1]) {
      const decimals = bare[2] ?? '';
      const rest = rupeeReadAsSeven(bare[1]);
      figure = (rest ?? bare[1]) + decimals;
      if (rest !== null) other = toPaise(bare[1] + decimals);
    }
  }
  if (figure === undefined) return null;
  const amount = toPaise(figure);
  if (!isValidAmount(amount)) return null;

  let merchant = '';
  for (const [index, line] of lines.entries()) {
    const found = RECEIPT_PAYEE.exec(line);
    if (!found) continue;
    // "Paid to" is often a label on its own line with the name on the next one.
    const name = found[1] !== '' ? found[1] : lines[index + 1];
    if (name !== undefined && !AMOUNT.test(name) && !BARE_AMOUNT.test(name)) {
      merchant = name.slice(0, 40).trim();
      break;
    }
  }
  return other !== undefined && isValidAmount(other) ? { amount, merchant, other } : { amount, merchant };
}

export type FoundPayment = { id: string; amount: number; merchant: string; day: string };

/**
 * Merges payments found by different routes (bank texts, app notifications) into one list,
 * newest first. The same payment often arrives both ways, so two finds with the same amount on
 * the same day are treated as one unless both name a payee and the names differ.
 */
export function mergePayments(found: readonly FoundPayment[]): FoundPayment[] {
  const kept: FoundPayment[] = [];
  for (const item of found) {
    const twin = kept.find(
      (other) =>
        other.day === item.day &&
        other.amount === item.amount &&
        (other.merchant === '' || item.merchant === '' || other.merchant.toLowerCase() === item.merchant.toLowerCase()),
    );
    if (!twin) kept.push({ ...item });
    else if (twin.merchant === '') twin.merchant = item.merchant;
  }
  return kept.sort((a, b) => b.day.localeCompare(a.day));
}
