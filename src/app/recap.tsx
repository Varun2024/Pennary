import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { cycleOf, inPeriod, monthLabel, periodLabel, relativeDay, shiftMonth, todayKey } from '@/lib/dates';
import type { Mood } from '@/lib/mascot';
import { formatINR, formatRupees } from '@/lib/money';
import { monthRecap, type Recap } from '@/lib/recap';
import { dark, light, radius, space } from '@/theme/tokens';
import { Icon } from '@/ui/Icon';
import { Button } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Pressy } from '@/ui/Pressy';
import { Text } from '@/ui/Text';

type Page = { mood: Mood; lead: string; figure: string; detail: string };

/** One page per fact worth saying. Pages with nothing to report are left out. */
function pagesFor(recap: Recap, today: string, start: number): Page[] {
  // "In December", or "From 25 Dec to 24 Jan" when the budget month starts mid-month.
  const when = start === 1 ? `In ${monthLabel(recap.month, true).split(' ')[0] ?? ''}` : `From ${periodLabel(recap.month, start)}`;
  const before = start === 1 ? `in ${monthLabel(shiftMonth(recap.month, -1), true).split(' ')[0] ?? ''}` : 'the month before';
  const delta = recap.total - recap.previous;
  const pages: Page[] = [
    {
      mood: recap.previous > 0 && delta > 0 ? 'worried' : 'happy',
      lead: `${when} you spent`,
      figure: formatRupees(recap.total),
      detail:
        recap.previous === 0
          ? `Across ${recap.count} ${recap.count === 1 ? 'expense' : 'expenses'}.`
          : delta === 0
            ? `Exactly what you spent ${before}.`
            : `${formatRupees(Math.abs(delta))} ${delta < 0 ? 'less' : 'more'} than ${before}.`,
    },
  ];
  if (recap.top) {
    pages.push({
      mood: 'calm',
      lead: 'Most of it went to',
      figure: recap.top.name,
      detail: `${formatRupees(recap.top.total)}, which is ${Math.round(recap.top.share * 100)}% of the month.`,
    });
  }
  pages.push({
    mood: 'calm',
    lead: 'Your biggest day was',
    figure: relativeDay(recap.peak.day, today),
    detail: `${formatRupees(recap.peak.total)} in one day.`,
  });
  pages.push({
    mood: 'proud',
    lead: 'You kept the diary on',
    figure: `${recap.daysLogged} ${recap.daysLogged === 1 ? 'day' : 'days'}`,
    detail:
      recap.noSpendDays > 0
        ? `And marked ${recap.noSpendDays} no-spend ${recap.noSpendDays === 1 ? 'day' : 'days'}.`
        : 'Every logged day makes the next month easier to plan.',
  });
  if (recap.saved > 0) {
    pages.push({ mood: 'proud', lead: 'You put aside', figure: formatINR(recap.saved), detail: 'Moved into your savings goals.' });
  }
  return pages;
}

export default function RecapScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const params = useLocalSearchParams<{ month?: string }>();
  const today = todayKey();
  const start = useStore((s) => s.settings.budgetStart);
  // The month comes from the address, so it is checked before use.
  const month = typeof params.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : shiftMonth(cycleOf(today, start), -1);
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const goalEntries = useStore((s) => s.goalEntries);
  const noSpendDays = useStore((s) => s.noSpendDays);
  const [index, setIndex] = useState(0);

  const recap = monthRecap(txs, categories, goalEntries, noSpendDays, month, start);
  const pages = recap ? pagesFor(recap, today, start) : [];
  const page = pages[index];
  const last = index >= pages.length - 1;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }]}>
      <View style={styles.bars} accessibilityLabel={page ? `Page ${index + 1} of ${pages.length}` : undefined}>
        {pages.map((_, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i <= index ? light.accent : '#3A372F' }]} />
        ))}
      </View>
      <View style={styles.top}>
        <Text variant="label" color={light.heroSoft} style={{ flex: 1 }}>{periodLabel(month, start, true)} recap</Text>
        <Pressy label="Close recap" onPress={close} style={styles.close}>
          <Icon name="close" color={dark.ink} size={20} />
        </Pressy>
      </View>

      {page ? (
        <>
          {/* Tapping the page moves on, like turning it. The buttons below do the same for screen readers. */}
          <Pressable style={styles.body} onPress={() => (last ? close() : setIndex(index + 1))} accessible={false}>
            <Animated.View key={index} entering={reduceMotion ? undefined : FadeInDown.duration(320)} style={styles.page}>
              <Mascot mood={page.mood} size={104} interactive={false} />
              <Text variant="heading" color={light.heroSoft} style={{ marginTop: space.xl }}>{page.lead}</Text>
              <Text variant="hero" color={light.accent} numberOfLines={2} adjustsFontSizeToFit>{page.figure}</Text>
              <Text variant="title" color={dark.ink} style={{ marginTop: space.sm, lineHeight: 30 }}>{page.detail}</Text>
            </Animated.View>
          </Pressable>
          <View style={styles.nav}>
            {index > 0 ? <Button label="Back" kind="quiet" style={{ flex: 1 }} onPress={() => setIndex(index - 1)} /> : null}
            <Button label={last ? 'Done' : 'Next'} style={{ flex: 2 }} onPress={() => (last ? close() : setIndex(index + 1))} />
          </View>
        </>
      ) : (
        <View style={[styles.body, styles.page]}>
          <Mascot mood="sleepy" size={104} />
          <Text variant="title" color={dark.ink} style={{ marginTop: space.xl }}>Nothing was logged {inPeriod(month, start)}.</Text>
          <Text color={light.heroSoft} style={{ marginTop: space.sm }}>A recap needs at least one expense in the month.</Text>
          <Button label="Close" style={{ marginTop: space.xl, alignSelf: 'stretch' }} onPress={close} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Ink in both themes: the recap is a show, set apart from the working screens.
  screen: { flex: 1, backgroundColor: light.ink, paddingHorizontal: space.xl },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  top: { flexDirection: 'row', alignItems: 'center', marginTop: space.md },
  close: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', backgroundColor: '#26231D' },
  body: { flex: 1, justifyContent: 'center' },
  page: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  nav: { flexDirection: 'row', gap: space.sm, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
