import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { TxRow } from '@/features/TxRow';
import { relativeDay } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import type { Tx } from '@/lib/types';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, Empty, Field, ScreenHeader } from '@/ui/kit';
import { useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';

type DaySection = { day: string; total: number; data: Tx[] };

export default function History() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);

  const [query, setQuery] = useState('');

  const sections = useMemo(() => {
    const out: DaySection[] = [];
    const needle = query.trim().toLowerCase();
    const names = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
    for (const tx of txs) {
      // Search matches the note or the category name.
      if (needle !== '' && !tx.note.toLowerCase().includes(needle) && !(names.get(tx.categoryId) ?? '').includes(needle)) continue;
      const last = out[out.length - 1];
      if (last && last.day === tx.day) {
        last.data.push(tx);
        last.total += tx.amount;
      } else {
        out.push({ day: tx.day, total: tx.amount, data: [tx] });
      }
    }
    return out;
  }, [txs, categories, query]);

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
      sections={sections}
      keyExtractor={(tx) => String(tx.id)}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: space.sm }}>
          <ScreenHeader title="All expenses" onBack={() => router.back()} />
          {txs.length > 0 ? (
            <>
              <Field label="Search by note or category" value={query} onChangeText={setQuery} placeholder="Chai, Transport" maxLength={40} autoCorrect={false} />
              <Text variant="caption" color="inkSoft">Tap an expense to change or delete it.</Text>
            </>
          ) : null}
          <Button label="Add missing ones from a bank statement" kind="quiet" onPress={() => router.push('/import')} />
        </View>
      }
      ListEmptyComponent={
        txs.length === 0 ? (
          <Empty icon="receipt" mascot="sleepy" title="No expenses yet" body="Go back and tap the lime button to log your first one." />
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
