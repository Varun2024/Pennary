/** Amounts are integer paise everywhere. Days are local 'YYYY-MM-DD' keys. */

export type Category = {
  id: number;
  name: string;
  icon: string;
  color: string;
  archived: boolean;
};

export type Tx = {
  id: number;
  amount: number;
  categoryId: number;
  note: string;
  day: string;
  createdAt: number;
  billId: number | null;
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

export type ThemePref = 'system' | 'light' | 'dark';
