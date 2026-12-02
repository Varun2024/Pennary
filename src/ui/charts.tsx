import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme/useTheme';

export type Slice = { key: string; value: number; color: string };

const GAP_DEG = 3;

interface DonutProps {
  slices: readonly Slice[];
  size?: number;
  thickness?: number;
  /** Changing this replays the turn-in, so switching month reads as new data. */
  replayKey: string;
  children?: ReactNode;
}

export function Donut({ slices, size = 200, thickness = 26, replayKey, children }: DonutProps) {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(1);
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const gap = slices.length > 1 ? (GAP_DEG / 360) * circumference : 0;

  useEffect(() => {
    if (reduceMotion) return;
    turn.set(0);
    turn.set(withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
  }, [replayKey, reduceMotion, turn]);

  const spin = useAnimatedStyle(() => ({
    opacity: turn.get(),
    transform: [{ rotate: `${(turn.get() - 1) * 70}deg` }, { scale: 0.92 + turn.get() * 0.08 }],
  }));

  let offset = 0;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={spin}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          {total > 0 &&
            slices.map((slice) => {
              const length = (slice.value / total) * circumference;
              const dash = Math.max(length - gap, 1);
              const circle = (
                <Circle
                  key={slice.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += length;
              return circle;
            })}
        </Svg>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">{children}</View>
    </View>
  );
}

interface BarsProps {
  values: readonly number[];
  /** Index of the bar to draw in full ink, usually today. */
  highlight?: number;
  /** Bars after this index are in the future and drawn as empty slots. */
  lastIndex: number;
  height?: number;
}

export function Bars({ values, highlight, lastIndex, height = 120 }: BarsProps) {
  const theme = useTheme();
  const max = Math.max(...values, 1);
  return (
    <View style={[styles.bars, { height }]}>
      {values.map((value, index) => {
        const future = index > lastIndex;
        const barHeight = value === 0 ? 3 : Math.max(6, (value / max) * height);
        const color = future ? theme.line : index === highlight ? theme.ink : value === 0 ? theme.line : theme.inkSoft;
        return <View key={index} style={{ flex: 1, height: barHeight, backgroundColor: color, borderRadius: 3 }} />;
      })}
    </View>
  );
}

interface ProgressProps {
  value: number;
  color: string;
}

export function Progress({ value, color }: ProgressProps) {
  const theme = useTheme();
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <View style={[styles.track, { backgroundColor: theme.sunken }]}>
      <View style={{ width: `${clamped * 100}%`, minWidth: clamped > 0 ? 10 : 0, height: '100%', backgroundColor: color, borderRadius: 5 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
});
