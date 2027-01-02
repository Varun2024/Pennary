import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { MonthGrid } from '@/features/MonthGrid';
import { MonthChips } from '@/features/parts';
import { TxRow } from '@/features/TxRow';
import { cycleOf, cycleRange, periodLabel, relativeDay, shiftMonth } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { payLabel } from '@/lib/pay';
import type { Tx } from '@/lib/types';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, Chip, Empty, Field, ScreenHeader } from '@/ui/kit';
import { useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

type DaySection = { day: string; total: number; data: Tx[] };

export default function History() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const start = useStore((s) => s.settings.budgetStart);
  const noSpendDays = useStore((s) => s.noSpendDays);
  const openSheet = useUi((s) => s.openSheet);

  const [query, setQuery] = useState('');
  // The feature guide links straight to the calendar.
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [calendar, setCalendar] = useState(view === 'calendar');
  // Months back from the running one, and the day picked in the calendar.
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<string | null>(today);
  const thisMonth = cycleOf(today, start);
  const month = shiftMonth(thisMonth, -back);

  // The search only applies to the list; the calendar always shows every expense.
  const needle = calendar ? '' : query.trim().toLowerCase();
  const sections = useMemo(() => {
    const out: DaySection[] = [];
    const names = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
    for (const tx of txs) {
      // Search matches the note, the category name or how it was paid.
      const matches = needle === '' || tx.note.toLowerCase().includes(needle) || (names.get(tx.categoryId) ?? '').includes(needle) ||
        (tx.paidWith !== '' && payLabel(tx.paidWith).toLowerCase().includes(needle));
      if (!matches) continue;
      const last = out[out.length - 1];
      if (last && last.day === tx.day) {
        last.data.push(tx);
        last.total += tx.amount;
      } else {
        out.push({ day: tx.day, total: tx.amount, data: [tx] });
      }
    }
    return out;
  }, [txs, categories, needle]);

  const totals = useMemo(() => new Map(sections.map((s) => [s.day, s.total])), [sections]);
  const noSpend = useMemo(() => new Set(noSpendDays), [noSpendDays]);
  const range = cycleRange(month, start);
  const monthTotal = sections.reduce((sum, s) => (s.day >= range.start && s.day <= range.end ? sum + s.total : sum), 0);

  return (
    <SectionList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.lg,
        paddingBottom: insets.bottom + space.xxl,
        paddingHorizontal: space.xl,
        width: '100%',
        maxWidth: 560 + space.xl * 2,
        alignSelf: 'center',
      }}
      sections={calendar ? sections.filter((s) => s.day === picked) : sections}
      keyExtractor={(tx) => String(tx.id)}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: space.sm }}>
          <ScreenHeader title="All expenses" onBack={() => router.back()} />
          {txs.length > 0 ? (
            <View style={styles.modes}>
              <Chip label="List" selected={!calendar} onPress={() => setCalendar(false)} />
              <Chip label="Calendar" selected={calendar} onPress={() => setCalendar(true)} />
            </View>
          ) : null}
          {txs.length === 0 ? null : calendar ? (
            <>
              <MonthChips
                thisMonth={thisMonth}
                start={start}
                back={back}
                onChange={(next) => {
                  setBack(next);
                  setPicked(next === 0 ? today : null);
                }}
              />
              <View style={styles.monthLine} accessibilityLiveRegion="polite">
                <Text variant="heading" style={{ flex: 1 }}>{periodLabel(month, start, true)}</Text>
                <Text variant="heading" tabular color={monthTotal === 0 ? 'inkSoft' : 'ink'}>{monthTotal === 0 ? 'Nothing logged' : formatINR(monthTotal)}</Text>
              </View>
              <MonthGrid month={month} startDay={start} today={today} totals={totals} noSpend={noSpend} selected={picked} onSelect={setPicked} />
            </>
          ) : (
            <>
              <Field label="Search by note, category or how you paid" value={query} onChangeText={setQuery} placeholder="Chai, Transport, Card" maxLength={40} autoCorrect={false} />
              <Text variant="caption" color="inkSoft">Tap an expense to change or delete it.</Text>
            </>
          )}
          {calendar ? null : <Button label="Add missing ones from a bank statement" kind="quiet" onPress={() => router.push('/import')} />}
        </View>
      }
      ListEmptyComponent={
        txs.length === 0 ? (
          <Empty icon="receipt" mascot="sleepy" title="No expenses yet" body="Everything you log is listed here, newest first."
            action={<Button label="Add your first expense" onPress={() => openSheet({ kind: 'expense' })} style={{ alignSelf: 'stretch', marginTop: space.sm }} />}
          />
        ) : calendar ? (
          <View style={{ marginTop: space.lg, gap: space.sm }}>
            <Text variant="body" color="inkSoft" center>
              {picked === null ? (monthTotal === 0 ? 'Tap a day to add an expense for it.' : 'Tap a day to see what you spent on it.') : noSpend.has(picked) ? `A no-spend day, marked and counted.` : `Nothing logged for ${relativeDay(picked, today).toLowerCase()}.`}
            </Text>
            {picked === null ? null : (
              <Button label="Add an expense for this day" kind="quiet" onPress={() => openSheet({ kind: 'expense', prefill: { amount: 0, note: '', day: picked, smsId: '' } })} />
            )}
          </View>
        ) : (
          <View style={{ marginTop: space.lg }}>
            <Empty icon="receipt" mascot="calm" title="Nothing matches that search" body="Try a shorter word, or a category name such as Food." />
          </View>
        )
      }
      renderSectionHeader={({ section }) => (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.lg, marginBottom: space.xs }}>
          <Text variant="label" color="inkSoft">{relativeDay(section.day, today)}</Text>
          <Text variant="label" color="inkSoft" tabular>{formatINR(section.total)}</Text>
        </View>
      )}
      renderItem={({ item }) => <TxRow tx={item} categories={categories} />}
    />
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', gap: space.sm },
  monthLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, marginTop: space.sm, marginBottom: space.sm },
});
