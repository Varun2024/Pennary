import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from './Text';

const SIZE = 52;
const LINE = 56 / 52;
/** Width of one tabular digit of the display face, as a share of the font size. */
const DIGIT = 0.62;
/** Rough width of a comma or full stop, used only to decide when the figure must shrink. */
const MARK = 0.3;
const ROLL_MS = 520;
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

interface RollingNumberProps {
  /** The formatted figure, such as ₹1,240. */
  text: string;
  color: string;
}

/**
 * The headline figure as a counter: each digit is a reel that rolls to its new value, so a
 * change is seen as movement in the digits that changed. Shrinks to fit one line.
 */
export function RollingNumber({ text, color }: RollingNumberProps) {
  const [width, setWidth] = useState(0);
  const chars = [...text];
  const needed = chars.reduce((sum, char) => sum + (char === ',' || char === '.' ? MARK : DIGIT), 0) * SIZE;
  const size = width > 0 && needed > width ? Math.floor((SIZE * width) / needed) : SIZE;
  const line = Math.round(size * LINE);
  const glyph = { fontSize: size, lineHeight: line, letterSpacing: -size * 0.03 };

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.row, { height: line }]}
    >
      {chars.map((char, index) => {
        // Keyed from the right, so the units digit stays the units digit when the figure grows.
        const key = chars.length - index;
        return /\d/.test(char) ? (
          <Reel key={key} digit={Number(char)} line={line} width={Math.round(size * DIGIT)} glyph={glyph} color={color} />
        ) : (
          <Text key={key} variant="hero" color={color} style={glyph}>{char}</Text>
        );
      })}
    </View>
  );
}

interface ReelProps {
  digit: number;
  line: number;
  width: number;
  glyph: { fontSize: number; lineHeight: number; letterSpacing: number };
  color: string;
}

function Reel({ digit, line, width, glyph, color }: ReelProps) {
  const reduceMotion = useReducedMotion();
  const at = useSharedValue(digit);
  useEffect(() => {
    at.set(reduceMotion ? digit : withTiming(digit, { duration: ROLL_MS, easing: Easing.out(Easing.cubic) }));
  }, [at, digit, reduceMotion]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -at.get() * line }] }));

  return (
    <View style={{ height: line, width, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={roll}>
        {DIGITS.map((d) => (
          <Text key={d} variant="hero" tabular center color={color} style={[glyph, { width, height: line }]}>{d}</Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch', overflow: 'hidden' },
});
