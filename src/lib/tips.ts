export type TipId = 'budget' | 'bills' | 'share' | 'limits' | 'goals' | 'income' | 'reminders' | 'backup' | 'lock';

export type Tip = { id: TipId; title: string; body: string; /** Button label; absent when there is nothing to open. */ action?: string };

export type TipFacts = {
  expenses: number;
  hasBudget: boolean;
  bills: number;
  goals: number;
  /** Categories with a monthly limit. */
  limits: number;
  hasIncome: boolean;
  remindersOn: boolean;
  backupOn: boolean;
  lockOn: boolean;
  /** Other apps can share a payment to Pennary (the installed Android app only). */
  canShare: boolean;
};

type Rule = Tip & { applies: (facts: TipFacts) => boolean };

// In the order they are offered. Each one stops applying once the feature is in use.
const RULES: Rule[] = [
  { id: 'budget', title: 'Set a monthly budget', body: 'Pennary will then show what you can spend each day, with your bills already held back.', action: 'Set budget', applies: (f) => !f.hasBudget },
  { id: 'bills', title: 'Track your bills', body: 'Add wifi, recharge or rent once. Pennary keeps the due dates and holds the money back.', action: 'Add a bill', applies: (f) => f.bills === 0 },
  { id: 'share', title: 'Log a UPI payment in two taps', body: 'In your payment app, share the receipt and pick Pennary. The amount is filled in for you.', applies: (f) => f.canShare },
  { id: 'limits', title: 'Put a limit on one category', body: 'Pick the category that runs away from you. Pennary warns you when it is nearly used up.', action: 'Open Insights', applies: (f) => f.hasBudget && f.limits === 0 },
  { id: 'goals', title: 'Saving for something?', body: 'Give it a name and a target, then add to it when you can.', action: 'Start a goal', applies: (f) => f.goals === 0 },
  { id: 'income', title: 'Add your monthly income', body: 'Insights will then show how much of it you kept.', action: 'Add income', applies: (f) => !f.hasIncome },
  { id: 'reminders', title: 'Get a nudge before a bill is due', body: 'Switch on bill reminders in Settings. They arrive at 9 in the morning.', action: 'Open Settings', applies: (f) => f.bills > 0 && !f.remindersOn },
  { id: 'backup', title: 'Keep a backup outside the app', body: 'Pick a folder in Settings and Pennary keeps a copy there, so reinstalling does not lose your records.', action: 'Open Settings', applies: (f) => !f.backupOn },
  { id: 'lock', title: 'Lock Pennary', body: 'Ask for your fingerprint or screen lock before the app opens.', action: 'Open Settings', applies: (f) => !f.lockOn },
];

/**
 * The one reminder to show on the home screen, or null. The budget reminder comes first and is
 * shown from day one; the rest wait until something has been logged. After one is marked "Got
 * it" nothing more is shown that day, so the reminders never arrive in a row.
 */
export function nextTip(facts: TipFacts, dismissed: ReadonlySet<string>, lastDismissedDay: string, today: string): Tip | null {
  if (lastDismissedDay === today) return null;
  const rule = RULES.find((r) => !dismissed.has(r.id) && r.applies(facts) && (r.id === 'budget' || facts.expenses > 0));
  if (!rule) return null;
  const { applies: _applies, ...tip } = rule;
  return tip;
}
