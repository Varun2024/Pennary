import { StyleSheet, View } from 'react-native';

import { calendarWeeks, parts, relativeDay } from '@/lib/dates';
import { compactINR, formatINR } from '@/lib/money';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Pressy } from '@/ui/Pressy';
import { Text } from '@/ui/Text';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** The lightest and heaviest tint of a day with spending. Capped so ink text stays readable on it. */
const SHADE_MIN = 0.05;
const SHADE_MAX = 0.2;

interface MonthGridProps {
  /** Budget month as 'YYYY-MM', with the day of the month it starts on. */
  month: string;
  startDay: number;
  today: string;
  /** Spend in paise for each day that has any. */
  totals: ReadonlyMap<string, number>;
  /** Days marked as no-spend days, which get a stamp. */
  noSpend: ReadonlySet<string>;
  selected: string | null;
  onSelect: (day: string) => void;
}

/**
 * One budget month as a calendar, Monday first. A day's tint deepens with its spend against
 * the month's heaviest day, so costly days stand out before any number is read.
 */
export function MonthGrid({ month, startDay, today, totals, noSpend, selected, onSelect }: MonthGridProps) {
  const theme = useTheme();
  const weeks = calendarWeeks(month, startDay);
  const heaviest = Math.max(0, ...weeks.flat().map((day) => (day === null ? 0 : (totals.get(day) ?? 0))));
  return (
    <View>
      {/* The letters only label columns; each day cell already reads out its own weekday. */}
      <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((letter, index) => (
          <Text key={index} variant="caption" color="inkSoft" center style={styles.cell}>{letter}</Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((day, column) => {
            if (day === null) return <View key={column} style={styles.cell} />;
            const total = totals.get(day) ?? 0;
            const isSelected = day === selected;
            const future = day > today;
            const stamped = total === 0 && noSpend.has(day);
            return (
              <Pressy
                key={day}
                label={`${relativeDay(day, today)}, ${total > 0 ? `${formatINR(total)} spent` : stamped ? 'no-spend day' : 'nothing logged'}`}
                accessibilityState={{ selected: isSelected }}
                disabled={future}
                onPress={() => onSelect(day)}
                style={[styles.cell, styles.day, { borderColor: day === today ? theme.ink : 'transparent', opacity: future ? 0.35 : 1 }]}
              >
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    styles.fill,
                    { backgroundColor: theme.ink, opacity: isSelected ? 1 : total > 0 ? SHADE_MIN + (SHADE_MAX - SHADE_MIN) * (total / heaviest) : 0 },
                  ]}
                />
                <Text variant="label" color={isSelected ? 'bg' : 'ink'} tabular>{parts(day).d}</Text>
                {stamped ? (
                  // A tilted stamp, like one pressed onto a paper diary by hand.
                  <View style={[styles.stamp, { borderColor: isSelected ? theme.bg : theme.good }]}>
                    <Icon name="check" color={isSelected ? theme.bg : theme.good} size={10} />
                  </View>
                ) : (
                  <Text variant="caption" color={isSelected ? 'bg' : 'ink'} tabular numberOfLines={1} style={styles.amount}>
                    {total > 0 ? compactINR(total) : ' '}
                  </Text>
                )}
              </Pressy>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 2, marginBottom: 2 },
  cell: { flex: 1 },
  day: { minHeight: 52, borderRadius: radius.control, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  fill: { borderRadius: radius.control - 2 },
  amount: { fontSize: 11, lineHeight: 14 },
  stamp: { width: 18, height: 14, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] },
});
