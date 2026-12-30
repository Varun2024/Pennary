import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { categoryOf, TxRow } from '@/features/TxRow';
import { billStatus, statusLabel } from '@/lib/bills';
import { categoryLimits } from '@/lib/budgets';
import { diffDays, monthOf, shortDate, weekdayOf } from '@/lib/dates';
import { checkedInDays, daySpend, safeToSpend, streak } from '@/lib/insights';
import { mascotSay } from '@/lib/mascot';
import { formatINR, formatRupees } from '@/lib/money';
import { noteForDay } from '@/lib/notes';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Perforation, Tile } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Pressy } from '@/ui/Pressy';
import { Screen, useCountUp, useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

const HERO_OVER = '#FF8A73';
const UPCOMING_DAYS = 7;

export default function Today() {
  const theme = useTheme();
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const categories = useStore((s) => s.categories);
  const noSpendDays = useStore((s) => s.noSpendDays);
  const settings = useStore((s) => s.settings);
  const markNoSpend = useStore((s) => s.markNoSpend);

  const todayTxs = txs.filter((tx) => tx.day === today);
  const run = streak(checkedInDays(txs, noSpendDays), today);
  const markedNoSpend = noSpendDays.includes(today);
  const upcoming = bills.filter((bill) => diffDays(today, bill.nextDue) <= UPCOMING_DAYS);
  const playedToday = settings.gameLastDay === today;
  const limits = categoryLimits(categories, txs, monthOf(today));
  const worstOver = limits.find((limit) => limit.state === 'over');
  const worstNear = limits.find((limit) => limit.state === 'near');
  const penn = mascotSay({
    categoryOver: worstOver ? { name: worstOver.name, by: -worstOver.left } : undefined,
    categoryNear: worstNear ? { name: worstNear.name, left: worstNear.left } : undefined,
    hasHistory: txs.length > 0,
    hasBudget: settings.budget > 0,
    leftToday: safeToSpend(settings.budget, txs, bills, today).leftToday,
    loggedToday: todayTxs.length,
    noSpendMarked: markedNoSpend,
    streak: run,
    overdueBills: bills.filter((bill) => bill.nextDue < today).length,
  });

  return (
    <Screen tabbed>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">Pennary</Text>
          <Text variant="caption" color="inkSoft">{weekdayOf(today)}, {shortDate(today)}</Text>
        </View>
        {run > 0 ? (
          <View accessible style={[styles.streak, { backgroundColor: theme.sunken }]} accessibilityLabel={`${run} day logging streak`}>
            <Icon name="flame" color={theme.ink} size={18} />
            <Text variant="label" tabular>{run}</Text>
          </View>
        ) : null}
        <Pressy label="Settings" onPress={() => router.push('/settings')} style={[styles.square, { backgroundColor: theme.sunken }]}>
          <Icon name="sliders" color={theme.ink} size={20} />
        </Pressy>
      </View>

      <Hero today={today} />

      <View style={styles.penn}>
        <Mascot mood={penn.mood} size={68} />
        <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.line }]} accessibilityLiveRegion="polite">
          <Text variant="bodyStrong">{penn.line}</Text>
        </View>
      </View>

      {upcoming.length > 0 ? (
        <View style={styles.section}>
          <Text variant="heading">Bills coming up</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}>
            {upcoming.map((bill) => {
              const status = billStatus(bill.nextDue, today);
              const category = categoryOf(categories, bill.categoryId);
              const urgent = status.kind === 'overdue' || status.kind === 'today';
              return (
                <Pressy
                  key={bill.id}
                  label={`${bill.name}, ${formatINR(bill.amount)}, ${statusLabel(status)}. Open bills`}
                  sink={0.97}
                  onPress={() => router.navigate('/bills')}
                  style={[styles.billCard, { backgroundColor: theme.surface, borderColor: urgent ? theme.bad : theme.line }]}
                >
                  <Tile icon={category.icon} color={category.color} size={34} />
                  <Text variant="bodyStrong" numberOfLines={1}>{bill.name}</Text>
                  <Text variant="heading" tabular>{formatINR(bill.amount)}</Text>
                  <Text variant="caption" color={urgent ? 'bad' : 'inkSoft'}>{statusLabel(status)}</Text>
                </Pressy>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text variant="heading">Today</Text>
          {txs.length > 0 ? (
            <Pressy label="All expenses" onPress={() => router.push('/history')} style={styles.link}>
              <Text variant="label" color="inkSoft">All expenses</Text>
              <Icon name="forward" color={theme.inkSoft} size={14} />
            </Pressy>
          ) : null}
        </View>
        {todayTxs.length > 0 ? (
          <View>{todayTxs.map((tx) => <TxRow key={tx.id} tx={tx} categories={categories} />)}</View>
        ) : markedNoSpend ? (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
            <Text variant="bodyStrong">No-spend day marked</Text>
            <Text color="inkSoft">Your streak counts it. If something comes up, add it and the mark is removed.</Text>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
            <Text variant="bodyStrong">Nothing logged yet today</Text>
            <Text color="inkSoft">Tap the lime button when you pay for something. If the day ends with no spending, mark it.</Text>
            <Button label="I spent nothing today" kind="quiet" onPress={() => void attempt(() => markNoSpend(today), 'No-spend day marked')} />
          </View>
        )}
      </View>

      <View style={[styles.note, { borderColor: theme.line }]}>
        <Text variant="caption" color="inkSoft">Today&apos;s money habit</Text>
        <Text variant="heading" style={{ lineHeight: 26 }}>{noteForDay(today)}</Text>
      </View>

      <Pressy
        label="Play Higher or lower"
        sink={0.98}
        onPress={() => router.push('/play')}
        style={[styles.game, { backgroundColor: theme.sunken }]}
      >
        <Icon name="dice" color={theme.ink} size={30} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Higher or lower</Text>
          <Text variant="caption" color="inkSoft">
            {playedToday
              ? `You scored ${settings.gameLastScore} today. Best: ${settings.gameBest}`
              : 'Five quick questions about your own spending'}
          </Text>
        </View>
        <Icon name="forward" color={theme.ink} size={18} />
      </Pressy>
    </Screen>
  );
}

function Hero({ today }: { today: string }) {
  const theme = useTheme();
  const openSheet = useUi((s) => s.openSheet);
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const budget = useStore((s) => s.settings.budget);

  const hasBudget = budget > 0;
  const safe = safeToSpend(budget, txs, bills, today);
  const spentToday = daySpend(txs, today);
  // Whole rupees, rounded down, so the headline never overstates what is left.
  const figure = Math.floor((hasBudget ? safe.leftToday : spentToday) / 100) * 100;
  const shown = useCountUp(Math.abs(figure));
  const over = hasBudget && figure < 0;

  return (
    <View style={[styles.hero, { backgroundColor: theme.heroBg }]}>
      <Text variant="label" color={theme.heroSoft}>
        {!hasBudget ? 'Spent today' : over ? 'Over today’s limit by' : 'Safe to spend today'}
      </Text>
      <Text
        variant="hero"
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
        color={over ? HERO_OVER : hasBudget ? theme.accent : theme.heroInk}
        accessibilityLabel={formatINR(Math.abs(figure))}
      >
        {formatINR(shown)}
      </Text>
      <View style={{ marginVertical: space.lg }}>
        <Perforation color={theme.heroSoft} />
      </View>
      {hasBudget ? (
        <View style={styles.stub}>
          <Stat label="Spent today" value={formatRupees(safe.spentToday)} />
          <Stat label={safe.monthLeft < 0 ? 'Over this month' : 'Left this month'} value={formatRupees(Math.abs(safe.monthLeft))} />
          <Stat label="Days left" value={String(safe.daysLeft)} narrow />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <Text color={theme.heroSoft}>
            Set a monthly budget and this card will tell you what you can spend each day, with your bills already held back.
          </Text>
          <Button label="Set monthly budget" onPress={() => openSheet({ kind: 'budget' })} />
        </View>
      )}
    </View>
  );
}

function Stat({ label, value, narrow }: { label: string; value: string; narrow?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flex: narrow ? 0.55 : 1, gap: 2 }}>
      <Text variant="caption" color={theme.heroSoft} numberOfLines={1}>{label}</Text>
      <Text variant="heading" tabular color={theme.heroInk} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xl },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: space.md, borderRadius: radius.control },
  square: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.hero, padding: space.xl, paddingTop: space.xl + 4 },
  stub: { flexDirection: 'row', gap: space.md },
  penn: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg },
  // The squared corner points at Penn, so the card reads as speech.
  bubble: { flex: 1, padding: space.lg, borderRadius: radius.card, borderBottomLeftRadius: 4, borderWidth: 1 },
  section: { marginTop: space.xxl, gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingLeft: space.md },
  bleed: { marginHorizontal: -space.xl },
  strip: { paddingHorizontal: space.xl, gap: space.md },
  billCard: { width: 148, padding: space.lg, borderRadius: radius.card, borderWidth: 1.5, gap: 4 },
  card: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: space.sm },
  note: { marginTop: space.xxl, paddingVertical: space.xl, borderTopWidth: 1, borderBottomWidth: 1, gap: space.sm },
  game: { marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card },
});
