import { getDocumentAsync } from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeError, useStore } from '@/data/store';
import { readPickedText } from '@/features/backupFiles';
import { CategoryPicker } from '@/features/parts';
import { relativeDay, todayKey } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { MAX_STATEMENT_BYTES, parseStatement, unloggedRows, type StatementRow } from '@/lib/statement';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Empty, InlineError, ScreenHeader } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

type Loaded = { rows: StatementRow[]; total: number; skipped: number; future: number };

export default function ImportStatement() {
  const theme = useTheme();
  const today = todayKey();
  const txs = useStore((s) => s.txs);
  const allCategories = useStore((s) => s.categories);
  const addManyTx = useStore((s) => s.addManyTx);
  const notify = useUi((s) => s.notify);
  const categories = allCategories.filter((c) => !c.archived);
  const fallback = categories.find((c) => c.name === 'Other') ?? categories[0];

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [categoryId, setCategoryId] = useState<number | null>(fallback?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const picked = await getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
      const asset = picked.canceled ? undefined : picked.assets[0];
      if (!asset) return;
      const statement = parseStatement(await readPickedText(asset, MAX_STATEMENT_BYTES, 'a statement'));
      // A statement cannot contain tomorrow's spending; such lines are date mix-ups and are left out.
      const dated = statement.rows.filter((row) => row.day <= today);
      setLoaded({ rows: unloggedRows(dated, txs), total: dated.length, skipped: statement.skipped, future: statement.rows.length - dated.length });
      setOff(new Set());
    } catch (failure: unknown) {
      setLoaded(null);
      setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  };

  // Opened from a link there may be nothing to go back to, so fall back to the history screen.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/history'));

  const chosen = loaded ? loaded.rows.filter((_, index) => !off.has(index)) : [];
  const chosenTotal = chosen.reduce((sum, row) => sum + row.amount, 0);

  const save = async () => {
    if (busy || chosen.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await addManyTx(chosen.map((row) => ({ amount: row.amount, categoryId: categoryId ?? -1, note: row.description, day: row.day })));
      notify(`${chosen.length} ${chosen.length === 1 ? 'expense' : 'expenses'} added from the statement`);
      leave();
    } catch (failure: unknown) {
      setError(describeError(failure));
      setBusy(false);
    }
  };

  const toggle = (index: number) => {
    const next = new Set(off);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setOff(next);
  };

  return (
    <Screen>
      <ScreenHeader title="Import a statement" onBack={leave} />

      {!loaded ? (
        <View style={{ gap: space.lg }}>
          <Text color="inkSoft">
            Download your bank statement as a CSV file from your bank&apos;s app or website, then choose it here. Pennary reads the money-out lines,
            leaves out any you have already logged, and lets you pick which to add. The file is read on this phone only.
          </Text>
          <Text variant="caption" color="inkSoft">PDF and Excel statements are not supported yet. Most banks offer CSV under download or export options.</Text>
          <InlineError text={error} />
          <Button label={busy ? 'Reading' : 'Choose a CSV statement'} disabled={busy} onPress={() => void choose()} />
        </View>
      ) : loaded.rows.length === 0 ? (
        <View style={{ gap: space.lg }}>
          <Empty
            icon="check"
            mascot="proud"
            title="Nothing to add"
            body={loaded.total === 0 ? 'No money-out lines were found in that file.' : `All ${loaded.total} money-out lines in that statement are already in your diary.`}
          />
          <Button label="Choose another file" kind="quiet" onPress={() => void choose()} />
        </View>
      ) : (
        <View style={{ gap: space.lg }}>
          <Text color="inkSoft">
            {loaded.rows.length} of {loaded.total} money-out lines are not in your diary yet.
            {loaded.skipped > 0 ? ` ${loaded.skipped} ${loaded.skipped === 1 ? 'line' : 'lines'} could not be read.` : ''}
            {loaded.future > 0 ? ` ${loaded.future} dated in the future were left out.` : ''}
          </Text>
          <View style={{ gap: space.xs }}>
            <Text variant="label" color="inkSoft">Category for these. You can change any of them afterwards.</Text>
            <CategoryPicker categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
          </View>
          <View>
            {loaded.rows.map((row, index) => {
              const on = !off.has(index);
              return (
                <Pressy
                  key={`${index}-${row.day}-${row.amount}`}
                  label={`${row.description || 'Payment'}, ${formatINR(row.amount)}, ${relativeDay(row.day, today)}. ${on ? 'Will be added' : 'Left out'}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  sink={0.98}
                  onPress={() => toggle(index)}
                  style={[styles.row, { borderBottomColor: theme.line }]}
                >
                  <View style={[styles.box, { borderColor: on ? theme.ink : theme.line, backgroundColor: on ? theme.ink : 'transparent' }]}>
                    {on ? <Icon name="check" color={theme.bg} size={16} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong" numberOfLines={1} color={on ? 'ink' : 'inkSoft'}>{row.description || 'Payment'}</Text>
                    <Text variant="caption" color="inkSoft">{relativeDay(row.day, today)}</Text>
                  </View>
                  <Text variant="bodyStrong" tabular color={on ? 'ink' : 'inkSoft'}>{formatINR(row.amount)}</Text>
                </Pressy>
              );
            })}
          </View>
          <InlineError text={error} />
          <Button
            label={chosen.length === 0 ? 'Nothing selected' : `Add ${chosen.length} ${chosen.length === 1 ? 'expense' : 'expenses'}, ${formatINR(chosenTotal)}`}
            disabled={busy || chosen.length === 0}
            onPress={() => void save()}
          />
          <Button label="Choose another file" kind="quiet" disabled={busy} onPress={() => void choose()} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderBottomWidth: 1 },
  box: { width: 26, height: 26, borderRadius: radius.control - 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
