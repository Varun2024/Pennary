import { ScrollView, StyleSheet, View } from 'react-native';

import { addDays, cycleRange, MAX_START_DAY, monthLabel, ordinal, relativeDay, shiftMonth, shortDate } from '@/lib/dates';
import { keypadDisplay, keypadPress } from '@/lib/money';
import type { Category } from '@/lib/types';
import { CATEGORY_COLORS, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, PICKABLE_ICONS } from '@/ui/Icon';
import { Keypad } from '@/ui/Keypad';
import { Chip, Tile } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Text } from '@/ui/Text';

interface AmountPadProps {
  text: string;
  onChange: (text: string) => void;
  caption?: string;
}

export function AmountPad({ text, onChange, caption }: AmountPadProps) {
  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.amount} accessibilityLabel={`Amount ${keypadDisplay(text)} rupees`} accessibilityLiveRegion="polite">
        <Text variant="title" color="inkSoft" style={{ marginBottom: 6 }}>₹</Text>
        <Text variant="hero" tabular color={text === '' ? 'inkSoft' : 'ink'} numberOfLines={1} adjustsFontSizeToFit>
          {keypadDisplay(text)}
        </Text>
      </View>
      {caption ? <Text variant="caption" color="inkSoft" center>{caption}</Text> : null}
      <Keypad onKey={(key) => onChange(keypadPress(text, key))} />
    </View>
  );
}

interface CategoryPickerProps {
  categories: readonly Category[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onNew?: () => void;
}

export function CategoryPicker({ categories, selectedId, onSelect, onNew }: CategoryPickerProps) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.pickerRow}>
      {categories.map((category) => {
        const selected = category.id === selectedId;
        return (
          <Pressy
            key={category.id}
            label={category.name}
            accessibilityState={{ selected }}
            onPress={() => onSelect(category.id)}
            style={[styles.pick, { backgroundColor: selected ? theme.surface : 'transparent', borderColor: selected ? theme.ink : 'transparent' }]}
          >
            <Tile icon={category.icon} color={category.color} />
            <Text variant="caption" color={selected ? 'ink' : 'inkSoft'} numberOfLines={1}>{category.name}</Text>
          </Pressy>
        );
      })}
      {onNew ? (
        <Pressy label="New category" onPress={onNew} style={[styles.pick, { borderColor: 'transparent' }]}>
          <View style={[styles.newTile, { borderColor: theme.inkSoft }]}>
            <Icon name="plus" color={theme.inkSoft} size={20} />
          </View>
          <Text variant="caption" color="inkSoft">New</Text>
        </Pressy>
      ) : null}
    </ScrollView>
  );
}

interface DayStepperProps {
  day: string;
  today: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
}

/** Date choice without a system picker: step a day at a time, or a week with the outer arrows. */
export function DayStepper({ day, today, onChange, min, max }: DayStepperProps) {
  const theme = useTheme();
  const step = (n: number, icon: 'back' | 'forward', label: string, double = false) => {
    const target = addDays(day, n);
    const blocked = (min !== undefined && target < min) || (max !== undefined && target > max);
    return (
      <Pressy label={label} disabled={blocked} onPress={() => onChange(target)} style={[styles.step, { backgroundColor: theme.sunken }]}>
        <View style={{ flexDirection: 'row' }}>
          <Icon name={icon} color={theme.ink} size={16} />
          {double ? <View style={{ marginLeft: -9 }}><Icon name={icon} color={theme.ink} size={16} /></View> : null}
        </View>
      </Pressy>
    );
  };
  return (
    <View style={styles.stepper}>
      {step(-7, 'back', 'One week earlier', true)}
      {step(-1, 'back', 'One day earlier')}
      <View style={[styles.stepLabel, { backgroundColor: theme.surface, borderColor: theme.line }]} accessibilityLiveRegion="polite">
        <Icon name="calendar" color={theme.inkSoft} size={18} />
        <Text variant="label">{relativeDay(day, today)}</Text>
      </View>
      {step(1, 'forward', 'One day later')}
      {step(7, 'forward', 'One week later', true)}
    </View>
  );
}

/** The day of the month the budget month starts on, stepped one day at a time between the 1st and the 28th. */
export function StartDayStepper({ day, onChange }: { day: number; onChange: (day: number) => void }) {
  const theme = useTheme();
  const step = (n: number, icon: 'back' | 'forward', label: string) => {
    const target = day + n;
    return (
      <Pressy label={label} disabled={target < 1 || target > MAX_START_DAY} onPress={() => onChange(target)} style={[styles.step, { backgroundColor: theme.sunken }]}>
        <Icon name={icon} color={theme.ink} size={16} />
      </Pressy>
    );
  };
  return (
    <View style={styles.stepper}>
      {step(-1, 'back', 'Start one day earlier')}
      <View style={[styles.stepLabel, { backgroundColor: theme.surface, borderColor: theme.line }]} accessibilityLiveRegion="polite">
        <Icon name="calendar" color={theme.inkSoft} size={18} />
        <Text variant="label">Starts on the {ordinal(day)}</Text>
      </View>
      {step(1, 'forward', 'Start one day later')}
    </View>
  );
}

const MONTHS_SHOWN = 12;

interface MonthChipsProps {
  /** The running budget month as 'YYYY-MM', and the day of the month it starts on. */
  thisMonth: string;
  start: number;
  /** Months back from the running one. */
  back: number;
  onChange: (back: number) => void;
}

/** Months as named chips, newest first: arrows here read as "go back" rather than "change month". */
export function MonthChips({ thisMonth, start, back, onChange }: MonthChipsProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.months} contentContainerStyle={styles.monthRow}>
      {Array.from({ length: MONTHS_SHOWN }, (_, i) => i).map((i) => (
        <Chip
          key={i}
          label={i === 0 ? 'This month' : start === 1 ? monthLabel(shiftMonth(thisMonth, -i)) : `From ${shortDate(cycleRange(shiftMonth(thisMonth, -i), start).start)}`}
          selected={i === back}
          onPress={() => onChange(i)}
        />
      ))}
    </ScrollView>
  );
}

interface LookPickerProps {
  icon: string;
  color: string;
  onIcon: (icon: string) => void;
  onColor?: (color: string) => void;
}

export function LookPicker({ icon, color, onIcon, onColor }: LookPickerProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.grid}>
        {PICKABLE_ICONS.map((name) => {
          const selected = name === icon;
          return (
            <Pressy
              key={name}
              label={`${name} icon`}
              accessibilityState={{ selected }}
              onPress={() => onIcon(name)}
              style={[styles.iconCell, { backgroundColor: selected ? color : theme.surface }]}
            >
              <Icon name={name} color={selected ? '#FFFFFF' : theme.ink} size={22} />
            </Pressy>
          );
        })}
      </View>
      {onColor ? (
        <View style={styles.grid}>
          {CATEGORY_COLORS.map((swatch, index) => {
            const selected = swatch === color;
            return (
              <Pressy
                key={swatch}
                label={`Colour ${index + 1}`}
                accessibilityState={{ selected }}
                onPress={() => onColor(swatch)}
                style={[styles.swatch, { borderColor: selected ? theme.ink : 'transparent' }]}
              >
                <View style={[styles.swatchFill, { backgroundColor: swatch }]}>
                  {selected ? <Icon name="check" color="#FFFFFF" size={16} /> : null}
                </View>
              </Pressy>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  amount: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6, minHeight: 60 },
  bleed: { marginHorizontal: -space.xl },
  months: { marginHorizontal: -space.xl, flexGrow: 0 },
  monthRow: { paddingHorizontal: space.xl, gap: space.sm },
  pickerRow: { paddingHorizontal: space.xl, gap: 2 },
  pick: { alignItems: 'center', gap: 6, width: 68, paddingVertical: space.sm, borderRadius: radius.control, borderWidth: 1.5 },
  newTile: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepper: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  step: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  stepLabel: {
    flex: 1,
    height: 44,
    borderRadius: radius.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  iconCell: { width: 46, height: 46, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatchFill: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
