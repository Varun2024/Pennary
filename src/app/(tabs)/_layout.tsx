import { router } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useStore } from '@/data/store';
import { canScanToPay } from '@/features/autofill';
import { dayUsed, safeToSpend } from '@/lib/insights';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from '@/ui/Icon';
import { Pressy, tick } from '@/ui/Pressy';
import { useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

interface TabButtonProps extends TabTriggerSlotProps {
  icon: IconName;
  label: string;
}

function TabButton({ icon, label, isFocused, onPress, ref, ...rest }: TabButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...rest}
      // The trigger types its ref as a View; a Pressable resolves to the same host element.
      ref={ref as Ref<ComponentRef<typeof Pressable>>}
      onPress={(event) => {
        if (!isFocused) tick();
        onPress?.(event);
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tab}
    >
      <View style={[styles.well, isFocused && { backgroundColor: theme.sunken }]}>
        <Icon name={icon} color={isFocused ? theme.ink : theme.inkSoft} size={24} />
      </View>
      <Text variant="caption" color={isFocused ? 'ink' : 'inkSoft'}>{label}</Text>
    </Pressable>
  );
}

const ADD_SIZE = 64;
const RING_WIDTH = 4;
const RING_RADIUS = (ADD_SIZE - RING_WIDTH) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Drawn over the add button's own border: fills clockwise from the top as today's limit is used. */
function DayRing({ used, color }: { used: number; color: string }) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(used);
  useEffect(() => {
    shown.set(reduceMotion ? used : withTiming(used, { duration: 500 }));
  }, [shown, used, reduceMotion]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: RING_LENGTH * (1 - shown.get()) }));
  return (
    <Svg width={ADD_SIZE} height={ADD_SIZE} style={styles.ring} pointerEvents="none">
      <AnimatedCircle
        cx={ADD_SIZE / 2}
        cy={ADD_SIZE / 2}
        r={RING_RADIUS}
        stroke={color}
        strokeWidth={RING_WIDTH}
        strokeLinecap="round"
        strokeDasharray={RING_LENGTH}
        animatedProps={arc}
        fill="none"
        transform={`rotate(-90 ${ADD_SIZE / 2} ${ADD_SIZE / 2})`}
      />
    </Svg>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const openSheet = useUi((s) => s.openSheet);
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const budget = useStore((s) => s.settings.budget);
  const start = useStore((s) => s.settings.budgetStart);
  // Without a budget there is no daily limit to measure against, so there is no ring.
  const safe = budget > 0 ? safeToSpend(budget, txs, bills, today, start) : null;
  const used = safe ? dayUsed(safe) : null;
  const over = safe !== null && safe.leftToday < 0;

  return (
    <Tabs style={styles.fill}>
      <View style={styles.fill}>
        <TabSlot style={styles.fill} />
      </View>
      <View
        accessibilityRole="tablist"
        style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.line, paddingBottom: Math.max(insets.bottom, 10) }]}
      >
        <TabTrigger name="home" asChild><TabButton icon="home" label="Today" /></TabTrigger>
        <TabTrigger name="bills" asChild><TabButton icon="receipt" label="Bills" /></TabTrigger>
        <View style={styles.addSlot}>
          {/* The only raised element in the app: logging a spend is the action everything else depends on. */}
          <Pressy
            label={used === null ? 'Add expense' : `Add expense. ${Math.round(used * 100)}% of today's limit used`}
            sink={0.9}
            onPress={() => openSheet({ kind: 'expense' })}
            style={[styles.add, { backgroundColor: theme.accent, borderColor: theme.surface }]}
          >
            {used === null ? null : <DayRing used={used} color={over ? theme.bad : theme.ink} />}
            <Icon name="plus" color={theme.onAccent} size={28} />
          </Pressy>
          {/* Scanning is a second way into the same action, so it rides on the add button and shows on every tab. */}
          {canScanToPay() ? (
            <Pressy
              label="Scan a UPI code. Pay it and log it in one go"
              sink={0.9}
              onPress={() => router.push('/pay')}
              style={[styles.scan, { backgroundColor: theme.ink, borderColor: theme.surface }]}
            >
              <Icon name="scan" color={theme.surface} size={20} />
            </Pressy>
          ) : null}
        </View>
        <TabTrigger name="insights" asChild><TabButton icon="chart" label="Insights" /></TabTrigger>
        <TabTrigger name="goals" asChild><TabButton icon="flag" label="Savings" /></TabTrigger>
      </View>
      <TabList style={{ display: 'none' }}>
        <TabTrigger name="home" href="/" />
        <TabTrigger name="bills" href="/bills" />
        <TabTrigger name="insights" href="/insights" />
        <TabTrigger name="goals" href="/goals" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'flex-start', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 },
  well: { width: 56, height: 32, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  addSlot: { width: 76, alignItems: 'center' },
  // Pulled out by the border width, so the ring sits on the border and not inside it.
  ring: { position: 'absolute', top: -RING_WIDTH, left: -RING_WIDTH },
  // Sits on the add button's upper left, over the last stretch of the ring, which only fills
  // when the day's limit is nearly spent and the ring has said its piece.
  scan: { position: 'absolute', top: -54, left: -18, width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center', elevation: 7 },
  add: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginTop: -30,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
