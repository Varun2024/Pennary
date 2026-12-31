import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { openFeature, useTipFacts } from '@/features/tour';
import { featureTour } from '@/lib/tips';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { ScreenHeader } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

/** Everything Pennary can do in one list, with what is already in use ticked off. */
export default function Tour() {
  const theme = useTheme();
  const items = featureTour(useTipFacts());
  const known = items.filter((item) => item.inUse !== null);
  const inUse = known.filter((item) => item.inUse).length;
  // Not yet in use first, so the list leads with what is new to this person.
  const ordered = [...items.filter((item) => !item.inUse), ...items.filter((item) => item.inUse)];
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <ScreenHeader title="What Pennary can do" onBack={leave} />
      <Text color="inkSoft">
        You use {inUse} of {known.length} so far. Tap any of them to go there.
      </Text>
      <View style={styles.list}>
        {ordered.map((item) => (
          <Pressy
            key={item.id}
            label={`${item.title}. ${item.body}${item.inUse ? ' In use.' : ''}`}
            sink={0.98}
            disabled={!item.action}
            onPress={() => openFeature(item.id)}
            style={[styles.row, { backgroundColor: item.inUse ? 'transparent' : theme.surface, borderColor: theme.line }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" color={item.inUse ? 'inkSoft' : 'ink'}>{item.title}</Text>
              <Text variant="caption" color="inkSoft">{item.body}</Text>
            </View>
            {item.inUse ? (
              <View style={styles.used}>
                <Icon name="check" color={theme.inkSoft} size={18} />
                <Text variant="caption" color="inkSoft">In use</Text>
              </View>
            ) : item.action ? (
              <Text variant="label" color="ink">{item.action}</Text>
            ) : null}
          </Pressy>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card, borderWidth: 1, minHeight: 64 },
  used: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
