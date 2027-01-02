import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeError, useStore } from '@/data/store';
import { buyCheck, WORK_DAYS, WORK_HOURS, workTime } from '@/lib/afford';
import { cycleLabel, dueToRestore } from '@/lib/bills';
import { categoryLimits, limitFor } from '@/lib/budgets';
import { addDays, cycleOf, cycleRange, relativeDay, shortDate, todayKey } from '@/lib/dates';
import { safeToSpend } from '@/lib/insights';
import type { Mood } from '@/lib/mascot';
import { formatINR, formatRupees, keypadToPaise, paiseToKeypad } from '@/lib/money';
import { PAY_METHODS, payLabel } from '@/lib/pay';
import { listNames, parseFriends, parseRupees, splitShares, type Shares } from '@/lib/split';
import type { Bill, BillUnit, Category, Goal, PayMethod, Tx } from '@/lib/types';
import { CATEGORY_COLORS, space } from '@/theme/tokens';
import { Button, Chip, Field, InlineError } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useUi, type ExpensePrefill } from '@/ui/uiStore';

import { AmountPad, CategoryPicker, DayStepper, StartDayStepper, LookPicker } from './parts';

/** Saves from inside a sheet: errors stay next to the button, success closes and confirms. */
function useSubmit(close: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** `onSaved` replaces the plain notice, for saves that earn the full confirmation. */
  const submit = async (action: () => Promise<unknown>, done: string, onSaved?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (onSaved) onSaved();
      else useUi.getState().notify(done);
      close();
    } catch (failure: unknown) {
      setError(describeError(failure));
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

function useActiveCategories() {
  const categories = useStore((s) => s.categories);
  return categories.filter((c) => !c.archived);
}

interface CategoryFormProps {
  onSaved: (id: number) => void;
  onCancel?: () => void;
  cancelLabel?: string;
  /** Given when changing a category that already exists. */
  existing?: Category;
}

function CategoryForm({ onSaved, onCancel, cancelLabel, existing }: CategoryFormProps) {
  const addCategory = useStore((s) => s.addCategory);
  const updateCategory = useStore((s) => s.updateCategory);
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? 'dots');
  const [color, setColor] = useState<string>(existing?.color ?? CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (existing) {
        await updateCategory(existing.id, name, icon, color);
        onSaved(existing.id);
      } else {
        onSaved(await addCategory(name, icon, color));
      }
    } catch (failure: unknown) {
      setError(describeError(failure));
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <Field
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        placeholder="Pets, Chai, Petrol" maxLength={32} autoFocus={!existing} />
      <LookPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <InlineError text={error} />
      <Button label={existing ? 'Save category' : 'Add category'} disabled={busy} onPress={save} />
      {onCancel ? <Button label={cancelLabel ?? 'Back to expense'} kind="quiet" onPress={onCancel} /> : null}
    </View>
  );
}

/** The paid-with chip steps through these in order: not set, then each way of paying. */
const PAY_STEPS: readonly PayMethod[] = ['', ...PAY_METHODS];

function ExpenseSheet({ tx, prefill, onClosed }: { tx?: Tx; prefill?: ExpensePrefill; onClosed: () => void }) {
  const markSmsSeen = useStore((s) => s.markSmsSeen);
  const categories = useActiveCategories();
  const addTx = useStore((s) => s.addTx);
  const updateTx = useStore((s) => s.updateTx);
  const deleteTx = useStore((s) => s.deleteTx);
  const allTxs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const today = todayKey();

  const [amount, setAmount] = useState(tx ? paiseToKeypad(tx.amount) : prefill ? paiseToKeypad(prefill.amount) : '');
  const [categoryId, setCategoryId] = useState<number | null>(tx?.categoryId ?? prefill?.categoryId ?? categories[0]?.id ?? null);
  const [day, setDay] = useState(tx?.day ?? prefill?.day ?? today);
  const [note, setNote] = useState(tx?.note ?? prefill?.note ?? '');
  const [addingCategory, setAddingCategory] = useState(false);
  // The other reading of a receipt's amount, where the rupee sign may have been read as a 7.
  const [otherAmount, setOtherAmount] = useState(prefill?.altAmount ?? 0);
  const [splitting, setSplitting] = useState(false);
  const [friendsText, setFriendsText] = useState('');
  const [friendPaid, setFriendPaid] = useState(false);
  const [payer, setPayer] = useState('');
  const [myShareText, setMyShareText] = useState('');
  const addOwedTx = useStore((s) => s.addOwedTx);
  const rememberPaidWith = useStore((s) => s.rememberPaidWith);
  // A new expense starts with the tag used last time, so a habitual payer never has to tap it.
  const lastPaidWith = useStore((s) => s.settings.paidWith);
  const [paidWith, setPaidWith] = useState(tx ? tx.paidWith : prefill?.paidWith ?? lastPaidWith);
  const addSplitTx = useStore((s) => s.addSplitTx);

  const paise = keypadToPaise(amount);
  const friends = splitting && !friendPaid ? parseFriends(friendsText) : [];
  // An own share typed by the person; undefined means split equally.
  const typedShare = myShareText.trim() === '' ? undefined : parseRupees(myShareText);
  const owing = splitting && friendPaid;
  // Your share once the bill is split, or null while the split is not yet possible.
  let shares: Shares | null = null;
  if (friends.length > 0 && paise > 0) {
    try {
      shares = typedShare === null ? null : splitShares(paise, friends.length, typedShare);
    } catch {
      shares = null;
    }
  }
  const logged = shares ? shares.mine : paise;
  const picked = categories.find((c) => c.id === categoryId);
  const celebrate = useUi((s) => s.celebrate);
  const income = useStore((s) => s.settings.income);
  const dismissTip = useStore((s) => s.dismissTip);
  const tipDay = useStore((s) => s.settings.tipDay);
  const paidKnown = useStore((s) => s.settings.dismissedTips.includes('paidWith'));
  // One chip that steps through the choices, so the tag adds no height above the keypad.
  const paidChip = (
    <Chip
      label={paidWith === '' ? 'Paid with?' : `Paid with ${payLabel(paidWith)}`}
      selected={paidWith !== ''}
      onPress={() => {
        setPaidWith(PAY_STEPS[(PAY_STEPS.indexOf(paidWith) + 1) % PAY_STEPS.length] ?? '');
        // Tapped once, the chip has explained itself.
        if (!paidKnown) void dismissTip('paidWith', tipDay).catch(() => undefined);
      }}
    />
  );

  return (
    <Sheet title={addingCategory ? 'New category' : tx ? 'Edit expense' : 'Add expense'} onClosed={onClosed}>
      {(close) =>
        addingCategory ? (
          <CategoryForm
            onCancel={() => setAddingCategory(false)}
            onSaved={(id) => {
              setCategoryId(id);
              setAddingCategory(false);
            }}
          />
        ) : (
          <ExpenseForm
            close={close}
            amount={amount}
            setAmount={setAmount}
            footer={{
              label: tx ? 'Save changes' : shares ? `Save your share ${formatINR(shares.mine)}` : paise > 0 ? `Save ${formatINR(paise)}` : 'Save expense',
              save: () => {
                const input = { amount: paise, categoryId: categoryId ?? -1, note, day, paidWith };
                if (tx) return updateTx(tx.id, input);
                if (owing) return addOwedTx(input, payer);
                if (!splitting) return addTx(input);
                if (typedShare === null) throw new Error('Enter your share as a plain amount, such as 150 or 150.50.');
                return addSplitTx(input, friends, typedShare);
              },
              done: tx ? 'Expense updated' : 'Expense saved',
              onSaved: tx || !picked
                ? undefined
                : () => {
                    // The bank message this came from is now handled and must not be offered again.
                    if (prefill && prefill.smsId !== '') void markSmsSeen(prefill.smsId).catch(() => undefined);
                    // Only a convenience for the next expense, so a failure here must not look like a failed save.
                    void rememberPaidWith(paidWith).catch(() => undefined);
                    celebrate({
                      heading: 'Logged',
                      title: note.trim() === '' ? picked.name : note.trim(),
                      caption: owing
                        ? `Your share · you owe ${payer.trim()}`
                        : shares
                          ? `Your share · split with ${listNames(friends)}`
                          : [picked.name, relativeDay(day, today), workTime(logged, income)].filter((part) => part !== null).join(' · '),
                      amount: logged,
                      icon: picked.icon,
                      color: picked.color,
                    });
                  },
              remove: tx ? () => deleteTx(tx.id) : undefined,
              removed: tx && dueToRestore(tx, allTxs, bills) !== null ? 'Payment deleted. The bill is due again.' : undefined,
            }}
          >
            <CategoryPicker categories={categories} selectedId={categoryId} onSelect={setCategoryId} onNew={() => setAddingCategory(true)} />
            {otherAmount > 0 ? (
              <View style={{ gap: space.xs }}>
                <Text variant="label" accessibilityLiveRegion="polite">The rupee sign in the image was unclear, so check the amount.</Text>
                <View style={styles.wrap}>
                  <Chip
                    label={`It was ${formatINR(otherAmount)}`}
                    selected={false}
                    onPress={() => {
                      setOtherAmount(paise);
                      setAmount(paiseToKeypad(otherAmount));
                    }}
                  />
                </View>
              </View>
            ) : null}
            <LimitNote categoryId={categoryId} day={day} />
            <DayStepper day={day} today={today} onChange={setDay} max={today} />
            <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="What was it for?" maxLength={80} />
            {tx ? <View style={styles.wrap}>{paidChip}</View> : (
              <View style={{ gap: space.sm }}>
                <View style={styles.wrap}>
                  {paidChip}
                  <Chip label="Split with friends" selected={splitting} onPress={() => setSplitting(!splitting)} />
                </View>
                {paidKnown ? null : <Text variant="caption" color="inkSoft">Tap &quot;Paid with?&quot; to mark it as UPI, cash or card. Pennary remembers your choice.</Text>}
                {splitting ? (
                  <View style={styles.wrap}>
                    <Chip label="I paid" selected={!friendPaid} onPress={() => setFriendPaid(false)} />
                    <Chip label="A friend paid" selected={friendPaid} onPress={() => setFriendPaid(true)} />
                  </View>
                ) : null}
                {owing ? (
                  <>
                    <Field label="Who paid?" value={payer} onChangeText={setPayer} placeholder="Asha" maxLength={24} autoCapitalize="words" />
                    <Text variant="label" color="inkSoft">
                      Enter only your share. It is logged as your spending, and Bills will remind you that you owe it.
                    </Text>
                  </>
                ) : splitting ? (
                  <>
                    <Field
                      label="Who with? Separate names with commas"
                      value={friendsText}
                      onChangeText={setFriendsText}
                      placeholder="Asha, Ravi"
                      maxLength={200}
                      autoCapitalize="words"
                    />
                    <Field
                      label="Your share in rupees (leave empty to split equally)"
                      value={myShareText}
                      onChangeText={setMyShareText}
                      placeholder="150"
                      maxLength={10}
                      keyboardType="decimal-pad"
                    />
                    <Text variant="label" color={typedShare === null ? 'bad' : 'inkSoft'} accessibilityLiveRegion="polite">
                      {typedShare === null
                        ? 'Your share should be a plain amount, such as 150 or 150.50.'
                        : shares
                        ? `Enter the whole bill. Your share is ${formatINR(shares.mine)}; ${listNames(friends)} ${friends.length === 1 ? 'owes' : 'each owe'} you ${formatINR(shares.each)}.`
                        : 'Enter the whole bill and at least one name. Only your share is logged as your spending.'}
                    </Text>
                  </>
                ) : null}
              </View>
            )}
          </ExpenseForm>
        )
      }
    </Sheet>
  );
}

interface ExpenseFormProps {
  close: () => void;
  amount: string;
  setAmount: (text: string) => void;
  children: ReactNode;
  /** Rendered under the save button, for rare actions that should not sit above the keypad. */
  after?: ReactNode;
  footer: { label: string; save: () => Promise<unknown>; done: string; remove?: () => Promise<unknown>; removed?: string; removeLabel?: string; onSaved?: () => void };
}

function ExpenseForm({ close, amount, setAmount, children, after, footer }: ExpenseFormProps) {
  const { error, busy, submit } = useSubmit(close);
  return (
    <View style={styles.form}>
      {children}
      <AmountPad text={amount} onChange={setAmount} />
      <InlineError text={error} />
      <Button label={footer.label} disabled={busy} onPress={() => submit(footer.save, footer.done, footer.onSaved)} />
      {footer.remove ? (
        <Button label={footer.removeLabel ?? 'Delete expense'} kind="danger" disabled={busy} onPress={() => submit(footer.remove!, footer.removed ?? 'Expense deleted')} />
      ) : null}
      {after}
    </View>
  );
}

const CYCLES: readonly { every: number; unit: BillUnit }[] = [
  { every: 1, unit: 'month' },
  { every: 28, unit: 'day' },
  { every: 84, unit: 'day' },
  { every: 3, unit: 'month' },
  { every: 12, unit: 'month' },
];

function BillSheet({ bill, onClosed }: { bill?: Bill; onClosed: () => void }) {
  const categories = useActiveCategories();
  const addBill = useStore((s) => s.addBill);
  const updateBill = useStore((s) => s.updateBill);
  const today = todayKey();
  const fallback = categories.find((c) => c.name === 'Bills') ?? categories[0];

  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState(bill ? paiseToKeypad(bill.amount) : '');
  const [categoryId, setCategoryId] = useState<number | null>(bill?.categoryId ?? fallback?.id ?? null);
  const [cycle, setCycle] = useState(() => Math.max(0, CYCLES.findIndex((c) => c.every === bill?.every && c.unit === bill?.unit)));
  const [nextDue, setNextDue] = useState(bill?.nextDue ?? today);

  return (
    <Sheet title={bill ? 'Edit bill' : 'Add a bill'} onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: bill ? 'Save changes' : 'Track this bill',
            done: bill ? 'Bill updated' : 'Bill added',
            save: () => {
              const picked = CYCLES[cycle] ?? CYCLES[0]!;
              const input = { name, amount: keypadToPaise(amount), categoryId: categoryId ?? -1, ...picked, nextDue };
              return bill ? updateBill(bill.id, input) : addBill(input);
            },
          }}
        >
          <Field label="Bill name" value={name} onChangeText={setName} placeholder="Wifi, Gym, Mobile recharge" maxLength={32} />
          <CategoryPicker categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
          <View style={{ gap: space.xs }}>
            <Text variant="label" color="inkSoft">Repeats</Text>
            <View style={styles.wrap}>
              {CYCLES.map((option, index) => (
                <Chip key={`${option.every}${option.unit}`} label={cycleLabel(option.every, option.unit)} selected={index === cycle} onPress={() => setCycle(index)} />
              ))}
            </View>
          </View>
          <View style={{ gap: space.xs }}>
            <Text variant="label" color="inkSoft">Next due</Text>
            <DayStepper day={nextDue} today={today} onChange={setNextDue} min={addDays(today, -31)} max={addDays(today, 366)} />
          </View>
        </ExpenseForm>
      )}
    </Sheet>
  );
}

function GoalSheet({ goal, onClosed }: { goal?: Goal; onClosed: () => void }) {
  const addGoal = useStore((s) => s.addGoal);
  const updateGoal = useStore((s) => s.updateGoal);
  const [name, setName] = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal ? paiseToKeypad(goal.target) : '');
  const [icon, setIcon] = useState(goal?.icon ?? 'flag');

  return (
    <Sheet title={goal ? 'Edit goal' : 'New savings goal'} onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: goal ? 'Save changes' : 'Start saving',
            done: goal ? 'Goal updated' : 'Goal created',
            save: () => (goal ? updateGoal(goal.id, name, keypadToPaise(amount), icon) : addGoal(name, keypadToPaise(amount), icon)),
          }}
        >
          <Field label="What are you saving for?" value={name} onChangeText={setName} placeholder="Emergency fund, New phone" maxLength={32} />
          <LookPicker icon={icon} color={CATEGORY_COLORS[2]} onIcon={setIcon} />
          <Text variant="label" color="inkSoft">Target amount</Text>
        </ExpenseForm>
      )}
    </Sheet>
  );
}

function GoalEntrySheet({ goalId, onClosed }: { goalId: number; onClosed: () => void }) {
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId));
  const addGoalEntry = useStore((s) => s.addGoalEntry);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const [amount, setAmount] = useState('');
  const [takingOut, setTakingOut] = useState(false);

  return (
    <Sheet title={goal?.name ?? 'Goal'} onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          after={
            <>
              {goal ? <Button label="Rename or change the target" kind="quiet" onPress={() => useUi.getState().openSheet({ kind: 'goal', goal })} /> : null}
              <DeleteGoal onDelete={() => deleteGoal(goalId)} close={close} />
            </>
          }
          footer={{
            label: takingOut ? 'Take out' : 'Add to goal',
            done: takingOut ? 'Money taken out' : 'Saved. Nice.',
            save: () => addGoalEntry(goalId, keypadToPaise(amount) * (takingOut ? -1 : 1)),
            remove: undefined,
          }}
        >
          <View style={styles.wrap}>
            <Chip label="Add money" selected={!takingOut} onPress={() => setTakingOut(false)} />
            <Chip label="Take out" selected={takingOut} onPress={() => setTakingOut(true)} />
          </View>
        </ExpenseForm>
      )}
    </Sheet>
  );
}

/** Deleting a goal throws away its history, so it asks twice. */
function DeleteGoal({ onDelete, close }: { onDelete: () => Promise<void>; close: () => void }) {
  const [armed, setArmed] = useState(false);
  const { error, submit } = useSubmit(close);
  return (
    <View style={{ gap: space.xs }}>
      <Button
        label={armed ? 'Tap again to delete this goal and its history' : 'Delete goal'}
        kind="danger"
        style={{ minHeight: 44 }}
        onPress={() => (armed ? submit(onDelete, 'Goal deleted') : setArmed(true))}
      />
      <InlineError text={error} />
    </View>
  );
}

function BudgetSheet({ onClosed }: { onClosed: () => void }) {
  const budget = useStore((s) => s.settings.budget);
  const setBudget = useStore((s) => s.setBudget);
  const savedStart = useStore((s) => s.settings.budgetStart);
  const setBudgetStart = useStore((s) => s.setBudgetStart);
  const [amount, setAmount] = useState(paiseToKeypad(budget));
  const [start, setStart] = useState(savedStart);
  const range = cycleRange(cycleOf(todayKey(), start), start);

  return (
    <Sheet title="Monthly budget" onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: budget > 0 && keypadToPaise(amount) === 0 ? 'Remove budget' : 'Set budget',
            done: keypadToPaise(amount) === 0 ? 'Budget removed' : 'Budget set',
            save: async () => {
              if (keypadToPaise(amount) === 0 && budget === 0) throw new Error('Type an amount above ₹0.');
              await setBudget(keypadToPaise(amount));
              if (start !== savedStart) await setBudgetStart(start);
            },
            remove: undefined,
          }}
        >
          <Text color="inkSoft">
            Everything you plan to spend in a month, bills included. Pennary holds back your unpaid bills, then splits the rest across the days left.
          </Text>
          <StartDayStepper day={start} onChange={setStart} />
          <Text variant="label" color="inkSoft" accessibilityLiveRegion="polite">
            Pick the day your money comes in. This budget month runs {shortDate(range.start)} to {shortDate(range.end)}.
          </Text>
        </ExpenseForm>
      )}
    </Sheet>
  );
}

/**
 * A price tried against the budget before buying. Nothing is saved here: it only answers, and
 * offers to carry the amount into the add-expense sheet if the person goes ahead.
 */
function BuySheet({ onClosed }: { onClosed: () => void }) {
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const settings = useStore((s) => s.settings);
  const openSheet = useUi((s) => s.openSheet);
  const [amount, setAmount] = useState('');
  const today = todayKey();
  const price = keypadToPaise(amount);
  const hasBudget = settings.budget > 0;
  const check = hasBudget && price > 0 ? buyCheck(safeToSpend(settings.budget, txs, bills, today, settings.budgetStart), price) : null;
  const time = workTime(price, settings.income);

  let mood: Mood = 'calm';
  let title = hasBudget ? 'Type the price.' : 'Set a monthly budget first.';
  let body = hasBudget ? 'Penn will say what it does to today and to the rest of your month.' : 'Then Penn can say what a price does to the rest of your month.';
  if (check?.kind === 'fits') {
    mood = 'happy';
    title = 'It fits today.';
    body = `You would still have ${formatRupees(check.leftTodayAfter)} safe to spend today.`;
  } else if (check?.kind === 'stretch') {
    title = `${formatRupees(Math.ceil(check.overToday / 100) * 100)} over today's limit.`;
    body = `It fits the month. The other ${check.otherDays} ${check.otherDays === 1 ? 'day' : 'days'} would get ${formatRupees(check.dailyAfter)} a day, down from ${formatRupees(check.dailyBefore)}.`;
  } else if (check?.kind === 'over') {
    mood = 'worried';
    title = `This takes the month ${formatRupees(Math.ceil(check.overBy / 100) * 100)} over budget.`;
    body = 'That is after holding back your unpaid bills.';
  }

  return (
    <Sheet title="Should I buy it?" onClosed={onClosed}>
      {() => (
        <View style={styles.form}>
          <View style={styles.verdict} accessibilityLiveRegion="polite">
            <Mascot mood={mood} size={52} interactive={false} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{title}</Text>
              <Text color="inkSoft">{body}</Text>
              {time ? <Text color="inkSoft">That is {time}.</Text> : null}
            </View>
          </View>
          <AmountPad text={amount} onChange={setAmount} />
          {time ? (
            <Text variant="caption" color="inkSoft" center>Work time counts {WORK_DAYS} working days of {WORK_HOURS} hours a month.</Text>
          ) : settings.income === 0 && hasBudget ? (
            <Button label="Add my income to see prices as hours of work" kind="quiet" onPress={() => openSheet({ kind: 'income' })} />
          ) : null}
          {hasBudget ? (
            <Button
              label="I bought it. Log it"
              kind="quiet"
              disabled={price === 0}
              onPress={() => openSheet({ kind: 'expense', prefill: { amount: price, note: '', day: today, smsId: '' } })}
            />
          ) : (
            <Button label="Set my monthly budget" onPress={() => openSheet({ kind: 'budget' })} />
          )}
        </View>
      )}
    </Sheet>
  );
}

function IncomeSheet({ onClosed }: { onClosed: () => void }) {
  const income = useStore((s) => s.settings.income);
  const setIncome = useStore((s) => s.setIncome);
  const [amount, setAmount] = useState(paiseToKeypad(income));

  return (
    <Sheet title="Monthly income" onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: 'Set income',
            done: 'Income set',
            save: async () => {
              if (keypadToPaise(amount) === 0) throw new Error(income > 0 ? 'Type an amount above ₹0, or use "Remove income" below.' : 'Type an amount above ₹0.');
              await setIncome(keypadToPaise(amount));
            },
            remove: income > 0 ? () => setIncome(0) : undefined,
            removeLabel: 'Remove income',
            removed: 'Income removed',
          }}
        >
          <Text color="inkSoft">
            What comes in each month after tax. Insights uses it to show how much of your income you kept. It stays on this phone.
          </Text>
        </ExpenseForm>
      )}
    </Sheet>
  );
}

function CategoryBudgetSheet({ categoryId, onClosed }: { categoryId: number; onClosed: () => void }) {
  const category = useStore((s) => s.categories.find((c) => c.id === categoryId));
  const setCategoryBudget = useStore((s) => s.setCategoryBudget);
  const [amount, setAmount] = useState(paiseToKeypad(category?.budget ?? 0));
  const hasLimit = (category?.budget ?? 0) > 0;
  const [editing, setEditing] = useState(false);

  return (
    <Sheet title={editing ? 'Edit category' : `${category?.name ?? 'Category'} limit`} onClosed={onClosed}>
      {(close) =>
        editing && category ? (
          <CategoryForm
            existing={category}
            cancelLabel="Back to the limit"
            onCancel={() => setEditing(false)}
            onSaved={() => {
              useUi.getState().notify('Category updated');
              setEditing(false);
            }}
          />
        ) : (
        <ExpenseForm
          after={<Button label="Rename or change icon and colour" kind="quiet" onPress={() => setEditing(true)} />}
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: 'Set monthly limit',
            done: 'Limit set',
            save: async () => {
              const paise = keypadToPaise(amount);
              if (paise === 0) throw new Error('Enter an amount above ₹0.');
              await setCategoryBudget(categoryId, paise);
            },
            remove: hasLimit ? () => setCategoryBudget(categoryId, 0) : undefined,
            removeLabel: 'Remove limit',
            removed: 'Limit removed',
          }}
        >
          <Text color="inkSoft">
            The most you want to spend on this category in a month. Penn warns you when four fifths of it is gone, and again if you pass it.
          </Text>
        </ExpenseForm>
        )
      }
    </Sheet>
  );
}

/** Under the category picker: what is left of the chosen category's limit in the month being logged to. */
function LimitNote({ categoryId, day }: { categoryId: number | null; day: string }) {
  const categories = useStore((s) => s.categories);
  const txs = useStore((s) => s.txs);
  const start = useStore((s) => s.settings.budgetStart);
  const limit = limitFor(categoryLimits(categories, txs, cycleOf(day, start), start), categoryId);
  if (!limit) return null;
  return (
    <Text variant="label" color={limit.state === 'ok' ? 'inkSoft' : 'bad'} accessibilityLiveRegion="polite">
      {limit.left >= 0
        ? `${limit.name}: ${formatINR(limit.left)} left of this month's ${formatINR(limit.budget)} limit`
        : `${limit.name}: ${formatINR(-limit.left)} past this month's ${formatINR(limit.budget)} limit`}
    </Text>
  );
}

function CategorySheet({ onClosed }: { onClosed: () => void }) {
  return (
    <Sheet title="New category" onClosed={onClosed}>
      {(close) => (
        <CategoryForm
          onSaved={() => {
            useUi.getState().notify('Category added');
            close();
          }}
        />
      )}
    </Sheet>
  );
}

/** Mounted once at the root, above every screen and the tab bar. */
export function SheetHost() {
  const sheet = useUi((s) => s.sheet);
  const closeSheet = useUi((s) => s.closeSheet);
  if (!sheet) return null;
  switch (sheet.kind) {
    case 'expense':
      return <ExpenseSheet key={sheet.tx?.id ?? sheet.prefill?.smsId ?? 'new'} tx={sheet.tx} prefill={sheet.prefill} onClosed={closeSheet} />;
    case 'bill':
      return <BillSheet key={sheet.bill?.id ?? 'new'} bill={sheet.bill} onClosed={closeSheet} />;
    case 'goal':
      return <GoalSheet key={sheet.goal?.id ?? 'new'} goal={sheet.goal} onClosed={closeSheet} />;
    case 'goalEntry':
      return <GoalEntrySheet goalId={sheet.goalId} onClosed={closeSheet} />;
    case 'budget':
      return <BudgetSheet onClosed={closeSheet} />;
    case 'buy':
      return <BuySheet onClosed={closeSheet} />;
    case 'income':
      return <IncomeSheet onClosed={closeSheet} />;
    case 'category':
      return <CategorySheet onClosed={closeSheet} />;
    case 'categoryBudget':
      return <CategoryBudgetSheet key={sheet.categoryId} categoryId={sheet.categoryId} onClosed={closeSheet} />;
  }
}

const styles = StyleSheet.create({
  form: { gap: space.lg, paddingBottom: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Tall enough for the longest answer, so the keypad does not jump while typing.
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 96 },
});
