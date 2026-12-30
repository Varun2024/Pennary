import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { restoreFromPickedFile } from '@/features/backupFiles';
import { MASCOT_NAME } from '@/lib/mascot';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from '@/ui/Icon';
import { Button } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

const POINTS: readonly { icon: IconName; title: string; body: string }[] = [
  { icon: 'plus', title: 'Log a spend in seconds', body: 'One button, a keypad and a category.' },
  { icon: 'receipt', title: 'Bills held back for you', body: 'Wifi, rent and recharges are set aside before they are due.' },
  { icon: 'chart', title: 'See where it went', body: 'A clear split by category and by day, on this phone only.' },
];

/** Shown once, on a phone with nothing logged yet. Its job is to get a budget set. */
export function Welcome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setWelcomed = useStore((s) => s.setWelcomed);
  const openSheet = useUi((s) => s.openSheet);

  const finish = async (thenBudget: boolean) => {
    const saved = await attempt(setWelcomed);
    if (saved && thenBudget) openSheet({ kind: 'budget' });
  };

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.page,
        { backgroundColor: theme.bg, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl },
      ]}
    >
      <View style={styles.content}>
        <Mascot mood="happy" size={112} />
        <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">
          Hi, I&apos;m {MASCOT_NAME}.
        </Text>
        <Text color="inkSoft" style={{ marginTop: space.sm }}>
          I keep your money diary. Tell me what you spend and I&apos;ll tell you what is safe to spend today.
        </Text>

        <View style={styles.points}>
          {POINTS.map((point) => (
            <View key={point.title} style={styles.point}>
              <View style={[styles.badge, { backgroundColor: theme.sunken }]}>
                <Icon name={point.icon} color={theme.ink} size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{point.title}</Text>
                <Text variant="caption" color="inkSoft">{point.body}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Button label="Set my monthly budget" onPress={() => void finish(true)} />
        <Button label="Look around first" kind="quiet" onPress={() => void finish(false)} />
        <Button
          label="I have a backup file to restore"
          kind="quiet"
          style={{ minHeight: 44 }}
          onPress={() => void attempt(async () => {
            if (await restoreFromPickedFile()) useUi.getState().notify('Backup restored');
          })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.xl, justifyContent: 'space-between' },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  points: { marginTop: space.xxl, gap: space.lg },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  actions: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: space.sm },
});
