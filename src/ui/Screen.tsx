import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { todayKey } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface ScreenProps {
  children: ReactNode;
  /** Tab screens leave room for the tab bar and its raised add button. */
  tabbed?: boolean;
}

export function Screen({ children, tabbed }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.lg,
        paddingBottom: tabbed ? space.xxl : insets.bottom + space.xxl,
        paddingHorizontal: space.xl,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}>{children}</View>
    </ScrollView>
  );
}

const COUNT_MS = 450;

/** Eases a displayed number to its new value, so a change in the figure is noticed. */
export function useCountUp(target: number): number {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(target);
  const latest = useRef(target);

  useEffect(() => {
    const show = (value: number) => {
      latest.current = value;
      setShown(value);
    };
    if (reduceMotion) {
      show(target);
      return;
    }
    const from = latest.current;
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      const t = Math.min(1, (Date.now() - start) / COUNT_MS);
      show(t === 1 ? target : Math.round(from + (target - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);

  return shown;
}

const MINUTE = 60_000;

/** Today's key, refreshed so a screen left open past midnight rolls over to the new day. */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), MINUTE);
    return () => clearInterval(timer);
  }, []);
  return today;
}
