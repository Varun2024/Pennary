import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { font, type Palette } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const VARIANTS = {
  hero: { fontFamily: font.display, fontSize: 52, lineHeight: 56, letterSpacing: -1.5 },
  display: { fontFamily: font.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.8 },
  title: { fontFamily: font.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.4 },
  heading: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 23, letterSpacing: -0.2 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.bodySemi, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.bodyMedium, fontSize: 12.5, lineHeight: 17 },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof VARIANTS;

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** A palette key, or any colour string for text sitting on a category tile. */
  color?: keyof Palette | (string & {});
  /** Fixed-width digits, so amounts line up and do not jitter while they change. */
  tabular?: boolean;
  center?: boolean;
}

export function Text({ variant = 'body', color = 'ink', tabular, center, style, ...rest }: TextProps) {
  const theme = useTheme();
  const resolved = color in theme ? theme[color as keyof Palette] : color;
  return (
    <RNText
      {...rest}
      style={[
        VARIANTS[variant],
        { color: resolved },
        tabular && { fontVariant: ['tabular-nums'] },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
