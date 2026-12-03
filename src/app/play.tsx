import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { categoryOf } from '@/features/TxRow';
import { addDays } from '@/lib/dates';
import { buildRound, seedFromDay, type Contender } from '@/lib/game';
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

const WINDOW_DAYS = 60;

export default function Play() {
  // The day is fixed when the screen opens, so midnight cannot swap the questions mid-round.
  const [today] = useState(useToday());
  const txs = useStore((s) => s.txs);
  const categories = useStore((s) => s.categories);
  const best = useStore((s) => s.settings.gameBest);
  const recordGame = useStore((s) => s.recordGame);

  const [attemptNo, setAttemptNo] = useState(0);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<'a' | 'b' | null>(null);
  const [score, setScore] = useState(0);

  const round = useMemo(() => {
    const since = addDays(today, -WINDOW_DAYS);
    const totals = new Map<number, number>();
    for (const tx of txs) {
      if (tx.day >= since) totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
    }
    const contenders: Contender[] = [...totals.entries()].map(([id, total]) => ({
      id,
      total,
      label: categoryOf(categories, id).name,
    }));
    return buildRound(contenders, seedFromDay(today) + attemptNo);
    // Questions are fixed when a round starts, so logging mid-game cannot change the answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, attemptNo]);

  const question = round[index];
  const finished = round.length > 0 && index >= round.length;

  const pick = (side: 'a' | 'b') => {
    if (picked || !question) return;
    setPicked(side);
    if (side === question.answer) setScore((s) => s + 1);
  };

  const next = () => {
    const last = index + 1 >= round.length;
    if (last) void attempt(() => recordGame(score));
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
      <ScreenHeader title="Higher or lower" onBack={() => router.back()} />

      {round.length === 0 ? (
        <Empty
          icon="dice"
          mascot="sleepy"
          title="Not enough to play with yet"
          body={`The questions come from your own spending. Log expenses in at least three categories over ${WINDOW_DAYS} days and the game unlocks.`}
        />
      ) : finished ? (
        <View style={{ gap: space.lg }}>
          <Mascot mood={moodForScore(score, round.length)} size={96} />
          <Text variant="label" color="inkSoft">You knew your spending on</Text>
          <Text variant="hero" tabular>{score} of {round.length}</Text>
          <Text color="inkSoft">
            {score === round.length
              ? 'Every one. You know exactly where your money goes.'
              : score >= round.length / 2
                ? 'Mostly right. The ones you missed are worth a look in Insights.'
                : 'Your spending surprised you. Insights shows the real split.'}
          </Text>
          <Text variant="label">Best score: {Math.max(best, score)}</Text>
          <Button label="Play another round" onPress={restart} />
          <Button label="See the real numbers" kind="quiet" onPress={() => router.navigate('/insights')} />
        </View>
      ) : question ? (
        <View style={{ gap: space.lg }}>
          <Text variant="label" color="inkSoft">Question {index + 1} of {round.length}</Text>
          <Text variant="title">In the last {WINDOW_DAYS} days, which cost you more?</Text>
          {(['a', 'b'] as const).map((side) => (
            <Option
              key={side}
              contender={question[side]}
              revealed={picked !== null}
              correct={question.answer === side}
              chosen={picked === side}
              onPress={() => pick(side)}
            />
          ))}
          {picked ? (
            <>
              <Text variant="bodyStrong" color={picked === question.answer ? 'good' : 'bad'} accessibilityLiveRegion="polite">
                {picked === question.answer ? 'Right.' : 'Not this time.'}
              </Text>
              <Button label={index + 1 >= round.length ? 'See your score' : 'Next question'} onPress={next} />
            </>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

interface OptionProps {
  contender: Contender;
  revealed: boolean;
  correct: boolean;
  chosen: boolean;
  onPress: () => void;
}

function Option({ contender, revealed, correct, chosen, onPress }: OptionProps) {
  const theme = useTheme();
  const categories = useStore((s) => s.categories);
  const category = categoryOf(categories, contender.id);
  const border = !revealed ? theme.line : correct ? theme.good : chosen ? theme.bad : theme.line;
  return (
    <Pressy
      label={revealed ? `${contender.label}, ${formatINR(contender.total)}` : contender.label}
      accessibilityState={{ disabled: revealed }}
      sink={revealed ? 1 : 0.97}
      haptic={!revealed}
      onPress={onPress}
      style={[styles.option, { backgroundColor: theme.surface, borderColor: border }]}
    >
      <Tile icon={category.icon} color={category.color} size={52} />
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1}>{contender.label}</Text>
        {revealed ? <Text variant="title" tabular>{formatINR(contender.total)}</Text> : <Text variant="caption" color="inkSoft">Tap to choose</Text>}
      </View>
      {revealed && correct ? <Icon name="check" color={theme.good} size={26} /> : null}
      {revealed && chosen && !correct ? <Icon name="close" color={theme.bad} size={26} /> : null}
    </Pressy>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, minHeight: 92, borderRadius: radius.card, borderWidth: 2 },
});
