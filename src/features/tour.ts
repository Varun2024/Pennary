import { router } from 'expo-router';
import { Platform } from 'react-native';

import { useStore } from '@/data/store';
import type { TipFacts, TipId } from '@/lib/tips';
import { useUi } from '@/ui/uiStore';

/** What the person already uses, read from the diary. Feeds the Home reminder and the feature guide. */
export function useTipFacts(): TipFacts {
  const settings = useStore((s) => s.settings);
  const expenses = useStore((s) => s.txs.length);
  const bills = useStore((s) => s.bills.length);
  const goals = useStore((s) => s.goals.length);
  const splits = useStore((s) => s.ious.length);
  const tagged = useStore((s) => s.txs.filter((tx) => tx.paidWith !== '').length);
  const limits = useStore((s) => s.categories.filter((category) => category.budget > 0).length);
  return {
    expenses,
    bills,
    goals,
    limits,
    splits,
    tagged,
    hasBudget: settings.budget > 0,
    hasIncome: settings.income > 0,
    remindersOn: settings.reminders,
    backupOn: settings.backupFolder !== '',
    lockOn: settings.lock,
    played: settings.gameBest > 0 || settings.guessBest > 0 || settings.gameLastDay !== '',
    canShare: Platform.OS === 'android',
  };
}

/** Takes the person to where a feature lives. Sharing and the widget start outside the app, so they open nothing. */
export function openFeature(id: TipId): void {
  const { openSheet } = useUi.getState();
  const open: Record<TipId, () => void> = {
    budget: () => openSheet({ kind: 'budget' }),
    income: () => openSheet({ kind: 'income' }),
    split: () => openSheet({ kind: 'expense' }),
    bills: () => router.navigate('/bills'),
    goals: () => router.navigate('/goals'),
    limits: () => router.navigate('/insights'),
    reminders: () => router.push('/settings'),
    backup: () => router.push('/settings'),
    lock: () => router.push('/settings'),
    import: () => router.push('/import'),
    recap: () => router.push('/recap'),
    games: () => router.push('/play'),
    tear: () => router.navigate('/bills'),
    paidWith: () => openSheet({ kind: 'expense' }),
    buy: () => openSheet({ kind: 'buy' }),
    calendar: () => router.push({ pathname: '/history', params: { view: 'calendar' } }),
    ring: () => undefined,
    share: () => undefined,
    widget: () => undefined,
  };
  open[id]();
}
