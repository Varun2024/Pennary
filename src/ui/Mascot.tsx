import { useCallback, useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { MASCOT_NAME, type Mood } from '@/lib/mascot';
import { dark, light } from '@/theme/tokens';

import { tick } from './Pressy';

/**
 * Penn, a paper receipt with a face: folded corner, printed lines, torn bottom edge. Lime body and ink features in both themes,
 * because Penn is the brand mark and has to look the same everywhere, including the app icon.
 */
const BODY = light.accent;
const INK = light.ink;
const SHINE = dark.ink;
/** The underside of the folded corner, a shade darker than the body. */
const FOLD = '#9DBF2C';

const PENN_BODY_PATH =
  'M28 18Q28 12 34 12H60L72 24V88L68.3 83 64.7 88 61 83 57.3 88 53.7 83 50 88 46.3 83 42.7 88 39 83 35.3 88 31.7 83 28 88Z';
const PENN_FOLD_PATH = 'M60 12V20Q60 24 64 24H72Z';

const line = (d: string, width = 2.8) => (
  <Path d={d} stroke={INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
);

const SHUT_EYES = (
  <>
    {line('M38 41H46')}
    {line('M54 41H62')}
  </>
);

const round = (r: number) => (
  <>
    <Circle cx={42} cy={40} r={r} fill={INK} />
    <Circle cx={58} cy={40} r={r} fill={INK} />
    <Circle cx={43.3} cy={38.6} r={1.1} fill={SHINE} />
    <Circle cx={59.3} cy={38.6} r={1.1} fill={SHINE} />
  </>
);

const FACES: Record<Mood, { eyes: React.ReactNode; mouth: React.ReactNode; blinks: boolean }> = {
  calm: { eyes: round(3.6), mouth: line('M45 50Q50 53.5 55 50'), blinks: true },
  happy: { eyes: round(3.9), mouth: line('M43 49Q50 57 57 49'), blinks: true },
  proud: {
    eyes: (
      <>
        {line('M38 42Q42 35.5 46 42')}
        {line('M54 42Q58 35.5 62 42')}
      </>
    ),
    mouth: <Path d="M43 48H57Q57 57 50 57Q43 57 43 48Z" fill={INK} />,
    blinks: false,
  },
  worried: {
    eyes: (
      <>
        {round(3.3)}
        {line('M37 34.5L46 32', 2.4)}
        {line('M63 34.5L54 32', 2.4)}
      </>
    ),
    mouth: line('M45 54Q50 49.5 55 54'),
    blinks: true,
  },
  sleepy: { eyes: SHUT_EYES, mouth: <Circle cx={50} cy={51.5} r={2.2} fill={INK} />, blinks: false },
};

const BLINK_MS = 130;

interface MascotProps {
  mood: Mood;
  size?: number;
  /** Tappable by default: Penn hops and blinks. Decorative uses pass false. */
  interactive?: boolean;
}

export function Mascot({ mood, size = 72, interactive = true }: MascotProps) {
  const reduceMotion = useReducedMotion();
  const lift = useSharedValue(0);
  const tilt = useSharedValue(0);
  const [blinking, setBlinking] = useState(false);
  const face = FACES[mood];

  /** One hop and a wobble: Penn's way of saying "noticed". Never loops. */
  const react = useCallback(() => {
    if (reduceMotion) return;
    lift.set(withSequence(withTiming(-size * 0.14, { duration: 130 }), withSpring(0, { damping: 9, stiffness: 260 })));
    tilt.set(withSequence(withTiming(-7, { duration: 90 }), withTiming(6, { duration: 120 }), withSpring(0, { damping: 8, stiffness: 240 })));
  }, [lift, tilt, reduceMotion, size]);

  // A change of mood is news, so Penn reacts to it.
  useEffect(() => {
    react();
  }, [mood, react]);

  useEffect(() => {
    if (!blinking) return;
    const timer = setTimeout(() => setBlinking(false), BLINK_MS);
    return () => clearTimeout(timer);
  }, [blinking]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }, { rotate: `${tilt.get()}deg` }],
  }));

  const drawing = (
    <Animated.View style={motion}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Ink outline: lime alone is too close to the cream background to hold its shape. */}
        <Path d={PENN_BODY_PATH} fill={BODY} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
        <Path d={PENN_FOLD_PATH} fill={FOLD} />
        <Path d="M35 65H65M35 72H53" stroke={INK} strokeOpacity={0.26} strokeWidth={3} strokeLinecap="round" />
        {blinking && face.blinks ? SHUT_EYES : face.eyes}
        {face.mouth}
      </Svg>
    </Animated.View>
  );

  if (!interactive) return drawing;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${MASCOT_NAME}, looking ${mood}. Tap to say hello`}
      hitSlop={6}
      onPress={() => {
        tick();
        setBlinking(true);
        react();
      }}
    >
      {drawing}
    </Pressable>
  );
}
