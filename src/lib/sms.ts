import { isValidAmount } from './money';

export type SmsPayment = {
  /** Paise. */
  amount: number;
  /** Who was paid, as far as the message says. Empty when it does not say. */
  merchant: string;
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
