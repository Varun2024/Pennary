export const MAX_FRIENDS = 8;
const NAME_MAX = 24;

/** "Asha, ravi , Asha" -> ["Asha", "ravi"]: trimmed, de-duplicated without regard to case, capped. */
export function parseFriends(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of text.split(',')) {
    const name = raw.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
    const key = name.toLowerCase();
    if (name === '' || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names.slice(0, MAX_FRIENDS);
}

export type Shares = { mine: number; each: number };

/**
 * A split of a bill you paid, among you and your friends. Without `myShare` everyone pays the
 * same; with it, you take that much and the friends divide the rest equally. Friends owe whole
 * paise, rounded down, and any odd paise stay with you, so the parts always add up to the total.
 */
export function splitShares(total: number, friends: number, myShare?: number): Shares {
  if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(friends) || friends < 1) {
    throw new Error('A split needs an amount and at least one friend.');
  }
  if (myShare !== undefined && (!Number.isInteger(myShare) || myShare < 0 || myShare >= total)) {
    throw new Error('Your share must be less than the whole bill.');
  }
  const each = myShare === undefined ? Math.floor(total / (friends + 1)) : Math.floor((total - myShare) / friends);
  if (each === 0) throw new Error('That amount is too small to split.');
  return { each, mine: total - each * friends };
}

/** "150" or "150.5" typed into a field, as paise. Null if it is not a plain amount. */
export function parseRupees(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(trimmed)) return null;
  const [int = '0', frac = ''] = trimmed.split('.');
  return Number(int) * 100 + Number(frac.padEnd(2, '0'));
}

/** "Asha", "Asha and Ravi", "Asha, Ravi and Meera" */
export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
