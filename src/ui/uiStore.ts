import { create } from 'zustand';

import { describeError } from '@/data/store';
import type { Tx } from '@/lib/types';

export type SheetState =
  | { kind: 'expense'; tx?: Tx }
  | { kind: 'bill' }
  | { kind: 'goal' }
  | { kind: 'goalEntry'; goalId: number }
  | { kind: 'budget' }
  | { kind: 'category' }
  | { kind: 'categoryBudget'; categoryId: number };

type Notice = { id: number; text: string; tone: 'info' | 'bad' };

type UiState = {
  sheet: SheetState | null;
  notice: Notice | null;
  /** The app lock is covering the screen. */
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
