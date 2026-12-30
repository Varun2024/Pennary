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
 * An equal split of a bill you paid, among you and your friends. Friends owe whole paise,
 * rounded down; any odd paise left over stay with you, so the parts always add up to the total.
 */
export function splitShares(total: number, friends: number): Shares {
  if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(friends) || friends < 1) {
    throw new Error('A split needs an amount and at least one friend.');
  }
  const each = Math.floor(total / (friends + 1));
  if (each === 0) throw new Error('That amount is too small to split.');
  return { each, mine: total - each * friends };
}

/** "Asha", "Asha and Ravi", "Asha, Ravi and Meera" */
export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
