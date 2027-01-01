import { StyleSheet, View } from 'react-native';

import { calendarWeeks, parts, relativeDay } from '@/lib/dates';
import { compactINR, formatINR } from '@/lib/money';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Pressy } from '@/ui/Pressy';
import { Text } from '@/ui/Text';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface MonthGridProps {
  /** Budget month as 'YYYY-MM', with the day of the month it starts on. */
  month: string;
  startDay: number;
  today: string;
  /** Spend in paise for each day that has any. */
  totals: ReadonlyMap<string, number>;
  selected: string | null;
  onSelect: (day: string) => void;
}

/** One budget month as a calendar, Monday first, with each day's spend under its number. */
export function MonthGrid({ month, startDay, today, totals, selected, onSelect }: MonthGridProps) {
  const theme = useTheme();
  return (
    <View>
      {/* The letters only label columns; each day cell already reads out its own weekday. */}
      <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((letter, index) => (
          <Text key={index} variant="caption" color="inkSoft" center style={styles.cell}>{letter}</Text>
        ))}
      </View>
      {calendarWeeks(month, startDay).map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((day, column) => {
            if (day === null) return <View key={column} style={styles.cell} />;
            const total = totals.get(day) ?? 0;
            const isSelected = day === selected;
            const future = day > today;
            return (
              <Pressy
                key={day}
                label={`${relativeDay(day, today)}, ${total > 0 ? `${formatINR(total)} spent` : 'nothing logged'}`}
                accessibilityState={{ selected: isSelected }}
                disabled={future}
                onPress={() => onSelect(day)}
                style={[
                  styles.cell,
                  styles.day,
                  { borderColor: day === today ? theme.ink : 'transparent', backgroundColor: isSelected ? theme.ink : 'transparent', opacity: future ? 0.35 : 1 },
                ]}
              >
                <Text variant="label" color={isSelected ? 'bg' : 'ink'} tabular>{parts(day).d}</Text>
                <Text variant="caption" color={isSelected ? 'bg' : 'inkSoft'} tabular numberOfLines={1} style={styles.amount}>
                  {total > 0 ? compactINR(total) : ' '}
                </Text>
              </Pressy>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  cell: { flex: 1 },
  day: { minHeight: 52, borderRadius: radius.control, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  amount: { fontSize: 11, lineHeight: 14 },
});
