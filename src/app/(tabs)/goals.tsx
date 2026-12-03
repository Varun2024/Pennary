import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { formatINR } from '@/lib/money';
import type { Goal } from '@/lib/types';
import { CATEGORY_COLORS, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Progress } from '@/ui/charts';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ScreenHeader, Tile } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Screen, useCountUp } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

const GOAL_COLOR = CATEGORY_COLORS[2];

export default function Goals() {
  const theme = useTheme();
  const openSheet = useUi((s) => s.openSheet);
  const goals = useStore((s) => s.goals);
  const goalEntries = useStore((s) => s.goalEntries);

  const savedFor = (goalId: number) =>
    goalEntries.filter((entry) => entry.goalId === goalId).reduce((sum, entry) => sum + entry.amount, 0);
  const totalSaved = goalEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const shown = useCountUp(totalSaved);

  return (
    <Screen tabbed>
      <ScreenHeader
        title="Savings"
        right={
          <Pressy label="New savings goal" onPress={() => openSheet({ kind: 'goal' })} style={[styles.addButton, { backgroundColor: theme.ink }]}>
            <Icon name="plus" color={theme.bg} size={20} />
          </Pressy>
        }
      />

      {goals.length === 0 ? (
        <Empty
          icon="flag"
          mascot="happy"
          title="No savings goals yet"
          body="Name what you are saving for and set a target. Each time you put money aside, record it here and watch the bar fill."
          action={<Button label="Create a goal" onPress={() => openSheet({ kind: 'goal' })} style={{ alignSelf: 'stretch', marginTop: space.sm }} />}
        />
      ) : (
        <>
          <Text variant="label" color="inkSoft">Put aside so far</Text>
          <Text variant="hero" tabular color="good" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={formatINR(totalSaved)}>
            {formatINR(shown)}
          </Text>
          <Text variant="caption" color="inkSoft">
            Across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}. Pennary tracks the number; the money stays in your own account.
          </Text>
          <View style={{ gap: space.md, marginTop: space.xl }}>
            {goals.map((goal) => <GoalCard key={goal.id} goal={goal} saved={savedFor(goal.id)} />)}
          </View>
        </>
      )}
    </Screen>
  );
}

function GoalCard({ goal, saved }: { goal: Goal; saved: number }) {
  const theme = useTheme();
  const openSheet = useUi((s) => s.openSheet);
  const ratio = saved / goal.target;
  const reached = saved >= goal.target;
  return (
    <Pressy
      label={`${goal.name}. ${formatINR(saved)} of ${formatINR(goal.target)}. Add or take out money`}
      sink={0.98}
      onPress={() => openSheet({ kind: 'goalEntry', goalId: goal.id })}
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}
    >
      <View style={styles.cardTop}>
        <Tile icon={goal.icon} color={GOAL_COLOR} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{goal.name}</Text>
          <Text variant="caption" color={reached ? 'good' : 'inkSoft'}>
            {reached ? 'Target reached' : `${formatINR(goal.target - saved)} to go`}
          </Text>
        </View>
        <Text variant="title" tabular>{Math.min(100, Math.floor(ratio * 100))}%</Text>
      </View>
      <Progress value={ratio} color={reached ? theme.good : theme.ink} />
      <Text variant="caption" color="inkSoft" tabular>{formatINR(saved)} of {formatINR(goal.target)}</Text>
    </Pressy>
  );
}

const styles = StyleSheet.create({
  addButton: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  card: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: space.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
