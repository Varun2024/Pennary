import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { relativeDay } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/kit';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

import { scanPayments, type SmsSuggestion } from './sms';

/** Payments found in bank messages and payment-app notifications, offered one by one. Nothing is logged until the person confirms it. */
export function SmsSuggestions({ today }: { today: string }) {
  const theme = useTheme();
  const smsOn = useStore((s) => s.settings.smsOn);
  const smsSeen = useStore((s) => s.smsSeen);
  const txs = useStore((s) => s.txs);
  const markSmsSeen = useStore((s) => s.markSmsSeen);
  const openSheet = useUi((s) => s.openSheet);
  const [found, setFound] = useState<SmsSuggestion[]>([]);

  useEffect(() => {
    let live = true;
    const scan = () => {
      scanPayments()
        .then((list) => {
          if (live) setFound(list);
        })
        // A failed read only means no suggestions this time; the rest of the screen is unaffected.
        .catch(() => undefined);
    };
    scan();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') scan();
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, [smsOn, smsSeen, txs]);

  if (found.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text variant="heading">Payments Pennary noticed</Text>
      {found.map((item) => (
        <View key={item.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{item.merchant === '' ? 'A payment' : item.merchant}</Text>
              <Text variant="caption" color="inkSoft">{relativeDay(item.day, today)}</Text>
            </View>
            <Text variant="heading" tabular>{formatINR(item.amount)}</Text>
          </View>
          <View style={styles.actions}>
            <Button
              label="Add as an expense"
              kind="quiet"
              style={styles.action}
              onPress={() => openSheet({ kind: 'expense', prefill: { amount: item.amount, note: item.merchant, day: item.day, smsId: item.id } })}
            />
            <Button label="Not an expense" kind="danger" style={styles.action} onPress={() => void attempt(() => markSmsSeen(item.id))} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xxl, gap: space.md },
  card: { borderRadius: radius.card, borderWidth: 1, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1, minHeight: 44, paddingHorizontal: space.md },
});
