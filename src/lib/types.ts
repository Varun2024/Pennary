/** Amounts are integer paise everywhere. Days are local 'YYYY-MM-DD' keys. */

export type Category = {
  id: number;
  name: string;
  icon: string;
  color: string;
  archived: boolean;
  /** Monthly limit in paise. 0 means no limit. */
  budget: number;
};

/** How an expense was paid. Empty when the person did not say. */
export type PayMethod = '' | 'cash' | 'upi' | 'card';

export type Tx = {
  id: number;
  amount: number;
  categoryId: number;
  note: string;
  day: string;
  createdAt: number;
  billId: number | null;
  /** For a bill payment: the due date before paying moved it, so deleting the payment can put it back. */
  prevDue: string | null;
  paidWith: PayMethod;
};

export type BillUnit = 'day' | 'month';

export type Bill = {
  id: number;
  name: string;
  amount: number;
  categoryId: number;
  every: number;
  unit: BillUnit;
  /** Day of month the bill was first due on, so a 31st bill returns to the 31st after February. */
  anchorDay: number;
  nextDue: string;
};

export type Goal = {
  id: number;
  name: string;
  target: number;
  icon: string;
};

export type GoalEntry = {
  id: number;
  goalId: number;
  amount: number;
  day: string;
};

/** Money a friend owes you from a split bill. */
export type Iou = {
  id: number;
  name: string;
  amount: number;
  note: string;
  day: string;
  settled: boolean;
  /** True when the friend owes you; false when a friend paid and you owe them. */
  owesMe: boolean;
};

export type ThemePref = 'system' | 'light' | 'dark';
