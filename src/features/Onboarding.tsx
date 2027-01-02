import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { restoreFromPickedFile } from '@/features/backupFiles';
import { AmountPad, CategoryPicker } from '@/features/parts';
import { monthLength, monthOf, todayKey } from '@/lib/dates';
import { MASCOT_NAME, type Mood } from '@/lib/mascot';
import { formatINR, isValidAmount, keypadToPaise } from '@/lib/money';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

type Step = 'hello' | 'spend' | 'budget' | 'done';
const ORDER: readonly Step[] = ['hello', 'spend', 'budget', 'done'];

/**
 * First run, on a phone with nothing logged: the person logs a real expense and sets a budget
 * with the same keypad the app uses, so they have used Pennary before they land in it. Every
 * step can be skipped. Nothing is saved until the last button, so leaving midway leaves no half setup.
 */
export function Onboarding() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const categories = useStore((s) => s.categories).filter((c) => !c.archived);
  const addTx = useStore((s) => s.addTx);
  const setBudget = useStore((s) => s.setBudget);
  const setWelcomed = useStore((s) => s.setWelcomed);

  const [step, setStep] = useState<Step>('hello');
  const [spendText, setSpendText] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(categories[0]?.id ?? null);
  const [budgetText, setBudgetText] = useState('');
  // What the person chose to keep; a skipped step leaves its value at zero.
  const [spend, setSpend] = useState(0);
  const [budget, setBudgetAmount] = useState(0);
  const [busy, setBusy] = useState(false);

  const spendTyped = keypadToPaise(spendText);
  const budgetTyped = keypadToPaise(budgetText);
  const perDay = (paise: number) => Math.floor(paise / monthLength(monthOf(today)) / 100) * 100;
  const category = categories.find((c) => c.id === categoryId);
  const go = (to: Step) => setStep(to);
  const back = () => go(ORDER[Math.max(0, ORDER.indexOf(step) - 1)] ?? 'hello');

  const finish = async (keep: boolean, thenTour = false) => {
    if (busy) return;
    setBusy(true);
    const saved = await attempt(async () => {
      if (keep && spend > 0 && categoryId !== null) await addTx({ amount: spend, categoryId, note: '', day: today });
      if (keep && budget > 0) await setBudget(budget);
      await setWelcomed();
    });
    setBusy(false);
    if (saved && thenTour) router.push('/tour');
  };

  const mood: Mood = step === 'done' ? 'proud' : step === 'hello' ? 'happy' : 'calm';

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }]}>
      <View style={styles.top}>
        {step === 'spend' || step === 'budget' ? (
          <>
            <Button label="Back" kind="quiet" style={styles.small} onPress={back} />
            <Text variant="label" color="inkSoft" accessibilityLiveRegion="polite">Step {step === 'spend' ? 1 : 2} of 2</Text>
            <Button label="Skip setup" kind="quiet" style={styles.small} disabled={busy} onPress={() => void finish(false)} />
          </>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={FadeIn.duration(220)} style={styles.column}>
          {step === 'hello' ? (
            <View style={styles.hello}>
              <Mascot mood={mood} size={128} />
              <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">Hi, I&apos;m {MASCOT_NAME}.</Text>
              <Text color="inkSoft" style={{ marginTop: space.sm }}>
                I keep your money diary. Let&apos;s set it up together: log one thing you spent on, then tell me your monthly budget. It takes
                about a minute, and everything stays on this phone.
              </Text>
              <Text variant="caption" color="inkSoft" style={{ marginTop: space.md }}>Tap me. I react.</Text>
            </View>
          ) : null}

          {step === 'spend' ? (
            <View style={{ gap: space.lg }}>
              <View style={styles.ask}>
                <Mascot mood={spendTyped > 0 ? 'happy' : mood} size={56} />
                <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">What did you last spend money on?</Text>
              </View>
              <AmountPad text={spendText} onChange={setSpendText} caption="Tea, a ride, groceries. Anything from today." />
              <CategoryPicker categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
            </View>
          ) : null}

          {step === 'budget' ? (
            <View style={{ gap: space.lg }}>
              <View style={styles.ask}>
                <Mascot mood={budgetTyped > 0 ? 'happy' : mood} size={56} />
                <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">How much can you spend in a month?</Text>
              </View>
              <AmountPad
                text={budgetText}
                onChange={setBudgetText}
                caption={budgetTyped > 0 ? `That is about ${formatINR(perDay(budgetTyped))} a day this month.` : 'Leave out rent and savings if you pay those separately.'}
              />
            </View>
          ) : null}

          {step === 'done' ? (
            <View style={styles.hello}>
              <Mascot mood={mood} size={128} />
              <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">
                {spend > 0 || budget > 0 ? 'Your diary has begun.' : 'Ready when you are.'}
              </Text>
              <View style={{ gap: space.md, marginTop: space.lg }}>
                {spend > 0 ? <Line text={`${formatINR(spend)} logged${category ? ` under ${category.name}` : ''}, dated today.`} /> : null}
                {budget > 0 ? <Line text={`Budget of ${formatINR(budget)} a month, about ${formatINR(perDay(budget))} a day.`} /> : null}
                <Text color="inkSoft">
                  {budget > 0
                    ? 'Home shows what is safe to spend today. Add your bills next and I will hold that money back.'
                    : 'The plus button logs a spend. You can set a budget from Home whenever you like.'}
                </Text>
              </View>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      <View style={styles.actions}>
        {step === 'hello' ? (
          <>
            <Button label="Set up Pennary" disabled={busy} onPress={() => go('spend')} />
            <Button label="Skip, take me to the app" kind="quiet" disabled={busy} onPress={() => void finish(false)} />
            <Button
              label={busy ? 'Restoring' : 'I have a backup file to restore'}
              kind="quiet"
              style={{ minHeight: 44 }}
              disabled={busy}
              onPress={() => {
                setBusy(true);
                void attempt(async () => {
                  if (await restoreFromPickedFile()) useUi.getState().notify('Backup restored');
                }).then(() => setBusy(false));
              }}
            />
          </>
        ) : null}
        {step === 'spend' ? (
          <>
            <Button
              label={spendTyped > 0 ? `Log ${formatINR(spendTyped)}` : 'Type an amount'}
              disabled={!isValidAmount(spendTyped) || categoryId === null}
              onPress={() => { setSpend(spendTyped); go('budget'); }}
            />
            <Button label="Nothing to log yet" kind="quiet" onPress={() => { setSpend(0); go('budget'); }} />
          </>
        ) : null}
        {step === 'budget' ? (
          <>
            <Button
              label={budgetTyped > 0 ? `Set ${formatINR(budgetTyped)} a month` : 'Type an amount'}
              disabled={!isValidAmount(budgetTyped)}
              onPress={() => { setBudgetAmount(budgetTyped); go('done'); }}
            />
            <Button label="I will set this later" kind="quiet" onPress={() => { setBudgetAmount(0); go('done'); }} />
          </>
        ) : null}
        {step === 'done' ? (
          <>
            <Button label={busy ? 'Saving' : 'Open Pennary'} disabled={busy} onPress={() => void finish(true)} />
            <Button label="See what else I can do" kind="quiet" disabled={busy} onPress={() => void finish(true, true)} />
            <Button label="Go back and change something" kind="quiet" style={{ minHeight: 44 }} disabled={busy} onPress={back} />
          </>
        ) : null}
      </View>
    </View>
  );
}

function Line({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.line}>
      <Icon name="check" color={theme.ink} size={20} />
      <Text variant="bodyStrong" style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg },
  small: { minHeight: 44, paddingHorizontal: space.sm },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.xl, paddingVertical: space.md },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  hello: { alignItems: 'flex-start' },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: space.sm, paddingHorizontal: space.xl },
});
