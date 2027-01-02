import { useEffect, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { font, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import type { Mood } from '@/lib/mascot';

import { Icon } from './Icon';
import { Mascot } from './Mascot';
import { Pressy } from './Pressy';
import { Text } from './Text';
import { useUi } from './uiStore';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** 'primary' is the lime action and appears once per surface. */
  kind?: 'primary' | 'quiet' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, kind = 'primary', disabled, style }: ButtonProps) {
  const theme = useTheme();
  const bg = kind === 'primary' ? theme.accent : kind === 'quiet' ? theme.sunken : 'transparent';
  const color = kind === 'primary' ? 'onAccent' : kind === 'danger' ? 'bad' : 'ink';
  return (
    <Pressy label={label} onPress={onPress} disabled={disabled} style={[styles.button, { backgroundColor: bg }, style]}>
      <Text variant="bodyStrong" color={color}>{label}</Text>
    </Pressy>
  );
}

interface TileProps {
  icon: string;
  color: string;
  size?: number;
}

/** A category's coloured square. The colour is the category's identity across lists and charts. */
export function Tile({ icon, color, size = 42 }: TileProps) {
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: color, borderRadius: size * 0.3 }]}>
      <Icon name={icon} color="#FFFFFF" size={size * 0.55} />
    </View>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
}

export function Field({ label, style, ...rest }: FieldProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" color="inkSoft">{label}</Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        placeholderTextColor={theme.inkSoft}
        selectionColor={theme.ink}
        style={[
          styles.field,
          { backgroundColor: theme.surface, borderColor: theme.line, color: theme.ink },
          style,
        ]}
      />
    </View>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressy
      label={label}
      onPress={onPress}
      accessibilityState={{ selected }}
      style={[styles.chip, { backgroundColor: selected ? theme.ink : theme.surface, borderColor: selected ? theme.ink : theme.line }]}
    >
      <Text variant="label" color={selected ? 'bg' : 'ink'}>{label}</Text>
    </Pressy>
  );
}

/** The tear line of a paper bill. Pennary's recurring mark: it splits a figure from its stub. */
export function Perforation({ color }: { color: string }) {
  return (
    <Svg height={2} width="100%">
      <Line x1={0} y1={1} x2="100%" y2={1} stroke={color} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />
    </Svg>
  );
}

export function InlineError({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text variant="label" color="bad" accessibilityLiveRegion="polite" accessibilityRole="alert">
      {text}
    </Text>
  );
}

interface EmptyProps {
  icon: string;
  /** Shows Penn in this mood in place of the icon. */
  mascot?: Mood;
  title: string;
  body: string;
  action?: ReactNode;
}

export function Empty({ icon, mascot, title, body, action }: EmptyProps) {
  const theme = useTheme();
  return (
    <View style={[styles.empty, { borderColor: theme.line }]}>
      {mascot ? <Mascot mood={mascot} size={84} /> : <Icon name={icon} color={theme.inkSoft} size={34} />}
      <Text variant="heading" center>{title}</Text>
      <Text color="inkSoft" center>{body}</Text>
      {action}
    </View>
  );
}

interface HeaderProps {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}

export function ScreenHeader({ title, onBack, right }: HeaderProps) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressy label="Back" onPress={onBack} style={[styles.round, { backgroundColor: theme.sunken }]}>
          <Icon name="back" color={theme.ink} size={20} />
        </Pressy>
      ) : null}
      <Text variant="display" style={{ flex: 1 }} accessibilityRole="header">{title}</Text>
      {right}
    </View>
  );
}

/** The sign-off at the foot of a screen, in the manner of Indian consumer apps. */
export function MadeBy() {
  const theme = useTheme();
  return (
    <View style={styles.madeBy} accessible accessibilityLabel="Made with love by Varun Shukla">
      <Text variant="caption" color="inkSoft">Made with</Text>
      <Icon name="heart" color={theme.bad} size={14} />
      <Text variant="caption" color="inkSoft">by Varun Shukla</Text>
    </View>
  );
}

const NOTICE_MS = 3200;
/** Failures say what to do next, which takes longer to read than a confirmation. */
const BAD_NOTICE_MS = 7000;

/** Short confirmation or failure message above the tab bar. */
export function NoticeHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const notice = useUi((s) => s.notice);
  const clearNotice = useUi((s) => s.clearNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => clearNotice(notice.id), notice.tone === 'bad' ? BAD_NOTICE_MS : NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);

  if (!notice) return null;
  return (
    <Animated.View
      key={notice.id}
      entering={reduceMotion ? undefined : FadeInDown.duration(180)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(140)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { bottom: insets.bottom + 104, backgroundColor: notice.tone === 'bad' ? theme.bad : theme.ink }]}
    >
      <Text variant="label" color="bg" center>{notice.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  tile: { alignItems: 'center', justifyContent: 'center' },
  field: {
    minHeight: 50,
    borderRadius: radius.control,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    fontFamily: font.bodyMedium,
    fontSize: 16,
  },
  chip: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.control, borderWidth: 1, justifyContent: 'center' },
  empty: {
    alignItems: 'center',
    gap: space.sm,
    padding: space.xl,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  madeBy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: space.xxl },
  round: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 420,
    marginHorizontal: space.xl,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.control,
  },
});
