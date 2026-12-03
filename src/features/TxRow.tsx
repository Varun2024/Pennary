import { StyleSheet, View } from 'react-native';

import { formatINR } from '@/lib/money';
import type { Category, Tx } from '@/lib/types';
import { space } from '@/theme/tokens';
import { Tile } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

const UNKNOWN: Pick<Category, 'name' | 'icon' | 'color'> = { name: 'Uncategorised', icon: 'dots', color: '#646B78' };

export function categoryOf(categories: readonly Category[], id: number): Pick<Category, 'name' | 'icon' | 'color'> {
  return categories.find((c) => c.id === id) ?? UNKNOWN;
}

interface TxRowProps {
  tx: Tx;
  categories: readonly Category[];
}

export function TxRow({ tx, categories }: TxRowProps) {
  const openSheet = useUi((s) => s.openSheet);
  const category = categoryOf(categories, tx.categoryId);
  const title = tx.note === '' ? category.name : tx.note;
  const amount = formatINR(tx.amount);
  return (
    <Pressy
      label={`${title}, ${amount}. Edit`}
      sink={0.98}
      onPress={() => openSheet({ kind: 'expense', tx })}
      style={styles.row}
    >
      <Tile icon={category.icon} color={category.color} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        {tx.note === '' ? null : <Text variant="caption" color="inkSoft" numberOfLines={1}>{category.name}</Text>}
      </View>
      <Text variant="heading" tabular>{amount}</Text>
    </Pressy>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 58 },
});
