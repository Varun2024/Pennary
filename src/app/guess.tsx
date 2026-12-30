import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { categoryOf } from '@/features/TxRow';
import { addDays } from '@/lib/dates';
import { buildGuessRound, seedFromDay, type Contender } from '@/lib/game';
import { moodForScore } from '@/lib/mascot';
import { formatINR } from '@/lib/money';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ScreenHeader, Tile } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Pressy } from '@/ui/Pressy';
import { Screen, useToday } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { attempt } from '@/ui/uiStore';

const WINDOW_DAYS = 30;

export default function Guess() {
  const theme = useTheme();
  // Fixed when the screen opens, so midnight cannot swap the questions mid-round.
  const [today] = useState(useToday());
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const best = useStore((s) => s.settings.guessBest);
  const recordGuess = useStore((s) => s.recordGuess);

  const [attemptNo, setAttemptNo] = useState(0);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const round = useMemo(() => {
    const since = addDays(today, -WINDOW_DAYS);
    const totals = new Map<number, number>();
    for (const tx of txs) {
      if (tx.day >= since) totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
    }
    const contenders: Contender[] = [...totals.entries()].map(([id, total]) => ({ id, total, label: categoryOf(categories, id).name }));
    return buildGuessRound(contenders, seedFromDay(today) + 1000 + attemptNo);
    // Questions are fixed when a round starts, so logging mid-game cannot change the answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, attemptNo]);

  const question = round[index];
  const finished = round.length > 0 && index >= round.length;

  const pick = (option: number) => {
    if (picked !== null || !question) return;
    setPicked(option);
    if (option === question.answer) setScore((s) => s + 1);
  };

  const next = () => {
    if (index + 1 >= round.length) void attempt(() => recordGuess(score));
    setPicked(null);
    setIndex(index + 1);
  };

  const restart = () => {
    setAttemptNo((n) => n + 1);
    setIndex(0);
    setScore(0);
    setPicked(null);
  };

  return (
    <Screen>
      <ScreenHeader title="Near enough" onBack={() => router.back()} />

      {round.length === 0 ? (
        <Empty
          icon="coin"
          mascot="sleepy"
          title="Not enough to play with yet"
          body={`The questions come from your own spending. Log a few expenses over ${WINDOW_DAYS} days and the game unlocks.`}
        />
      ) : finished ? (
        <View style={{ gap: space.lg }}>
          <Mascot mood={moodForScore(score, round.length)} size={96} />
          <Text variant="label" color="inkSoft">You were near enough on</Text>
          <Text variant="hero" tabular>{score} of {round.length}</Text>
          <Text color="inkSoft">
            {score === round.length ? 'You know your numbers.' : 'The gaps between your guess and the real figure are where money slips away unnoticed.'}
          </Text>
          <Text variant="label">Best score: {Math.max(best, score)}</Text>
          <Button label="Play another round" onPress={restart} />
          <Button label="See the real numbers" kind="quiet" onPress={() => router.navigate('/insights')} />
        </View>
      ) : question ? (
        <View style={{ gap: space.lg }}>
          <Text variant="label" color="inkSoft">Question {index + 1} of {round.length}</Text>
          <View style={styles.subject}>
            <Tile icon={categoryOf(categories, question.id).icon} color={categoryOf(categories, question.id).color} size={52} />
            <Text variant="title" style={{ flex: 1 }}>
              About how much went on {question.label} in the last {WINDOW_DAYS} days?
            </Text>
          </View>
          {question.options.map((amount, option) => {
            const revealed = picked !== null;
            const correct = option === question.answer;
            const chosen = option === picked;
            const border = !revealed ? theme.line : correct ? theme.good : chosen ? theme.bad : theme.line;
            return (
              <Pressy
                key={amount}
                label={formatINR(amount)}
                accessibilityState={{ disabled: revealed }}
                sink={revealed ? 1 : 0.97}
                haptic={!revealed}
                onPress={() => pick(option)}
                style={[styles.option, { backgroundColor: theme.surface, borderColor: border }]}
              >
                <Text variant="display" tabular style={{ flex: 1 }}>{formatINR(amount)}</Text>
                {revealed && correct ? <Icon name="check" color={theme.good} size={26} /> : null}
                {revealed && chosen && !correct ? <Icon name="close" color={theme.bad} size={26} /> : null}
              </Pressy>
            );
          })}
          {picked !== null ? (
            <>
              <Text variant="bodyStrong" color={picked === question.answer ? 'good' : 'bad'} accessibilityLiveRegion="polite">
                {picked === question.answer ? 'Near enough.' : 'Not this time.'} The exact figure is {formatINR(question.exact)}.
              </Text>
              <Button label={index + 1 >= round.length ? 'See your score' : 'Next question'} onPress={next} />
            </>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  subject: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  option: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, minHeight: 76, borderRadius: radius.card, borderWidth: 2 },
});
