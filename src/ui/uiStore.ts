import { create } from 'zustand';

import { describeError } from '@/data/store';
import type { Bill, Goal, PayMethod, Tx } from '@/lib/types';

/** Values to start the add-expense sheet with. `smsId` names the message or notification it came from, or is empty for shared text and links. */
export type ExpensePrefill = {
  amount: number;
  note: string;
  day: string;
  smsId: string;
  categoryId?: number | null;
  /** A second reading of the amount from a receipt image, offered as a one-tap switch. */
  altAmount?: number;
  /** Set when the way it was paid is already known, as after paying by UPI from Pennary. */
  paidWith?: PayMethod;
};

export type SheetState =
  | { kind: 'expense'; tx?: Tx; prefill?: ExpensePrefill }
  | { kind: 'bill'; bill?: Bill }
  | { kind: 'goal'; goal?: Goal }
  | { kind: 'goalEntry'; goalId: number }
  | { kind: 'budget' }
  | { kind: 'buy' }
  | { kind: 'income' }
  | { kind: 'category' }
  | { kind: 'categoryBudget'; categoryId: number };

/** What the save confirmation repeats back: the thing just recorded. */
export type SavedSlip = { id: number; heading: string; title: string; caption: string; amount: number; icon: string; color: string };

type Notice = { id: number; text: string; tone: 'info' | 'bad' };

type UiState = {
  sheet: SheetState | null;
  notice: Notice | null;
  /** The app lock is covering the screen. */
  saved: SavedSlip | null;
  celebrate: (slip: Omit<SavedSlip, 'id'>) => void;
  clearSaved: (id: number) => void;
  /** Why the last automatic backup failed, until one succeeds. Shown in Settings. */
  backupError: string | null;
  setBackupError: (text: string | null) => void;
  locked: boolean;
  setLocked: (locked: boolean) => void;
  openSheet: (sheet: SheetState) => void;
  closeSheet: () => void;
  notify: (text: string, tone?: Notice['tone']) => void;
  clearNotice: (id: number) => void;
};

let noticeId = 0;

export const useUi = create<UiState>((set) => ({
  sheet: null,
  notice: null,
  saved: null,
  celebrate: (slip) => set({ saved: { ...slip, id: ++noticeId } }),
  clearSaved: (id) => set((s) => (s.saved?.id === id ? { saved: null } : s)),
  backupError: null,
  setBackupError: (backupError) => set({ backupError }),
  locked: false,
  setLocked: (locked) => set({ locked }),
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  notify: (text, tone = 'info') => set({ notice: { id: ++noticeId, text, tone } }),
  clearNotice: (id) => set((s) => (s.notice?.id === id ? { notice: null } : s)),
}));

/** Runs a store action from a button outside a sheet, surfacing any failure as a notice. */
export async function attempt(action: () => Promise<unknown>, done?: string): Promise<boolean> {
  try {
    await action();
    if (done) useUi.getState().notify(done);
    return true;
  } catch (error: unknown) {
    useUi.getState().notify(describeError(error), 'bad');
    return false;
  }
}
