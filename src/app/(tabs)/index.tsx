import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useStore } from '@/data/store';
import { SmsSuggestions } from '@/features/SmsSuggestions';
import { categoryOf, TxRow } from '@/features/TxRow';
import { openFeature, useTipFacts } from '@/features/tour';
import { canScanToPay } from '@/features/autofill';
import { UpdateCard } from '@/features/updater';
import { billStatus, statusLabel } from '@/lib/bills';
import { categoryLimits } from '@/lib/budgets';
import { cycleOf, cycleRange, diffDays, recapName, shiftMonth, shortDate, weekdayOf } from '@/lib/dates';
import { checkedInDays, daySpend, monthSpend, safeToSpend, streak } from '@/lib/insights';
import { mascotSay, pennPose, type Mood } from '@/lib/mascot';
import { formatINR, formatRupees } from '@/lib/money';
import { noteForDay } from '@/lib/notes';
import { nextTip } from '@/lib/tips';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, MadeBy, Perforation, Tile } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Pressy } from '@/ui/Pressy';
import { RollingNumber } from '@/ui/RollingNumber';
import { Screen, useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

const HERO_OVER = '#FF8A73';
const UPCOMING_DAYS = 7;
const RECAP_DAYS = 7;
const PENN_SIZE = 64;

export default function Today() {
  const theme = useTheme();
  const today = useToday();
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const categories = useStore((s) => s.categories);
  const noSpendDays = useStore((s) => s.noSpendDays);
  const settings = useStore((s) => s.settings);
  const markNoSpend = useStore((s) => s.markNoSpend);
  const openSheet = useUi((s) => s.openSheet);

  const todayTxs = txs.filter((tx) => tx.day === today);
  const run = streak(checkedInDays(txs, noSpendDays), today);
  const markedNoSpend = noSpendDays.includes(today);
  const upcoming = bills.filter((bill) => diffDays(today, bill.nextDue) <= UPCOMING_DAYS);
  const playedToday = settings.gameLastDay === today;
  // Offered for the first week of a budget month, while the last one is still fresh.
  const start = settings.budgetStart;
  const thisMonth = cycleOf(today, start);
  const lastMonth = shiftMonth(thisMonth, -1);
  const recapReady = diffDays(cycleRange(thisMonth, start).start, today) < RECAP_DAYS && monthSpend(txs, lastMonth, start) > 0;
  const limits = categoryLimits(categories, txs, thisMonth, start);
  const worstOver = limits.find((limit) => limit.state === 'over');
  const worstNear = limits.find((limit) => limit.state === 'near');
  const penn = mascotSay({
    categoryOver: worstOver ? { name: worstOver.name, by: -worstOver.left } : undefined,
    categoryNear: worstNear ? { name: worstNear.name, left: worstNear.left } : undefined,
    hasHistory: txs.length > 0,
    hasBudget: settings.budget > 0,
    leftToday: safeToSpend(settings.budget, txs, bills, today, start).leftToday,
    loggedToday: todayTxs.length,
    noSpendMarked: markedNoSpend,
    streak: run,
    overdueBills: bills.filter((bill) => bill.nextDue < today).length,
  });
  const pose = pennPose(penn.mood, new Date().getHours());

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

      {/* Penn is drawn first, so the card covers whatever of Penn is not peeking over its edge. */}
      <View style={styles.heroWrap}>
        <PeekingPenn mood={pose.mood} peek={pose.peek} />
        <Hero today={today} />
      </View>

      <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.line }]} accessibilityLiveRegion="polite">
        <Text variant="caption" color="inkSoft">Penn says</Text>
        <Text variant="bodyStrong">{penn.line}</Text>
      </View>

      <Pressy
        label="Thinking of buying something? Check what it does to your month"
        sink={0.98}
        onPress={() => openSheet({ kind: 'buy' })}
        style={[styles.game, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, marginTop: space.md }]}
      >
        <Icon name="coin" color={theme.ink} size={28} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Thinking of buying something?</Text>
          <Text variant="caption" color="inkSoft">Type the price and see what it does to your month</Text>
        </View>
        <Icon name="forward" color={theme.ink} size={18} />
      </Pressy>

      {canScanToPay() ? (
        <Pressy
          label="Scan and pay. Pay a UPI code and log it in one go"
          sink={0.98}
          onPress={() => router.push('/pay')}
          style={[styles.game, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, marginTop: space.sm }]}
        >
          <Icon name="scan" color={theme.ink} size={28} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Scan and pay</Text>
            <Text variant="caption" color="inkSoft">Pay a UPI code and log it in one go. A trial for now</Text>
          </View>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>
      ) : null}

      <UpdateCard />
      <Reminder today={today} />

      <SmsSuggestions today={today} />

      {recapReady ? (
        <Pressy
          label={`Play your ${recapName(lastMonth, start)}`}
          sink={0.98}
          onPress={() => router.push({ pathname: '/recap', params: { month: lastMonth } })}
          style={[styles.game, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, marginTop: space.lg }]}
        >
          <Icon name="calendar" color={theme.ink} size={28} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Your {recapName(lastMonth, start)} is ready</Text>
            <Text variant="caption" color="inkSoft">Last month in five quick pages</Text>
          </View>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>
      ) : null}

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
            <Pressy label="All expenses" onPress={() => router.push('/history')} style={[styles.link, { backgroundColor: theme.sunken }]}>
              <Icon name="list" color={theme.ink} size={18} />
              <Text variant="label">All expenses</Text>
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

      <Pressy
        label="Missed something? Import a bank statement"
        sink={0.98}
        onPress={() => router.push('/import')}
        style={[styles.game, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, marginTop: space.lg }]}
      >
        <Icon name="receipt" color={theme.ink} size={28} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Missed something?</Text>
          <Text variant="caption" color="inkSoft">Import a bank statement to add what is not here</Text>
        </View>
        <Icon name="forward" color={theme.ink} size={18} />
      </Pressy>

      <Habit today={today} />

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

      <Pressy
        label="Play Near enough"
        sink={0.98}
        onPress={() => router.push('/guess')}
        style={[styles.game, { backgroundColor: theme.sunken, marginTop: space.sm }]}
      >
        <Icon name="coin" color={theme.ink} size={30} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Near enough</Text>
          <Text variant="caption" color="inkSoft">
            {settings.guessBest > 0 ? `Guess what you spent. Best: ${settings.guessBest}` : 'Guess how much you really spent'}
          </Text>
        </View>
        <Icon name="forward" color={theme.ink} size={18} />
      </Pressy>

      <MadeBy />
    </Screen>
  );
}

/**
 * The habit of the day, as its own dark slip so it cannot be mistaken for a list row.
 * Marking it read removes it for the rest of the day.
 */
function Habit({ today }: { today: string }) {
  const theme = useTheme();
  const read = useStore((s) => s.settings.habitDay === today);
  const markHabitRead = useStore((s) => s.markHabitRead);
  const note = noteForDay(today);

  // Once read, it is gone until tomorrow's habit.
  if (read) return null;
  return (
    <View style={[styles.habit, { backgroundColor: theme.heroBg }]}>
      <View style={styles.habitHead}>
        <Icon name="book" color={theme.accent} size={20} />
        <Text variant="label" color={theme.heroSoft} style={{ flex: 1 }}>Money habit of the day</Text>
      </View>
      <Text variant="title" color={theme.heroInk} style={{ lineHeight: 30 }}>{note}</Text>
      <Perforation color={theme.heroSoft} />
      <Pressy label="Got it. Mark today's habit as read" onPress={() => void attempt(() => markHabitRead(today))} style={styles.habitAction}>
        <Icon name="check" color={theme.accent} size={18} />
        <Text variant="bodyStrong" color={theme.accent}>Got it</Text>
      </Pressy>
    </View>
  );
}

/**
 * One reminder at a time about a part of Pennary not in use yet. "Got it" puts it away for
 * good; setting the thing up makes it stop applying on its own.
 */
function Reminder({ today }: { today: string }) {
  const theme = useTheme();
  const settings = useStore((s) => s.settings);
  const dismissTip = useStore((s) => s.dismissTip);
  const tip = nextTip(useTipFacts(), new Set(settings.dismissedTips), settings.tipDay, today);
  if (!tip) return null;

  return (
    <View style={[styles.card, styles.reminder, { backgroundColor: theme.surface, borderColor: theme.ink }]}>
      <View style={styles.reminderTop}>
        <Text variant="label" color="inkSoft">Reminder</Text>
        <Pressy label="See everything Pennary can do" onPress={() => router.push('/tour')} style={styles.reminderAll}>
          <Text variant="label" color="ink">All features</Text>
        </Pressy>
      </View>
      <Text variant="bodyStrong">{tip.title}</Text>
      <Text color="inkSoft">{tip.body}</Text>
      <View style={styles.reminderActions}>
        {tip.action ? <Button label={tip.action} style={{ flex: 1 }} onPress={() => openFeature(tip.id)} /> : null}
        <Button label="Got it" kind="quiet" style={{ flex: 1 }} onPress={() => void attempt(() => dismissTip(tip.id, today))} />
      </View>
    </View>
  );
}

/** Penn looking over the top edge of the Today card, rising or ducking as the news changes. */
function PeekingPenn({ mood, peek }: { mood: Mood; peek: number }) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(peek);
  useEffect(() => {
    shown.set(reduceMotion ? peek : withSpring(peek, { damping: 12, stiffness: 180 }));
  }, [shown, peek, reduceMotion]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: -shown.get() * PENN_SIZE }] }));
  return (
    <Animated.View style={[styles.peek, rise]}>
      <Mascot mood={mood} size={PENN_SIZE} />
    </Animated.View>
  );
}

function Hero({ today }: { today: string }) {
  const theme = useTheme();
  const txs = useStore((s) => s.txs);
  const bills = useStore((s) => s.bills);
  const budget = useStore((s) => s.settings.budget);
  const start = useStore((s) => s.settings.budgetStart);

  const hasBudget = budget > 0;
  const safe = safeToSpend(budget, txs, bills, today, start);
  const spentToday = daySpend(txs, today);
  // Whole rupees, rounded down, so the headline never overstates what is left.
  const figure = Math.floor((hasBudget ? safe.leftToday : spentToday) / 100) * 100;
  const over = hasBudget && figure < 0;

  return (
    <View style={[styles.hero, { backgroundColor: theme.heroBg }]}>
      <Text variant="label" color={theme.heroSoft}>
        {!hasBudget ? 'Spent today' : over ? 'Over today’s limit by' : 'Safe to spend today'}
      </Text>
      <RollingNumber text={formatINR(Math.abs(figure))} color={over ? HERO_OVER : hasBudget ? theme.accent : theme.heroInk} />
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
        <View style={styles.stub}>
          <Stat label="Spent this month" value={formatRupees(monthSpend(txs, cycleOf(today, start), start))} />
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
  // Room above the card for Penn's head, so it never covers the header buttons.
  heroWrap: { marginTop: space.md },
  peek: { position: 'absolute', top: 0, right: space.xl },
  // The squared corner points up at Penn, so the card reads as speech.
  bubble: { marginTop: space.md, padding: space.lg, borderRadius: radius.card, borderTopRightRadius: 4, borderWidth: 1, gap: 2 },
  section: { marginTop: space.xxl, gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // A filled pill, so the way into the full history is seen at a glance.
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.control },
  bleed: { marginHorizontal: -space.xl },
  strip: { paddingHorizontal: space.xl, gap: space.md },
  billCard: { width: 148, padding: space.lg, borderRadius: radius.card, borderWidth: 1.5, gap: 4 },
  card: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: space.sm },
  // A dashed edge sets a reminder apart from the lasting cards around it.
  reminder: { marginTop: space.lg, borderStyle: 'dashed', borderWidth: 1.5 },
  reminderTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reminderAll: { minHeight: 44, justifyContent: 'center', paddingLeft: space.md },
  reminderActions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  habit: { marginTop: space.xxl, padding: space.xl, borderRadius: radius.card, gap: space.md },
  habitHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  habitAction: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, alignSelf: 'flex-start', paddingRight: space.lg },
  game: { marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card },
});
