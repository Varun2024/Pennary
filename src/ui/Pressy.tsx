import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 18, stiffness: 420, mass: 0.6 };

export function tick(): void {
  if (Platform.OS === 'web') return;
  // Haptics are a nicety; a device without a vibration motor must not break a tap.
  Haptics.selectionAsync().catch(() => undefined);
}

interface PressyProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  label: string;
  /** How far the control sinks when pressed. Large surfaces use less. */
  sink?: number;
  haptic?: boolean;
}

/** The app's one pressable: sinks under the finger, springs back, and always carries a spoken label. */
export function Pressy({ children, style, label, sink = 0.96, haptic = true, onPress, disabled, ...rest }: PressyProps) {
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      disabled={disabled}
      onPressIn={(event) => {
        if (!reduceMotion) scale.set(withSpring(sink, SPRING));
        rest.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, SPRING));
        rest.onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic) tick();
        onPress?.(event);
      }}
      style={[style, animated, disabled && { opacity: 0.4 }]}
    >
      {children}
    </AnimatedPressable>
  );
}
