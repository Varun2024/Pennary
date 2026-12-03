import { useEffect, useState } from 'react';
import { StyleSheet, Text as PlainText, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { dark, font, light, space } from '@/theme/tokens';
import { Mascot } from '@/ui/Mascot';

/** Long enough to register as a greeting, short enough not to feel like waiting. */
const MIN_MS = 1100;
const FADE_MS = 260;

interface IntroProps {
  /** Data and fonts are ready, so the intro may leave. */
  ready: boolean;
  fontsLoaded: boolean;
  onDone: () => void;
}

/**
 * The opening moment: Penn hops in on ink, the name rises under him, then the screen lifts
 * away to the app. Ink in both themes so it continues straight on from the native splash.
 */
export function Intro({ ready, fontsLoaded, onDone }: IntroProps) {
  const reduceMotion = useReducedMotion();
  const [held, setHeld] = useState(true);
  const veil = useSharedValue(1);
  const name = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    const timer = setTimeout(() => setHeld(false), reduceMotion ? 400 : MIN_MS);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  useEffect(() => {
    if (!reduceMotion) name.set(withDelay(220, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [name, reduceMotion]);

  const leaving = ready && !held;
  useEffect(() => {
    if (!leaving) return;
    const duration = reduceMotion ? 0 : FADE_MS;
    veil.set(withTiming(0, { duration, easing: Easing.in(Easing.quad) }));
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, [leaving, onDone, reduceMotion, veil]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.get() }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: name.get(),
    transform: [{ translateY: (1 - name.get()) * 14 }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      pointerEvents={leaving ? 'none' : 'auto'}
      accessible
      accessibilityLabel="Pennary is opening"
    >
      <Mascot mood="happy" size={132} interactive={false} />
      <Animated.View style={[styles.name, nameStyle]}>
        <PlainText style={[styles.wordmark, fontsLoaded && { fontFamily: font.display }]}>Pennary</PlainText>
        <PlainText style={[styles.tagline, fontsLoaded && { fontFamily: font.bodyMedium }]}>A diary for every rupee</PlainText>
      </Animated.View>
      <View style={styles.tear}>
        {Array.from({ length: 9 }, (_, index) => (
          <View key={index} style={styles.dot} />
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: light.ink, alignItems: 'center', justifyContent: 'center' },
  name: { alignItems: 'center', marginTop: space.lg, gap: 4 },
  wordmark: { color: dark.ink, fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  tagline: { color: light.heroSoft, fontSize: 15 },
  // The perforation, the app's mark, closes the composition.
  tear: { position: 'absolute', bottom: 72, flexDirection: 'row', gap: 9 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: light.heroSoft },
});
