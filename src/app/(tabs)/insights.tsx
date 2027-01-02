import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { MonthChips } from '@/features/parts';
import { categoryOf } from '@/features/TxRow';
import { categoryLimits, limitFor } from '@/lib/budgets';
import { addDays, cycleOf, cycleRange, diffDays, inPeriod, periodLabel, recapName, shiftMonth, shortDate } from '@/lib/dates';
import { categoryBreakdown, dailySeries, keptOfIncome, monthSpend, monthToDateCompare } from '@/lib/insights';
import { formatINR } from '@/lib/money';
import { paidWithBreakdown, payLabel } from '@/lib/pay';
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
  const start = useStore((s) => s.settings.budgetStart);
  const thisMonth = cycleOf(today, start);
  // Months back from the current one, so the screen follows the calendar if left open past month end.
  const [back, setBack] = useState(0);
  const month = shiftMonth(thisMonth, -back);
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const goalEntries = useStore((s) => s.goalEntries);
  const openSheet = useUi((s) => s.openSheet);

  const isCurrent = month === thisMonth;
  const income = useStore((s) => s.settings.income);
  const range = cycleRange(month, start);
  const total = monthSpend(txs, month, start);
  const breakdown = categoryBreakdown(txs, month, start);
  const kept = keptOfIncome(income, total);
  const series = dailySeries(txs, month, start);
  const todayIndex = diffDays(range.start, today);
  const saved = goalEntries.filter((e) => e.day >= range.start && e.day <= range.end).reduce((sum, e) => sum + e.amount, 0);

  const head = breakdown.slice(0, MAX_SLICES);
  const rest = breakdown.slice(MAX_SLICES).reduce((sum, row) => sum + row.total, 0);
  const slices: Slice[] = head.map((row) => ({
    key: String(row.categoryId),
    value: row.total,
    color: categoryOf(categories, row.categoryId).color,
  }));
  if (rest > 0) slices.push({ key: 'rest', value: rest, color: theme.line });

  const limits = categoryLimits(categories, txs, month, start);
  const paid = paidWithBreakdown(txs, month, start);
  const top = breakdown[0];
  const peak = series.reduce((best, value, index) => (value > (series[best] ?? 0) ? index : best), 0);
  const peakValue = series[peak] ?? 0;

  return (
    <Screen tabbed>
      <ScreenHeader title="Insights" />

      <View style={{ marginBottom: space.lg }}>
        <MonthChips thisMonth={thisMonth} start={start} back={back} onChange={setBack} />
      </View>
      <Text variant="heading" accessibilityLiveRegion="polite" style={{ marginBottom: space.md }}>{periodLabel(month, start, true)}</Text>

      {total === 0 ? (
        <Empty
          icon="chart"
          mascot="sleepy"
          title={`Nothing logged ${inPeriod(month, start)}`}
          body={isCurrent ? 'Add an expense and this page starts filling in.' : 'Step to another month, or add a past expense.'}
          action={<Button label="Add an expense" onPress={() => openSheet({ kind: 'expense' })} style={{ alignSelf: 'stretch', marginTop: space.sm }} />}
        />
      ) : (
        <>
          <Text variant="label" color="inkSoft">{isCurrent ? 'Spent so far' : 'Spent'}</Text>
          <Text variant="hero" tabular numberOfLines={1} adjustsFontSizeToFit>{formatINR(total)}</Text>
          {isCurrent ? <Compare today={today} /> : null}
          {kept ? (
            <Text variant="label" color={kept.kept >= 0 ? 'good' : 'bad'} style={{ marginTop: 2 }}>
              {kept.kept >= 0
                ? `${isCurrent ? 'So far you have kept' : 'You kept'} ${formatINR(kept.kept)} of your ${formatINR(income)} income (${Math.round(kept.rate * 100)}%)`
                : `You spent ${formatINR(-kept.kept)} more than your ${formatINR(income)} income`}
            </Text>
          ) : null}
          {saved !== 0 ? (
            <Text variant="caption" color="inkSoft" style={{ marginTop: 2 }}>
              {saved > 0 ? `${formatINR(saved)} moved into savings this month` : `${formatINR(-saved)} taken out of savings this month`}
            </Text>
          ) : null}

          {isCurrent ? null : (
            <Button
              label={`Play the ${recapName(month, start)}`}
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

          {paid.length > 0 ? (
            <View style={styles.block}>
              <Text variant="heading">How did you pay?</Text>
              <View style={{ gap: space.md, marginTop: space.md }}>
                {paid.map((row) => (
                  <View key={row.paidWith} style={{ gap: 6 }}>
                    <View style={styles.legendText}>
                      <Text variant="bodyStrong" style={{ flex: 1 }}>{payLabel(row.paidWith)}</Text>
                      <Text variant="caption" color="inkSoft" tabular>{Math.round((row.total / total) * 100)}%</Text>
                      <Text variant="bodyStrong" tabular>{formatINR(row.total)}</Text>
                    </View>
                    <Progress value={row.total / total} color={row.paidWith === '' ? theme.line : theme.ink} />
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={[styles.block, styles.panel, { backgroundColor: theme.surface, borderColor: theme.line }]}>
            <Text variant="heading">Which days cost the most?</Text>
            <Text variant="caption" color="inkSoft">
              Biggest day: {shortDate(addDays(range.start, peak))}, {formatINR(peakValue)}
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
  const start = useStore((s) => s.settings.budgetStart);
  const { current, previous, throughDay } = monthToDateCompare(txs, today, start);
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
  compare: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  block: { marginTop: space.xxl },
  panel: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: 2 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  legendText: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
