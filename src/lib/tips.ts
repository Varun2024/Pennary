export type TipId =
  | 'budget' | 'bills' | 'share' | 'limits' | 'goals' | 'income' | 'reminders' | 'backup' | 'lock'
  | 'import' | 'split' | 'recap' | 'games' | 'widget' | 'tear' | 'paidWith' | 'buy' | 'ring' | 'calendar';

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
  /** Expenses tagged with how they were paid. */
  tagged: number;
  /** Expenses split with friends. */
  splits: number;
  /** Either minigame has been played. */
  played: boolean;
  /** The installed Android app: other apps can share a payment to it, and it has a home screen widget. */
  canShare: boolean;
};

/** A feature as the guide lists it. `inUse` is null where Pennary cannot tell. */
export type TourItem = Tip & { inUse: boolean | null };

// `applies`: worth a reminder now. `inUse`: the person already uses it; absent where that cannot be known.
type Rule = Tip & { applies: (facts: TipFacts) => boolean; inUse?: (facts: TipFacts) => boolean; androidOnly?: boolean };

// One list for both the daily reminder on Home and the feature guide, in the order they are offered.
const RULES: Rule[] = [
  { id: 'budget', title: 'Set a monthly budget', body: 'Pennary will then show what you can spend each day, with your bills already held back.', action: 'Set budget', applies: (f) => !f.hasBudget, inUse: (f) => f.hasBudget },
  { id: 'bills', title: 'Track your bills', body: 'Add wifi, recharge or rent once. Pennary keeps the due dates and holds the money back.', action: 'Add a bill', applies: (f) => f.bills === 0, inUse: (f) => f.bills > 0 },
  { id: 'tear', title: 'Tear a bill off when you pay it', body: 'In Bills, drag the lower part of a bill to the right. It tears along the dotted line and the payment is logged.', action: 'Open Bills', applies: (f) => f.bills > 0 },
  { id: 'share', title: 'Log a UPI payment in two taps', body: 'In your payment app, share the receipt and pick Pennary. The amount is filled in for you.', applies: () => true, androidOnly: true },
  { id: 'paidWith', title: 'Note how you paid', body: 'While adding an expense, tap "Paid with?" to step through UPI, cash and card. Pennary remembers your choice and totals each one in Insights.', action: 'Add an expense', applies: (f) => f.expenses > 0 && f.tagged === 0, inUse: (f) => f.tagged > 0 },
  { id: 'buy', title: 'Check a price before you buy', body: 'Tap "Thinking of buying something?" on Today and type the price. Penn says what it does to the rest of your month.', action: 'Try a price', applies: (f) => f.hasBudget },
  { id: 'ring', title: 'The ring on the lime button', body: 'It fills as you use up today\'s limit and turns red when you go past it. Penn ducks behind the card when there is bad news.', applies: (f) => f.hasBudget },
  { id: 'limits', title: 'Put a limit on one category', body: 'Pick the category that runs away from you. Pennary warns you when it is nearly used up.', action: 'Open Insights', applies: (f) => f.hasBudget && f.limits === 0, inUse: (f) => f.limits > 0 },
  { id: 'goals', title: 'Saving for something?', body: 'Give it a name and a target, then add to it when you can.', action: 'Start a goal', applies: (f) => f.goals === 0, inUse: (f) => f.goals > 0 },
  { id: 'split', title: 'Split a bill with friends', body: 'When you pay for the table, choose "Split with friends" while adding it. Pennary logs only your share and remembers who owes you.', action: 'Add an expense', applies: (f) => f.splits === 0, inUse: (f) => f.splits > 0 },
  { id: 'income', title: 'Add your monthly income', body: 'Insights will then show how much of it you kept.', action: 'Add income', applies: (f) => !f.hasIncome, inUse: (f) => f.hasIncome },
  { id: 'import', title: 'Catch what you missed', body: 'Import a bank statement as PDF, Excel or CSV. Pennary offers only the payments you have not logged.', action: 'Import a statement', applies: (f) => f.expenses >= 5 },
  { id: 'calendar', title: 'See your month as a calendar', body: 'In All expenses, switch to Calendar. Darker days cost more; tap a day to see what you spent.', action: 'Open the calendar', applies: (f) => f.expenses >= 3 },
  { id: 'reminders', title: 'Get a nudge before a bill is due', body: 'Switch on bill reminders in Settings. They arrive at 9 in the morning.', action: 'Open Settings', applies: (f) => f.bills > 0 && !f.remindersOn, inUse: (f) => f.remindersOn },
  { id: 'backup', title: 'Keep a backup outside the app', body: 'Pick a folder in Settings and Pennary keeps a copy there, so reinstalling does not lose your records.', action: 'Open Settings', applies: (f) => !f.backupOn, inUse: (f) => f.backupOn },
  { id: 'widget', title: 'See today without opening the app', body: 'Long-press your phone\'s home screen, choose Widgets and pick Pennary.', applies: () => true, androidOnly: true },
  { id: 'recap', title: 'Look back at your month', body: 'The recap walks through where the month went, a page at a time.', action: 'Open the recap', applies: (f) => f.expenses >= 10 },
  { id: 'games', title: 'Test what you know about your spending', body: 'Two short games, Higher or lower and Near enough, built from your own numbers.', action: 'Play', applies: (f) => !f.played, inUse: (f) => f.played },
  { id: 'lock', title: 'Lock Pennary', body: 'Ask for your fingerprint or screen lock before the app opens.', action: 'Open Settings', applies: (f) => !f.lockOn, inUse: (f) => f.lockOn },
];

const available = (rule: Rule, facts: TipFacts): boolean => !rule.androidOnly || facts.canShare;
const asTip = ({ id, title, body, action }: Rule): Tip => (action ? { id, title, body, action } : { id, title, body });

/** Every feature this phone can use, for the guide, each marked in use or not where that can be known. */
export function featureTour(facts: TipFacts): TourItem[] {
  return RULES.filter((rule) => available(rule, facts)).map((rule) => ({ ...asTip(rule), inUse: rule.inUse ? rule.inUse(facts) : null }));
}

/**
 * The one reminder to show on the home screen, or null. The budget reminder comes first and is
 * shown from day one; the rest wait until something has been logged. After one is marked "Got
 * it" nothing more is shown that day, so the reminders never arrive in a row.
 */
export function nextTip(facts: TipFacts, dismissed: ReadonlySet<string>, lastDismissedDay: string, today: string): Tip | null {
  if (lastDismissedDay === today) return null;
  const rule = RULES.find((r) => !dismissed.has(r.id) && available(r, facts) && r.applies(facts) && (r.id === 'budget' || facts.expenses > 0));
  return rule ? asTip(rule) : null;
}
