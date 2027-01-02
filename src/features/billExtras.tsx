import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { relativeDay, shortDate } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { findRepeats } from '@/lib/repeats';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/kit';
import { Text } from '@/ui/Text';
import { attempt } from '@/ui/uiStore';

/** Expenses that keep coming back at the same amount, offered as bills to track. */
export function Suggestions({ today }: { today: string }) {
  const theme = useTheme();
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const dismissed = useStore((s) => s.settings.dismissedRepeats);
  const addBill = useStore((s) => s.addBill);
  const dismissRepeat = useStore((s) => s.dismissRepeat);

  // The suggestion being saved, so a second tap cannot add the same bill twice.
  const [pending, setPending] = useState<string | null>(null);
  const repeats = findRepeats(txs, bills, new Set(dismissed), today);
  if (repeats.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text variant="heading">Looks like a regular payment</Text>
      {repeats.map((repeat) => (
        <View key={repeat.key} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{repeat.name}</Text>
              <Text variant="caption" color="inkSoft">
                {repeat.known ? 'Looks like a bill by its name.' : `Same amount in ${repeat.months} of the last 4 months.`} Next around {shortDate(repeat.nextDue)}.
              </Text>
            </View>
            <Text variant="heading" tabular>{formatINR(repeat.amount)}</Text>
          </View>
          <View style={styles.actions}>
            <Button
              label={pending === repeat.key ? 'Adding' : 'Track as a bill'}
              kind="quiet"
              style={styles.action}
              disabled={pending !== null}
              onPress={() => {
                setPending(repeat.key);
                void attempt(
                  () => addBill({ name: repeat.name, amount: repeat.amount, categoryId: repeat.categoryId, every: 1, unit: 'month', nextDue: repeat.nextDue }),
                  `${repeat.name} is now tracked as a monthly bill`,
                ).then(() => setPending(null));
              }}
            />
            <Button label="Not a bill" kind="danger" style={styles.action} disabled={pending !== null} onPress={() => void attempt(() => dismissRepeat(repeat.name, repeat.known ? 0 : repeat.amount))} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Both directions of split bills: what friends owe you, and what you owe friends who paid. */
export function Owed({ today }: { today: string }) {
  return (
    <>
      <OwedList today={today} owesMe />
      <OwedList today={today} owesMe={false} />
    </>
  );
}

function OwedList({ today, owesMe }: { today: string; owesMe: boolean }) {
  const theme = useTheme();
  const ious = useStore((s) => s.ious);
  const settleIou = useStore((s) => s.settleIou);

  const open = ious.filter((iou) => !iou.settled && iou.owesMe === owesMe);
  if (open.length === 0) return null;
  const total = open.reduce((sum, iou) => sum + iou.amount, 0);

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <Text variant="heading" style={{ flex: 1 }}>{owesMe ? 'Friends owe you' : 'You owe'}</Text>
        <Text variant="heading" tabular color={owesMe ? 'good' : 'bad'}>{formatINR(total)}</Text>
      </View>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, paddingVertical: space.sm }]}>
        {open.map((iou, index) => (
          <View key={iou.id} style={[styles.owedRow, index > 0 && { borderTopWidth: 1, borderTopColor: theme.line }]}>
            <View style={[styles.initial, { backgroundColor: theme.sunken }]}>
              <Text variant="bodyStrong">{iou.name.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{iou.name}</Text>
              <Text variant="caption" color="inkSoft" numberOfLines={1}>
                {iou.note === '' ? relativeDay(iou.day, today) : `${iou.note} · ${relativeDay(iou.day, today)}`}
              </Text>
            </View>
            <Text variant="bodyStrong" tabular>{formatINR(iou.amount)}</Text>
            <Button
              label={owesMe ? 'Paid back' : 'I paid'}
              kind="quiet"
              style={styles.settle}
              onPress={() =>
                void attempt(
                  () => settleIou(iou.id),
                  owesMe ? `${iou.name} paid you back ${formatINR(iou.amount)}` : `You paid ${iou.name} ${formatINR(iou.amount)}`,
                )
              }
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xxl, gap: space.md },
  card: { borderRadius: radius.card, borderWidth: 1, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1, minHeight: 44, paddingHorizontal: space.md },
  owedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 60 },
  initial: { width: 36, height: 36, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  settle: { minHeight: 44, paddingHorizontal: space.md },
});
