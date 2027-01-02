import { isValidAmount } from './money';
import { parseRupees } from './split';

const NAME_MAX = 60;
const CODE_MAX = 2000;
/** A UPI address: a handle, "@", then the bank or app it belongs to. */
const ADDRESS = /^[\w.-]{2,256}@[a-z][\w.-]{1,64}$/i;

/** What a scanned UPI QR code asks for. */
export type UpiCode = {
  address: string;
  /** The name the code claims. The UPI app shows the name the bank holds, which is the one to trust. */
  name: string;
  /** Paise. Zero when the code leaves the amount to the payer. */
  amount: number;
  /** True when the code sets its own amount, so the payer must not change it. */
  fixed: boolean;
  /** Everything after "upi://pay?", exactly as scanned: a signed code is refused if a character changes. */
  query: string;
};

export type UpiOutcome = 'paid' | 'failed' | 'pending' | 'unknown';

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

/**
 * Reads the text of a scanned QR code. A code is whatever someone printed, so every part is
 * checked. Null for anything that is not a UPI payment code with a well-formed address.
 */
export function parseUpiCode(data: string): UpiCode | null {
  const text = data.trim();
  if (text.length > CODE_MAX) return null;
  const found = /^upi:\/\/pay\?(.+)$/i.exec(text);
  const query = found?.[1];
  if (!query) return null;
  const params = new Map<string, string>();
  for (const part of query.split('&')) {
    const at = part.indexOf('=');
    if (at > 0) params.set(part.slice(0, at).toLowerCase(), decode(part.slice(at + 1)));
  }
  const address = (params.get('pa') ?? '').trim();
  if (!ADDRESS.test(address)) return null;
  const asked = parseRupees(params.get('am') ?? '');
  const amount = asked !== null && isValidAmount(asked) ? asked : 0;
  return {
    address,
    name: (params.get('pn') ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX),
    amount,
    fixed: amount > 0,
    query,
  };
}

/** The link handed to a UPI app. A code with its own amount goes through untouched. */
export function upiPayLink(code: UpiCode, paise: number): string {
  if (code.fixed) return `upi://pay?${code.query}`;
  // An empty or zero "am" in the code would clash with the one added here.
  const kept = code.query.split('&').filter((part) => !/^am=/i.test(part));
  const currency = kept.some((part) => /^cu=/i.test(part)) ? [] : ['cu=INR'];
  return `upi://pay?${[...kept, `am=${(paise / 100).toFixed(2)}`, ...currency].join('&')}`;
}

/**
 * Reads what a UPI app hands back, such as "txnId=..&responseCode=00&Status=SUCCESS". Apps are
 * not consistent about it and some return nothing, so "unknown" means ask the person.
 */
export function parseUpiResult(response: string | null): UpiOutcome {
  const status = /(?:^|&)status=([^&]*)/i.exec(response ?? '')?.[1]?.trim().toLowerCase() ?? '';
  if (status === 'success') return 'paid';
  if (status.startsWith('fail')) return 'failed';
  if (status === 'submitted' || status === 'pending') return 'pending';
  return 'unknown';
}
