import * as Haptics from 'expo-haptics';
import { useCallback, useEffect } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { formatINR } from '@/lib/money';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Perforation, Tile } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Text } from '@/ui/Text';
import { useUi, type SavedSlip } from '@/ui/uiStore';

const HOLD_MS = 1250;
const LEAVE_MS = 280;
const SLIP_WIDTH = 264;
const TEETH = 12;

/** The torn lower edge of the slip, the same tear as Penn's. */
function TornEdge({ color }: { color: string }) {
  const step = SLIP_WIDTH / TEETH;
  let d = 'M0 0';
  for (let i = 0; i < TEETH; i += 1) d += `L${(i + 0.5) * step} 9L${(i + 1) * step} 0`;
  return (
    <Svg width={SLIP_WIDTH} height={10}>
      <Path d={`${d}Z`} fill={color} />
    </Svg>
  );
}

/**
 * The moment after saving: a receipt for what was just logged springs up, gets its lime tick,
 * then is whisked off the top as if filed. It confirms the save and repeats back exactly what
 * was recorded, so a wrong amount or category is caught while it is easy to fix.
 */
function Slip({ slip }: { slip: SavedSlip }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const clearSaved = useUi((s) => s.clearSaved);
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const tick = useSharedValue(reduceMotion ? 1 : 0);
  const leave = useSharedValue(0);

  const dismiss = useCallback(() => {
    const duration = reduceMotion ? 0 : LEAVE_MS;
    leave.set(withTiming(1, { duration, easing: Easing.in(Easing.cubic) }));
    setTimeout(() => clearSaved(slip.id), duration);
  }, [clearSaved, leave, reduceMotion, slip.id]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    if (!reduceMotion) {
      enter.set(withSpring(1, { damping: 13, stiffness: 170, mass: 0.8 }));
      tick.set(withDelay(170, withSpring(1, { damping: 9, stiffness: 260 })));
    }
    const timer = setTimeout(dismiss, HOLD_MS);
    return () => clearTimeout(timer);
  }, [dismiss, enter, reduceMotion, tick]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, enter.get()) * (1 - leave.get()) }));
  const slipStyle = useAnimatedStyle(() => ({
    opacity: 1 - leave.get(),
    transform: [
      { translateY: (1 - enter.get()) * 140 - leave.get() * height * 0.55 },
      { scale: 0.86 + enter.get() * 0.14 - leave.get() * 0.2 },
      { rotate: `${(1 - enter.get()) * -5 + leave.get() * 4}deg` },
    ],
  }));
  const tickStyle = useAnimatedStyle(() => ({ transform: [{ scale: tick.get() }] }));

  return (
    <Pressable
      style={[StyleSheet.absoluteFill, styles.center]}
      onPress={dismiss}
      accessibilityRole="button"
      accessibilityLabel={`${slip.heading}: ${slip.title}, ${formatINR(slip.amount)}. Dismiss`}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }, scrimStyle]} />
      <Animated.View style={[styles.stack, slipStyle]}>
        <Mascot mood="proud" size={76} interactive={false} />
        <View style={[styles.slip, { backgroundColor: theme.surface }]}>
          <View style={styles.row}>
            <Tile icon={slip.icon} color={slip.color} size={38} />
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="inkSoft">{slip.heading}</Text>
              <Text variant="bodyStrong" numberOfLines={1}>{slip.title}</Text>
            </View>
            <Animated.View style={[styles.tick, { backgroundColor: theme.accent }, tickStyle]}>
              <Icon name="check" color={theme.onAccent} size={20} />
            </Animated.View>
          </View>
          <Perforation color={theme.line} />
          <Text variant="hero" tabular center numberOfLines={1} adjustsFontSizeToFit>{formatINR(slip.amount)}</Text>
          <Text variant="caption" color="inkSoft" center>{slip.caption}</Text>
        </View>
        <TornEdge color={theme.surface} />
      </Animated.View>
    </Pressable>
  );
}

export function SavedHost() {
  const saved = useUi((s) => s.saved);
  return saved ? <Slip key={saved.id} slip={saved} /> : null;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  stack: { alignItems: 'center' },
  slip: {
    width: SLIP_WIDTH,
    padding: space.lg,
    gap: space.md,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    marginTop: -6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tick: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
