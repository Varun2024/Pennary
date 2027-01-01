import { AppState } from 'react-native';

import { useStore } from '@/data/store';
import { shortDate, todayKey, weekdayOf } from '@/lib/dates';
import { daySpend, safeToSpend } from '@/lib/insights';
import { formatRupees } from '@/lib/money';
import TodayWidget, { type TodayWidgetProps } from '@/widgets/TodayWidget';

function widgetProps(): TodayWidgetProps {
  const { txs, bills, settings } = useStore.getState();
  const today = todayKey();
  const spentToday = daySpend(txs, today);
  const asOf = `As of ${weekdayOf(today)}, ${shortDate(today)}`;
  const spent = `Spent today ${formatRupees(spentToday)}`;
  if (settings.budget <= 0) {
    return { label: 'Spent today', figure: formatRupees(spentToday), over: false, spent: 'Set a budget to see what is safe', asOf };
  }
  // Whole rupees, rounded down, the same as the app's headline figure.
  const left = Math.floor(safeToSpend(settings.budget, txs, bills, today, settings.budgetStart).leftToday / 100) * 100;
  return {
    label: left < 0 ? "Over today's limit by" : 'Safe to spend today',
    figure: formatRupees(Math.abs(left)),
    over: left < 0,
    spent,
    asOf,
  };
}

function push(): void {
  if (useStore.getState().status !== 'ready') return;
  try {
    TodayWidget.updateSnapshot(widgetProps());
  } catch {
    // A missing or unsupported widget host must never disturb the app itself.
  }
}

/**
 * Keeps the home-screen widget showing current figures: whenever the data changes, and each
 * time the app comes to the front (so a new day's figure replaces yesterday's).
 */
export function startWidgetSync(): () => void {
  push();
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.txs !== previous.txs || state.bills !== previous.bills || state.settings.budget !== previous.settings.budget || state.status !== previous.status) push();
  });
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') push();
  });
  return () => {
    unsubscribe();
    appState.remove();
  };
}
