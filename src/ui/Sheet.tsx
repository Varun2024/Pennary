import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { Text } from './Text';

const OPEN_MS = 280;
const CLOSE_MS = 200;
const OFFSCREEN = 900;

interface SheetProps {
  title: string;
  onClosed: () => void;
  children: (close: () => void) => ReactNode;
}

/**
 * Bottom sheet drawn by the app itself. Slides up over a scrim and closes from the
 * scrim, the close button, Android back, or Escape.
 */
export function Sheet({ title, onClosed, children }: SheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const [closing, setClosing] = useState(false);
  const root = useRef<ComponentRef<typeof View>>(null);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const [keyboardPad, setKeyboardPad] = useState(0);

  // Lift the sheet by exactly the part of it the keyboard covers. Some Android setups already
  // shrink the window for the keyboard and some do not, so the overlap is measured, never assumed:
  // adding the full keyboard height on top of a shrunk window crushed the form to a sliver.
  const fit = useCallback((top: number | null) => {
    if (top === null) {
      setKeyboardPad(0);
      return;
    }
    root.current?.measureInWindow((_x, y, _width, height) => setKeyboardPad(Math.max(0, y + height - top)));
  }, []);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) => {
      setKeyboardTop(event.endCoordinates.screenY);
      fit(event.endCoordinates.screenY);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      setKeyboardTop(null);
      fit(null);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [fit]);

  useEffect(() => {
    progress.set(withTiming(1, { duration: reduceMotion ? 0 : OPEN_MS, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion]);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    const duration = reduceMotion ? 0 : CLOSE_MS;
    progress.set(withTiming(0, { duration, easing: Easing.in(Easing.cubic) }));
    setTimeout(onClosed, duration);
  }, [closing, onClosed, progress, reduceMotion]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    if (Platform.OS !== 'web') return () => back.remove();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      back.remove();
      document.removeEventListener('keydown', onKey);
    };
  }, [close]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * OFFSCREEN }] }));

  return (
    <View ref={root} onLayout={() => fit(keyboardTop)} style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }, scrimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" accessibilityRole="button" />
      </Animated.View>
      <View style={[styles.dock, { paddingBottom: keyboardPad }]} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.panel,
            {
              backgroundColor: theme.bg,
              borderColor: theme.line,
              // With the keyboard up the system inset is already below it.
              paddingBottom: keyboardPad > 0 ? space.lg : Math.max(insets.bottom, space.lg),
              maxHeight: '92%',
            },
            panelStyle,
          ]}
        >
          <View style={styles.header}>
            <Text variant="title" accessibilityRole="header">{title}</Text>
            <Pressy label="Close" onPress={close} style={[styles.close, { backgroundColor: theme.sunken }]}>
              <Icon name="close" color={theme.ink} size={20} />
            </Pressy>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} bounces={false}>
            {children(close)}
          </ScrollView>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg },
  close: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
