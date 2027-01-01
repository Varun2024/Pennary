import { cycleRange } from './dates';
import type { Category, Tx } from './types';

/** From this share of a limit onward, a category counts as running low. */
export const NEAR_RATIO = 0.8;

export type LimitState = 'ok' | 'near' | 'over';

export type CategoryLimit = {
  categoryId: number;
  name: string;
  budget: number;
  spent: number;
  /** Negative once the limit is passed. */
  left: number;
  ratio: number;
  state: LimitState;
};

/**
 * Where each category with a monthly limit stands in the given month, tightest first.
 * Hidden categories are left out: a limit nobody can spend against is not worth a warning.
 */
export function categoryLimits(
  categories: readonly Pick<Category, 'id' | 'name' | 'budget' | 'archived'>[],
  txs: readonly Pick<Tx, 'amount' | 'categoryId' | 'day'>[],
  month: string,
  startDay = 1,
): CategoryLimit[] {
  const { start, end } = cycleRange(month, startDay);
  const spentBy = new Map<number, number>();
  for (const tx of txs) {
    if (tx.day >= start && tx.day <= end) spentBy.set(tx.categoryId, (spentBy.get(tx.categoryId) ?? 0) + tx.amount);
  }
  return categories
    .filter((category) => category.budget > 0 && !category.archived)
    .map((category) => {
      const spent = spentBy.get(category.id) ?? 0;
      const ratio = spent / category.budget;
      const state: LimitState = spent > category.budget ? 'over' : ratio >= NEAR_RATIO ? 'near' : 'ok';
      return { categoryId: category.id, name: category.name, budget: category.budget, spent, left: category.budget - spent, ratio, state };
    })
    .sort((a, b) => b.ratio - a.ratio || a.categoryId - b.categoryId);
}

export function limitFor(limits: readonly CategoryLimit[], categoryId: number | null): CategoryLimit | undefined {
  return limits.find((limit) => limit.categoryId === categoryId);
}
