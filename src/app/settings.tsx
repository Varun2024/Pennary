import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { chooseBackupFolder, stopAutoBackup } from '@/features/autoBackup';
import { exportBackup, exportCsv, restoreFromPickedFile } from '@/features/backupFiles';
import { turnOffLock, turnOnLock } from '@/features/lock';
import { turnOffReminders, turnOnReminders } from '@/features/reminders';
import { turnOnSms } from '@/features/sms';
import { formatINR } from '@/lib/money';
import type { ThemePref } from '@/lib/types';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Chip, MadeBy, ScreenHeader, Tile } from '@/ui/kit';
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
  const setSmsOn = useStore((s) => s.setSmsOn);
  const limitTotal = categories.reduce((sum, c) => sum + (c.archived ? 0 : c.budget), 0);
  const notify = useUi((s) => s.notify);
  const [restoreArmed, setRestoreArmed] = useState(false);
  const [working, setWorking] = useState(false);

  /** One file job at a time, so a second tap cannot start a second share or restore. */
  const run = async (job: () => Promise<unknown>, done?: string) => {
    if (working) return;
    setWorking(true);
    await attempt(job, done);
    setWorking(false);
  };

  const restoreFromFile = async () => {
    if (await restoreFromPickedFile()) notify('Backup restored');
  };
  const eraseAll = useStore((s) => s.eraseAll);
  const [eraseArmed, setEraseArmed] = useState(false);
  const autoOn = settings.backupFolder !== '';
  const savedAt = settings.backupSavedAt === '' ? null : new Date(settings.backupSavedAt);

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

      <Pressy
        label={`Monthly income, ${settings.income > 0 ? formatINR(settings.income) : 'not set'}. Change`}
        sink={0.98}
        onPress={() => openSheet({ kind: 'income' })}
        style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line, marginTop: space.sm }]}
      >
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="inkSoft">Monthly income (optional)</Text>
          <Text variant="title" tabular>{settings.income > 0 ? formatINR(settings.income) : 'Not set'}</Text>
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
        <Text variant="heading">Bill reminders</Text>
        <Text variant="caption" color="inkSoft">
          A notification at 9 in the morning the day before each bill is due, and again on the day.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.reminders} onPress={() => void attempt(turnOnReminders)} />
          <Chip label="Off" selected={!settings.reminders} onPress={() => void attempt(turnOffReminders)} />
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Bank messages</Text>
        <Text variant="caption" color="inkSoft">
          Pennary can read payment messages from your bank and offer them on the Today screen as expenses to confirm. Messages are read on this phone only and never sent anywhere. Nothing is logged until you tap Add.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.smsOn} onPress={() => void (settings.smsOn ? undefined : attempt(turnOnSms, 'Bank messages are on'))} />
          <Chip label="Off" selected={!settings.smsOn} onPress={() => void (settings.smsOn ? attempt(() => setSmsOn(false)) : undefined)} />
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">App lock</Text>
        <Text variant="caption" color="inkSoft">
          Ask for your fingerprint, face or phone screen lock when Pennary opens, and after it has been closed for half a minute.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.lock} onPress={() => void (settings.lock ? undefined : attempt(turnOnLock, 'App lock is on'))} />
          <Chip label="Off" selected={!settings.lock} onPress={() => void (settings.lock ? attempt(turnOffLock, 'App lock is off') : undefined)} />
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Categories</Text>
        <Text variant="caption" color="inkSoft">
          Tap a category to set a monthly limit. Hidden categories stay on past expenses but leave the add screen.
          {limitTotal > 0 && settings.budget > 0
            ? ` Your limits add up to ${formatINR(limitTotal)} of your ${formatINR(settings.budget)} budget.`
            : ''}
        </Text>
        <View>
          {categories.map((category) => (
            <View key={category.id} style={[styles.category, { borderBottomColor: theme.line }]}>
              <View style={{ opacity: category.archived ? 0.45 : 1 }}>
                <Tile icon={category.icon} color={category.color} size={36} />
              </View>
              <Pressy
                label={`${category.name}, ${category.budget > 0 ? `limit ${formatINR(category.budget)} a month` : 'no monthly limit'}. Change`}
                sink={0.98}
                onPress={() => openSheet({ kind: 'categoryBudget', categoryId: category.id })}
                style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
              >
                <Text variant="bodyStrong" color={category.archived ? 'inkSoft' : 'ink'} numberOfLines={1}>
                  {category.name}
                </Text>
                <Text variant="caption" color="inkSoft">
                  {category.budget > 0 ? `${formatINR(category.budget)} a month` : 'No limit. Tap to set one'}
                </Text>
              </Pressy>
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
          Everything you log is stored on this phone and is never sent anywhere. Pennary has no account and works without internet; it only goes online to check for its own updates.
          Uninstalling the app deletes it, so save a backup file somewhere safe now and then.
        </Text>
        <Pressy
          label="Expense history. See, search and change every expense"
          sink={0.98}
          onPress={() => router.push('/history')}
          style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}
        >
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Expense history</Text>
            <Text variant="caption" color="inkSoft">See, search, change or delete any expense</Text>
          </View>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>

        <View style={[styles.auto, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Text variant="bodyStrong">Automatic backup: {autoOn ? 'on' : 'off'}</Text>
          <Text variant="caption" color="inkSoft">
            {autoOn
              ? savedAt && !Number.isNaN(savedAt.getTime())
                ? `A backup file in your chosen folder is rewritten after every change. Last saved ${savedAt.toLocaleString()}.`
                : 'A backup file in your chosen folder is rewritten after every change. It will be saved after your next change.'
              : 'Choose a folder on your phone, such as Documents. Pennary keeps a backup file there that survives uninstalling the app. After reinstalling, restore from that file.'}
          </Text>
          <Button
            label={autoOn ? 'Change the backup folder' : 'Choose a backup folder'}
            kind="quiet"
            disabled={working}
            onPress={() => void run(chooseBackupFolder, 'Automatic backup is on')}
          />
          {autoOn ? <Button label="Turn off automatic backup" kind="danger" style={{ minHeight: 44 }} disabled={working} onPress={() => void run(stopAutoBackup)} /> : null}
        </View>

        <Button label="Save a backup file" kind="quiet" disabled={working} onPress={() => void run(exportBackup)} />
        <Button label="Export expenses as a spreadsheet (CSV)" kind="quiet" disabled={working} onPress={() => void run(exportCsv)} />
        <Button
          label={restoreArmed ? 'Tap again to choose a backup file' : 'Restore from a backup file'}
          kind="danger"
          disabled={working}
          onPress={() => {
            if (!restoreArmed) {
              setRestoreArmed(true);
              return;
            }
            setRestoreArmed(false);
            void run(restoreFromFile);
          }}
        />
        {restoreArmed ? (
          <Text variant="caption" color="bad" accessibilityLiveRegion="polite">
            Restoring replaces everything on this phone with the contents of the backup. Save a backup of today first if you might want it.
          </Text>
        ) : null}
        <Button
          label={eraseArmed ? 'Tap again to erase everything for good' : 'Erase all my data'}
          kind="danger"
          disabled={working}
          onPress={() => {
            if (!eraseArmed) {
              setEraseArmed(true);
              return;
            }
            setEraseArmed(false);
            void run(eraseAll, 'Everything was erased');
          }}
        />
        {eraseArmed ? (
          <Text variant="caption" color="bad" accessibilityLiveRegion="polite">
            This deletes every expense, bill, goal, split and setting on this phone and cannot be undone. Backup files you saved earlier are not touched.
          </Text>
        ) : null}
      </View>

      <MadeBy />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, borderRadius: radius.card, borderWidth: 1 },
  section: { marginTop: space.xxl, gap: space.md },
  auto: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  category: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderBottomWidth: 1 },
  toggle: { minHeight: 44, minWidth: 64, paddingHorizontal: space.md, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
