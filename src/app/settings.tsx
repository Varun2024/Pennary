import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { formatINR } from '@/lib/money';
import type { ThemePref } from '@/lib/types';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Chip, ScreenHeader, Tile } from '@/ui/kit';
import { Pressy } from '@/ui/Pressy';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { attempt, useUi } from '@/ui/uiStore';

const THEMES: readonly { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'Match phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function Settings() {
  const theme = useTheme();
  const openSheet = useUi((s) => s.openSheet);
  const settings = useStore((s) => s.settings);
  const categories = useStore((s) => s.categories);
  const setTheme = useStore((s) => s.setTheme);
  const setCategoryArchived = useStore((s) => s.setCategoryArchived);

  return (
    <Screen>
      <ScreenHeader title="Settings" onBack={() => router.back()} />

      <Pressy
        label={`Monthly budget, ${settings.budget > 0 ? formatINR(settings.budget) : 'not set'}. Change`}
        sink={0.98}
        onPress={() => openSheet({ kind: 'budget' })}
        style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}
      >
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="inkSoft">Monthly budget</Text>
          <Text variant="title" tabular>{settings.budget > 0 ? formatINR(settings.budget) : 'Not set'}</Text>
        </View>
        <Icon name="forward" color={theme.ink} size={18} />
      </Pressy>

      <View style={styles.section}>
        <Text variant="heading">Appearance</Text>
        <View style={styles.wrap}>
          {THEMES.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.theme === option.value}
              onPress={() => void attempt(() => setTheme(option.value))}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Categories</Text>
        <Text variant="caption" color="inkSoft">Hidden categories stay on past expenses but leave the add screen.</Text>
        <View>
          {categories.map((category) => (
            <View key={category.id} style={[styles.category, { borderBottomColor: theme.line }]}>
              <View style={{ opacity: category.archived ? 0.45 : 1 }}>
                <Tile icon={category.icon} color={category.color} size={36} />
              </View>
              <Text variant="bodyStrong" color={category.archived ? 'inkSoft' : 'ink'} style={{ flex: 1 }} numberOfLines={1}>
                {category.name}
              </Text>
              <Pressy
                label={`${category.archived ? 'Show' : 'Hide'} ${category.name}`}
                onPress={() => void attempt(() => setCategoryArchived(category.id, !category.archived))}
                style={[styles.toggle, { backgroundColor: theme.sunken }]}
              >
                <Text variant="label">{category.archived ? 'Show' : 'Hide'}</Text>
              </Pressy>
            </View>
          ))}
        </View>
        <Button label="New category" kind="quiet" onPress={() => openSheet({ kind: 'category' })} />
      </View>

      <View style={styles.section}>
        <Text variant="heading">Your data</Text>
        <Text color="inkSoft">
          Everything you log is stored on this phone and nowhere else. Pennary has no account, no server and works without internet.
          Uninstalling the app deletes it, and backup is not built yet.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, borderRadius: radius.card, borderWidth: 1 },
  section: { marginTop: space.xxl, gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  category: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderBottomWidth: 1 },
  toggle: { minHeight: 44, minWidth: 64, paddingHorizontal: space.md, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
