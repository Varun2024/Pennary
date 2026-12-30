import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { categoryOf } from '@/features/TxRow';
import { categoryLimits, limitFor } from '@/lib/budgets';
import { monthLabel, monthOf, parts, shiftMonth, shortDate, toKey } from '@/lib/dates';
import { categoryBreakdown, dailySeries, monthSpend, monthToDateCompare } from '@/lib/insights';
import { formatINR } from '@/lib/money';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Bars, Donut, Progress, type Slice } from '@/ui/charts';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ScreenHeader, Tile } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Screen, useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

const MAX_SLICES = 5;

export default function Insights() {
  const theme = useTheme();
  const today = useToday();
  const thisMonth = monthOf(today);
  // Months back from the current one, so the screen follows the calendar if left open past month end.
  const [back, setBack] = useState(0);
  const month = shiftMonth(thisMonth, -back);
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const goalEntries = useStore((s) => s.goalEntries);
  const openSheet = useUi((s) => s.openSheet);

  const isCurrent = month === thisMonth;
  const total = monthSpend(txs, month);
  const breakdown = categoryBreakdown(txs, month);
  const series = dailySeries(txs, month);
  const todayIndex = parts(today).d - 1;
  const saved = goalEntries.filter((e) => e.day.startsWith(month)).reduce((sum, e) => sum + e.amount, 0);

  const head = breakdown.slice(0, MAX_SLICES);
  const rest = breakdown.slice(MAX_SLICES).reduce((sum, row) => sum + row.total, 0);
  const slices: Slice[] = head.map((row) => ({
    key: String(row.categoryId),
    value: row.total,
    color: categoryOf(categories, row.categoryId).color,
  }));
  if (rest > 0) slices.push({ key: 'rest', value: rest, color: theme.line });

  const limits = categoryLimits(categories, txs, month);
  const top = breakdown[0];
  const peak = series.reduce((best, value, index) => (value > (series[best] ?? 0) ? index : best), 0);
  const peakValue = series[peak] ?? 0;
  const [year, monthNumber] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];

  return (
    <Screen tabbed>
      <ScreenHeader title="Insights" />

      <View style={styles.switcher}>
        <Pressy label="Previous month" onPress={() => setBack(back + 1)} style={[styles.arrow, { backgroundColor: theme.sunken }]}>
          <Icon name="back" color={theme.ink} size={18} />
        </Pressy>
        <Text variant="heading" center style={{ flex: 1 }} accessibilityLiveRegion="polite">{monthLabel(month, true)}</Text>
        <Pressy label="Next month" disabled={isCurrent} onPress={() => setBack(back - 1)} style={[styles.arrow, { backgroundColor: theme.sunken }]}>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>
      </View>

      {total === 0 ? (
        <Empty
          icon="chart"
          mascot="sleepy"
          title={`Nothing logged in ${monthLabel(month)}`}
          body={isCurrent ? 'Add an expense with the lime button and this page starts filling in.' : 'Step to another month, or add a past expense from the lime button.'}
        />
      ) : (
        <>
          <Text variant="label" color="inkSoft">{isCurrent ? 'Spent so far' : 'Spent'}</Text>
          <Text variant="hero" tabular numberOfLines={1} adjustsFontSizeToFit>{formatINR(total)}</Text>
          {isCurrent ? <Compare today={today} /> : null}
          {saved !== 0 ? (
            <Text variant="caption" color="inkSoft" style={{ marginTop: 2 }}>
              {saved > 0 ? `${formatINR(saved)} moved into savings this month` : `${formatINR(-saved)} taken out of savings this month`}
            </Text>
          ) : null}

          {isCurrent ? null : (
            <Button
              label={`Play the ${monthLabel(month, true).split(' ')[0]} recap`}
              kind="quiet"
              style={{ marginTop: space.lg }}
              onPress={() => router.push({ pathname: '/recap', params: { month } })}
            />
          )}

          <View style={styles.block}>
            <Text variant="heading">Where did it go?</Text>
            <Text variant="caption" color="inkSoft">Tap a category to give it a monthly limit.</Text>
            <View style={{ alignItems: 'center', marginVertical: space.lg }}>
              <Donut slices={slices} replayKey={month}>
                {top ? (
                  <>
                    <Text variant="display" tabular>{Math.round(top.share * 100)}%</Text>
                    <Text variant="caption" color="inkSoft" numberOfLines={1} style={{ maxWidth: 110 }}>
                      {categoryOf(categories, top.categoryId).name}
                    </Text>
                  </>
                ) : null}
              </Donut>
            </View>
            <View style={{ gap: space.lg }}>
              {breakdown.map((row) => {
                const category = categoryOf(categories, row.categoryId);
                const limit = limitFor(limits, row.categoryId);
                return (
                  <Pressy
                    key={row.categoryId}
                    label={`${category.name}, ${formatINR(row.total)}. ${limit ? 'Change' : 'Set'} its monthly limit`}
                    sink={0.98}
                    onPress={() => openSheet({ kind: 'categoryBudget', categoryId: row.categoryId })}
                    style={styles.legendRow}
                  >
                    <Tile icon={category.icon} color={category.color} size={36} />
                    <View style={{ flex: 1, gap: 6 }}>
                      <View style={styles.legendText}>
                        <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{category.name}</Text>
                        <Text variant="caption" color="inkSoft" tabular>{Math.round(row.share * 100)}%</Text>
                        <Text variant="bodyStrong" tabular>{formatINR(row.total)}</Text>
                      </View>
                      {/* With a limit the bar measures the limit; without one, the share of the month. */}
                      <Progress value={limit ? limit.ratio : row.share} color={limit?.state === 'over' ? theme.bad : category.color} />
                      {limit ? (
                        <Text variant="caption" color={limit.state === 'ok' ? 'inkSoft' : 'bad'} tabular>
                          {limit.left >= 0
                            ? `${formatINR(limit.left)} left of a ${formatINR(limit.budget)} limit`
                            : `${formatINR(-limit.left)} past a ${formatINR(limit.budget)} limit`}
                        </Text>
                      ) : null}
                    </View>
                  </Pressy>
                );
              })}
            </View>
          </View>

          <View style={[styles.block, styles.panel, { backgroundColor: theme.surface, borderColor: theme.line }]}>
            <Text variant="heading">Which days cost the most?</Text>
            <Text variant="caption" color="inkSoft">
              Biggest day: {shortDate(toKey(year, monthNumber, peak + 1))}, {formatINR(peakValue)}
            </Text>
            <View style={{ marginTop: space.lg }}>
              <Bars values={series} highlight={isCurrent ? todayIndex : undefined} lastIndex={isCurrent ? todayIndex : series.length - 1} />
            </View>
            <View style={styles.axis}>
              <Text variant="caption" color="inkSoft">1</Text>
              <Text variant="caption" color="inkSoft">{Math.ceil(series.length / 2)}</Text>
              <Text variant="caption" color="inkSoft">{series.length}</Text>
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

function Compare({ today }: { today: string }) {
  const theme = useTheme();
  const txs = useStore((s) => s.txs);
  const { current, previous, throughDay } = monthToDateCompare(txs, today);
  if (previous === 0) return null;
  const delta = current - previous;
  if (delta === 0) {
    return <Text variant="label" color="inkSoft">Exactly level with the first {throughDay} days of last month</Text>;
  }
  const less = delta < 0;
  return (
    <View style={styles.compare}>
      <Icon name={less ? 'down' : 'up'} color={less ? theme.good : theme.bad} size={16} />
      <Text variant="label" color={less ? 'good' : 'bad'} style={{ flex: 1 }}>
        {formatINR(Math.abs(delta))} {less ? 'less' : 'more'} than the first {throughDay} {throughDay === 1 ? 'day' : 'days'} of last month
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  arrow: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  block: { marginTop: space.xxl },
  panel: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: 2 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  legendText: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
