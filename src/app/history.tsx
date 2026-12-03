import { router } from 'expo-router';
import { useMemo } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { TxRow } from '@/features/TxRow';
import { relativeDay } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import type { Tx } from '@/lib/types';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Empty, ScreenHeader } from '@/ui/kit';
import { useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';

type DaySection = { day: string; total: number; data: Tx[] };

export default function History() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);

  const sections = useMemo(() => {
    const out: DaySection[] = [];
    for (const tx of txs) {
      const last = out[out.length - 1];
      if (last && last.day === tx.day) {
        last.data.push(tx);
        last.total += tx.amount;
      } else {
        out.push({ day: tx.day, total: tx.amount, data: [tx] });
      }
    }
    return out;
  }, [txs]);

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
      ListHeaderComponent={<ScreenHeader title="All expenses" onBack={() => router.back()} />}
      ListEmptyComponent={
        <Empty icon="receipt" mascot="sleepy" title="No expenses yet" body="Go back and tap the lime button to log your first one." />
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
