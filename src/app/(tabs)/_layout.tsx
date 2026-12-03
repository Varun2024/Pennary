import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon, type IconName } from '@/ui/Icon';
import { Pressy, tick } from '@/ui/Pressy';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

interface TabButtonProps extends TabTriggerSlotProps {
  icon: IconName;
  label: string;
}

function TabButton({ icon, label, isFocused, onPress, ref, ...rest }: TabButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...rest}
      // The trigger types its ref as a View; a Pressable resolves to the same host element.
      ref={ref as Ref<ComponentRef<typeof Pressable>>}
      onPress={(event) => {
        if (!isFocused) tick();
        onPress?.(event);
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tab}
    >
      <View style={[styles.well, isFocused && { backgroundColor: theme.sunken }]}>
        <Icon name={icon} color={isFocused ? theme.ink : theme.inkSoft} size={24} />
      </View>
      <Text variant="caption" color={isFocused ? 'ink' : 'inkSoft'}>{label}</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const openSheet = useUi((s) => s.openSheet);

  return (
    <Tabs style={styles.fill}>
      <View style={styles.fill}>
        <TabSlot style={styles.fill} />
      </View>
      <View
        accessibilityRole="tablist"
        style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.line, paddingBottom: Math.max(insets.bottom, 10) }]}
      >
        <TabTrigger name="home" asChild><TabButton icon="home" label="Today" /></TabTrigger>
        <TabTrigger name="bills" asChild><TabButton icon="receipt" label="Bills" /></TabTrigger>
        <View style={styles.addSlot}>
          {/* The only raised element in the app: logging a spend is the action everything else depends on. */}
          <Pressy
            label="Add expense"
            sink={0.9}
            onPress={() => openSheet({ kind: 'expense' })}
            style={[styles.add, { backgroundColor: theme.accent, borderColor: theme.surface }]}
          >
            <Icon name="plus" color={theme.onAccent} size={28} />
          </Pressy>
        </View>
        <TabTrigger name="insights" asChild><TabButton icon="chart" label="Insights" /></TabTrigger>
        <TabTrigger name="goals" asChild><TabButton icon="flag" label="Savings" /></TabTrigger>
      </View>
      <TabList style={{ display: 'none' }}>
        <TabTrigger name="home" href="/" />
        <TabTrigger name="bills" href="/bills" />
        <TabTrigger name="insights" href="/insights" />
        <TabTrigger name="goals" href="/goals" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'flex-start', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 },
  well: { width: 56, height: 32, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  addSlot: { width: 76, alignItems: 'center' },
  add: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginTop: -30,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
