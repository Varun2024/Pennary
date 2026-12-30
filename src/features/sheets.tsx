import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeError, useStore } from '@/data/store';
import { cycleLabel, dueToRestore } from '@/lib/bills';
import { categoryLimits, limitFor } from '@/lib/budgets';
import { addDays, monthOf, relativeDay, todayKey } from '@/lib/dates';
import { formatINR, keypadToPaise, paiseToKeypad } from '@/lib/money';
import { listNames, parseFriends, splitShares, type Shares } from '@/lib/split';
import type { BillUnit, Tx } from '@/lib/types';
import { CATEGORY_COLORS, space } from '@/theme/tokens';
import { Button, Chip, Field, InlineError } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

import { AmountPad, CategoryPicker, DayStepper, LookPicker } from './parts';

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
}

function CategoryForm({ onSaved, onCancel }: CategoryFormProps) {
  const addCategory = useStore((s) => s.addCategory);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('dots');
  const [color, setColor] = useState<string>(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      onSaved(await addCategory(name, icon, color));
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
        placeholder="Pets, Chai, Petrol" maxLength={32} autoFocus />
      <LookPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      <InlineError text={error} />
      <Button label="Add category" disabled={busy} onPress={save} />
      {onCancel ? <Button label="Back to expense" kind="quiet" onPress={onCancel} /> : null}
    </View>
  );
}

function ExpenseSheet({ tx, onClosed }: { tx?: Tx; onClosed: () => void }) {
  const categories = useActiveCategories();
  const addTx = useStore((s) => s.addTx);
  const updateTx = useStore((s) => s.updateTx);
  const deleteTx = useStore((s) => s.deleteTx);
  const allTxs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const today = todayKey();

  const [amount, setAmount] = useState(tx ? paiseToKeypad(tx.amount) : '');
  const [categoryId, setCategoryId] = useState<number | null>(tx?.categoryId ?? categories[0]?.id ?? null);
  const [day, setDay] = useState(tx?.day ?? today);
  const [note, setNote] = useState(tx?.note ?? '');
  const [addingCategory, setAddingCategory] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [friendsText, setFriendsText] = useState('');
  const addSplitTx = useStore((s) => s.addSplitTx);

  const paise = keypadToPaise(amount);
  const friends = splitting ? parseFriends(friendsText) : [];
  // Your share once the bill is split, or null while the split is not yet possible.
  let shares: Shares | null = null;
  if (friends.length > 0 && paise > 0) {
    try {
      shares = splitShares(paise, friends.length);
    } catch {
      shares = null;
    }
  }
  const logged = shares ? shares.mine : paise;
  const picked = categories.find((c) => c.id === categoryId);
  const celebrate = useUi((s) => s.celebrate);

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
                const input = { amount: paise, categoryId: categoryId ?? -1, note, day };
                if (tx) return updateTx(tx.id, input);
                return splitting ? addSplitTx(input, friends) : addTx(input);
              },
              done: tx ? 'Expense updated' : 'Expense saved',
              onSaved: tx || !picked
                ? undefined
                : () =>
                    celebrate({
                      heading: 'Logged',
                      title: note.trim() === '' ? picked.name : note.trim(),
                      caption: shares ? `Your share · split with ${listNames(friends)}` : `${picked.name} · ${relativeDay(day, today)}`,
                      amount: logged,
                      icon: picked.icon,
                      color: picked.color,
                    }),
              remove: tx ? () => deleteTx(tx.id) : undefined,
              removed: tx && dueToRestore(tx, allTxs, bills) !== null ? 'Payment deleted. The bill is due again.' : undefined,
            }}
          >
            <CategoryPicker categories={categories} selectedId={categoryId} onSelect={setCategoryId} onNew={() => setAddingCategory(true)} />
            <LimitNote categoryId={categoryId} day={day} />
            <DayStepper day={day} today={today} onChange={setDay} max={today} />
            <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="What was it for?" maxLength={80} />
            {tx ? null : (
              <View style={{ gap: space.sm }}>
                <View style={styles.wrap}>
                  <Chip label="Split with friends" selected={splitting} onPress={() => setSplitting(!splitting)} />
                </View>
                {splitting ? (
                  <>
                    <Field
                      label="Who with? Separate names with commas"
                      value={friendsText}
                      onChangeText={setFriendsText}
                      placeholder="Asha, Ravi"
                      maxLength={200}
                      autoCapitalize="words"
                    />
                    <Text variant="label" color="inkSoft" accessibilityLiveRegion="polite">
                      {shares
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

function BillSheet({ onClosed }: { onClosed: () => void }) {
  const categories = useActiveCategories();
  const addBill = useStore((s) => s.addBill);
  const today = todayKey();
  const fallback = categories.find((c) => c.name === 'Bills') ?? categories[0];

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(fallback?.id ?? null);
  const [cycle, setCycle] = useState(0);
  const [nextDue, setNextDue] = useState(today);

  return (
    <Sheet title="Add a bill" onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: 'Track this bill',
            done: 'Bill added',
            save: () => {
              const picked = CYCLES[cycle] ?? CYCLES[0]!;
              return addBill({ name, amount: keypadToPaise(amount), categoryId: categoryId ?? -1, ...picked, nextDue });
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

function GoalSheet({ onClosed }: { onClosed: () => void }) {
  const addGoal = useStore((s) => s.addGoal);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [icon, setIcon] = useState('flag');

  return (
    <Sheet title="New savings goal" onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{ label: 'Start saving', done: 'Goal created', save: () => addGoal(name, keypadToPaise(amount), icon) }}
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
          after={<DeleteGoal onDelete={() => deleteGoal(goalId)} close={close} />}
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
  const [amount, setAmount] = useState(paiseToKeypad(budget));

  return (
    <Sheet title="Monthly budget" onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
          close={close}
          amount={amount}
          setAmount={setAmount}
          footer={{
            label: 'Set budget',
            done: 'Budget set',
            save: () => setBudget(keypadToPaise(amount)),
            remove: undefined,
          }}
        >
          <Text color="inkSoft">
            Everything you plan to spend in a month, bills included. Pennary holds back your unpaid bills, then splits the rest across the days left.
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

  return (
    <Sheet title={`${category?.name ?? 'Category'} limit`} onClosed={onClosed}>
      {(close) => (
        <ExpenseForm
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
      )}
    </Sheet>
  );
}

/** Under the category picker: what is left of the chosen category's limit in the month being logged to. */
function LimitNote({ categoryId, day }: { categoryId: number | null; day: string }) {
  const categories = useStore((s) => s.categories);
  const txs = useStore((s) => s.txs);
  const limit = limitFor(categoryLimits(categories, txs, monthOf(day)), categoryId);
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
      return <ExpenseSheet key={sheet.tx?.id ?? 'new'} tx={sheet.tx} onClosed={closeSheet} />;
    case 'bill':
      return <BillSheet onClosed={closeSheet} />;
    case 'goal':
      return <GoalSheet onClosed={closeSheet} />;
    case 'goalEntry':
      return <GoalEntrySheet goalId={sheet.goalId} onClosed={closeSheet} />;
    case 'budget':
      return <BudgetSheet onClosed={closeSheet} />;
    case 'category':
      return <CategorySheet onClosed={closeSheet} />;
    case 'categoryBudget':
      return <CategoryBudgetSheet key={sheet.categoryId} categoryId={sheet.categoryId} onClosed={closeSheet} />;
  }
}

const styles = StyleSheet.create({
  form: { gap: space.lg, paddingBottom: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
