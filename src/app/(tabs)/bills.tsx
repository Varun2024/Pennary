import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useStore } from '@/data/store';
import { turnOnReminders } from '@/features/reminders';
import { Owed, Suggestions } from '@/features/billExtras';
import { categoryOf } from '@/features/TxRow';
import { billStatus, cycleLabel, dueCountBy, reservedBy, statusLabel } from '@/lib/bills';
import { addDays, cycleOf, cycleRange, parts, shortDate, weekdayOf } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import type { Bill } from '@/lib/types';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Empty, Perforation, ScreenHeader, Tile } from '@/ui/kit';
import { Pressy, tick } from '@/ui/Pressy';
import { Screen, useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

const STRIP_DAYS = 14;
/** How far across the card the stub must be dragged before letting go tears it off. */
const TEAR_AT = 0.35;
const TEAR_MS = 200;
/** How far the first stub slides out by itself to show that it can be dragged. */
const DEMO_PULL = 56;

export default function Bills() {
  const theme = useTheme();
  const today = useToday();
  const openSheet = useUi((s) => s.openSheet);
  const bills = useStore((s) => s.bills);
  const remindersOn = useStore((s) => s.settings.reminders);
  // Until a stub has been torn off once, the hint stays and the first bill shows the move.
  const tearKnown = useStore((s) => s.settings.dismissedTips.includes('tear'));

  const start = useStore((s) => s.settings.budgetStart);
  // Bills are held back until the budget month ends, which may not be the calendar month's end.
  const { end } = cycleRange(cycleOf(today, start), start);
  const dueThisMonth = bills.filter((bill) => dueCountBy(bill, today, end) > 0);
  const reserved = reservedBy(bills, today, end);

  return (
    <Screen tabbed>
      <ScreenHeader
        title="Bills"
        right={
          <Pressy label="Add a bill" onPress={() => openSheet({ kind: 'bill' })} style={[styles.addButton, { backgroundColor: theme.ink }]}>
            <Icon name="plus" color={theme.bg} size={20} />
          </Pressy>
        }
      />

      {bills.length === 0 ? (
        <Empty
          icon="receipt"
          mascot="calm"
          title="No bills tracked yet"
          body="Add wifi, rent, a recharge or a gym plan. Pennary reminds you here before each one is due and holds the money back from your daily limit."
          action={<Button label="Add your first bill" onPress={() => openSheet({ kind: 'bill' })} style={{ alignSelf: 'stretch', marginTop: space.sm }} />}
        />
      ) : (
        <>
          <Text variant="label" color="inkSoft">Still to pay before {shortDate(end)}</Text>
          <Text variant="hero" tabular numberOfLines={1} adjustsFontSizeToFit>{formatINR(reserved)}</Text>
          <Text variant="caption" color="inkSoft">
            {dueThisMonth.length === 0
              ? 'Nothing left to pay this month.'
              : `${dueThisMonth.length} ${dueThisMonth.length === 1 ? 'bill' : 'bills'}, already held back from your daily limit`}
          </Text>

          <DueStrip bills={bills} today={today} />

          {remindersOn ? null : (
            <Button
              label="Remind me before bills are due"
              kind="quiet"
              style={{ marginTop: space.lg }}
              onPress={() => void attempt(turnOnReminders, 'Reminders are on')}
            />
          )}

          {tearKnown ? null : (
            <Text variant="label" style={{ marginTop: space.xl }}>Paid one? Drag the lower part of its card to the right to tear it off, or tap Mark paid.</Text>
          )}
          <View style={{ gap: space.md, marginTop: tearKnown ? space.xl : space.sm }}>
            {bills.map((bill, index) => <BillStub key={bill.id} bill={bill} today={today} demo={index === 0 && !tearKnown} />)}
          </View>
        </>
      )}
      <Suggestions today={today} />
      <Owed today={today} />
    </Screen>
  );
}

/** The next two weeks at a glance. A filled day has a bill due on it. */
function DueStrip({ bills, today }: { bills: readonly Bill[]; today: string }) {
  const theme = useTheme();
  const dueDays = new Set(bills.map((bill) => bill.nextDue));
  const days = Array.from({ length: STRIP_DAYS }, (_, index) => addDays(today, index));
  return (
    <View style={styles.strip}>
      {days.map((day) => {
        const due = dueDays.has(day);
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={`${weekdayOf(day)} ${shortDate(day)}${due ? ', bill due' : ''}`}
            style={[styles.day, { backgroundColor: due ? theme.ink : 'transparent', borderColor: day === today ? theme.ink : 'transparent' }]}
          >
            <Text variant="caption" color={due ? 'bg' : 'inkSoft'} style={{ fontSize: 10 }}>{weekdayOf(day).slice(0, 1)}</Text>
            <Text variant="label" tabular color={due ? 'bg' : 'ink'}>{parts(day).d}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Bills whose stub is on its way off, so a second tap cannot pay the same bill twice. */
const tearing = new Set<number>();

function BillStub({ bill, today, demo }: { bill: Bill; today: string; /** Slide the stub out once on arrival, to show it can be dragged. */ demo: boolean }) {
  const theme = useTheme();
  const categories = useStore((s) => s.categories);
  const payBill = useStore((s) => s.payBill);
  const deleteBill = useStore((s) => s.deleteBill);
  const dismissTip = useStore((s) => s.dismissTip);
  const tipDay = useStore((s) => s.settings.tipDay);
  const openSheet = useUi((s) => s.openSheet);
  const [armed, setArmed] = useState(false);
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  // How far the stub below the tear line has been pulled to the right, in pixels.
  const pull = useSharedValue(0);

  const demoRef = demo;
  // Each time the Bills tab is opened, not only the first: the tab stays mounted between visits.
  useFocusEffect(
    useCallback(() => {
      if (!demo || reduceMotion) return;
      pull.set(withDelay(700, withSequence(withTiming(DEMO_PULL, { duration: 320 }), withDelay(250, withTiming(0, { duration: 260 })))));
    }, [demo, pull, reduceMotion]),
  );

  const drag = useMemo(() => {
    const pay = async () => {
      await attempt(() => payBill(bill.id), `${bill.name} paid and logged`);
      // Paid or not, a whole stub comes back: the next one due, or the same one after a failure.
      pull.set(reduceMotion ? 0 : withSpring(0, { damping: 16, stiffness: 180 }));
      tearing.delete(bill.id);
    };
    /** The stub leaves along the tear line, then the payment is logged. */
    const tear = () => {
      if (tearing.has(bill.id)) return;
      tearing.add(bill.id);
      tick();
      if (reduceMotion || width === 0) return void pay();
      pull.set(withTiming(width, { duration: TEAR_MS }));
      setTimeout(() => void pay(), TEAR_MS);
    };
    const back = () => pull.set(withSpring(0, { damping: 16, stiffness: 220 }));
    const responder = PanResponder.create({
      // Only a clearly sideways drag to the right, so scrolling the list still works.
      onMoveShouldSetPanResponder: (_, g) => g.dx > 10 && g.dx > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => pull.set(Math.max(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (width === 0 || g.dx <= width * TEAR_AT) return back();
        // The gesture has been found, so the hint and the demonstration are no longer needed.
        if (demoRef) void dismissTip('tear', tipDay).catch(() => undefined);
        tear();
      },
      onPanResponderTerminate: back,
    });
    return { tear, handlers: responder.panHandlers };
  }, [bill.id, bill.name, payBill, pull, reduceMotion, width, demoRef, dismissTip, tipDay]);

  const torn = useAnimatedStyle(() => {
    const share = width === 0 ? 0 : Math.min(1, pull.get() / width);
    return { opacity: 1 - share, transform: [{ translateX: pull.get() }, { rotate: `${share * 8}deg` }] };
  });

  const category = categoryOf(categories, bill.categoryId);
  const status = billStatus(bill.nextDue, today);
  const urgent = status.kind === 'overdue' || status.kind === 'today';

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.stub, { backgroundColor: theme.surface, borderColor: urgent ? theme.bad : theme.line }]}>
      <Pressy
        label={`${bill.name}, ${formatINR(bill.amount)}, ${cycleLabel(bill.every, bill.unit)}. Edit`}
        sink={0.98}
        onPress={() => openSheet({ kind: 'bill', bill })}
        style={styles.stubTop}
      >
        <Tile icon={category.icon} color={category.color} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{bill.name}</Text>
          <Text variant="caption" color="inkSoft">{cycleLabel(bill.every, bill.unit)} · tap to edit</Text>
        </View>
        <Text variant="title" tabular>{formatINR(bill.amount)}</Text>
      </Pressy>
      <Perforation color={theme.line} />
      <Animated.View {...drag.handlers} style={[styles.stubBottom, torn]}>
        <View style={{ flex: 1 }}>
          <Text variant="label" color={urgent ? 'bad' : 'ink'}>{statusLabel(status)}</Text>
          <Text variant="caption" color="inkSoft">{weekdayOf(bill.nextDue)}, {shortDate(bill.nextDue)}</Text>
        </View>
        <Pressy
          label={armed ? `Confirm delete ${bill.name}` : `Delete ${bill.name}`}
          onPress={() => (armed ? void attempt(() => deleteBill(bill.id), 'Bill removed. Past payments are kept.') : setArmed(true))}
          style={[styles.trash, armed && { backgroundColor: theme.bad }]}
        >
          <Icon name="trash" color={armed ? theme.bg : theme.inkSoft} size={20} />
        </Pressy>
        <Button
          label="Mark paid"
          kind="quiet"
          style={{ minHeight: 44, paddingHorizontal: space.lg }}
          onPress={drag.tear}
        />
      </Animated.View>
      {armed ? <Text variant="caption" color="bad">Tap the bin again to stop tracking this bill.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  addButton: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', marginTop: space.xl, justifyContent: 'space-between' },
  day: { flex: 1, maxWidth: 30, height: 48, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stub: { borderRadius: radius.card, borderWidth: 1.5, padding: space.lg, gap: space.md },
  stubTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stubBottom: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  trash: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
