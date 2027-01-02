import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useStore } from '@/data/store';
import { backupNow, chooseBackupFolder, stopAutoBackup } from '@/features/autoBackup';
import { screenshotWatch, turnOffScreenshotWatch, turnOnScreenshotWatch } from '@/features/autofill';
import { exportBackup, exportCsv, restoreFromPickedFile } from '@/features/backupFiles';
import { turnOffLock, turnOnLock } from '@/features/lock';
import { turnOffReminders, turnOnReminders } from '@/features/reminders';
import { checkForUpdate, UpdateCard } from '@/features/updater';
import { notificationAccess, openNotificationAccess, turnOnSms } from '@/features/sms';
import { SENSITIVE_SOURCES } from '@/features/sources';
import { formatINR } from '@/lib/money';
import type { ThemePref } from '@/lib/types';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Icon } from '@/ui/Icon';
import { Button, Chip, InlineError, MadeBy, ScreenHeader, Tile } from '@/ui/kit';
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
  // Read on each render: the switch lives in Android's settings, so it can change while Pennary is in the background.
  const access = notificationAccess();
  const [watch, setWatch] = useState(screenshotWatch);
  const limitTotal = categories.reduce((sum, c) => sum + (c.archived ? 0 : c.budget), 0);
  const notify = useUi((s) => s.notify);
  const backupError = useUi((s) => s.backupError);
  const [restoreArmed, setRestoreArmed] = useState(false);
  const [working, setWorking] = useState(false);
  const [checking, setChecking] = useState(false);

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
          A reminder at 9 am the day before a bill is due, and on the day.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.reminders} onPress={() => void attempt(turnOnReminders)} />
          <Chip label="Off" selected={!settings.reminders} onPress={() => void attempt(turnOffReminders)} />
        </View>
      </View>

      {watch === 'unsupported' ? null : (
        <View style={styles.section}>
          <Text variant="heading">Payment screenshots</Text>
          <Text variant="caption" color="inkSoft">
            Take a screenshot of a payment and Pennary offers to log it. Screenshots are read on this phone only and none are kept. This is a trial: phones that limit background apps may be slow or miss some.
          </Text>
          <View style={styles.wrap}>
            <Chip
              label="On"
              selected={watch === 'on'}
              onPress={() => void attempt(turnOnScreenshotWatch, 'Pennary will watch for payment screenshots').then(() => setWatch(screenshotWatch()))}
            />
            <Chip
              label="Off"
              selected={watch === 'off'}
              onPress={() => void attempt(async () => turnOffScreenshotWatch()).then(() => setWatch(screenshotWatch()))}
            />
          </View>
        </View>
      )}

      {SENSITIVE_SOURCES ? (
      <>
      <View style={styles.section}>
        <Text variant="heading">Bank messages</Text>
        <Text variant="caption" color="inkSoft">
          Finds payments in your bank&apos;s texts and offers them on Today to confirm. Read on this phone only.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.smsOn} onPress={() => void (settings.smsOn ? undefined : attempt(turnOnSms, 'Bank messages are on'))} />
          <Chip label="Off" selected={!settings.smsOn} onPress={() => void (settings.smsOn ? attempt(() => setSmsOn(false)) : undefined)} />
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Payment notifications</Text>
        <Text variant="caption" color="inkSoft">
          Catches payments that send no text, from apps like Google Pay, PhonePe and Paytm. Every other app is ignored.
        </Text>
        <Text variant="label">{access === 'on' ? 'On' : access === 'off' ? 'Off' : 'Needs the installed Android app'}</Text>
        {access === 'unsupported' ? null : (
          <Button
            label={access === 'on' ? 'Manage in Android settings' : 'Turn on in Android settings'}
            kind="quiet"
            onPress={() => void attempt(async () => openNotificationAccess())}
          />
        )}
      </View>

      </>
      ) : null}

      <View style={styles.section}>
        <Text variant="heading">Guide</Text>
        <Pressy
          label="What Pennary can do. See every feature and which ones you use"
          sink={0.98}
          onPress={() => router.push('/tour')}
          style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}
        >
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">What Pennary can do</Text>
            <Text variant="caption" color="inkSoft">Every feature in one list, with the ones you use ticked off</Text>
          </View>
        </Pressy>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Bank statement</Text>
        <Text variant="caption" color="inkSoft">The complete record. Import it now and then to catch anything you missed.</Text>
        <Pressy
          label="Import a bank statement. Add the expenses you have not logged"
          sink={0.98}
          onPress={() => router.push('/import')}
          style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}
        >
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Import a bank statement</Text>
            <Text variant="caption" color="inkSoft">Add missed expenses from a PDF, Excel or CSV statement</Text>
          </View>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>
      </View>

      <View style={styles.section}>
        <Text variant="heading">App lock</Text>
        <Text variant="caption" color="inkSoft">
          Unlock with your fingerprint or screen lock each time Pennary opens.
        </Text>
        <View style={styles.wrap}>
          <Chip label="On" selected={settings.lock} onPress={() => void (settings.lock ? undefined : run(turnOnLock, 'App lock is on'))} />
          <Chip label="Off" selected={!settings.lock} onPress={() => void (settings.lock ? run(turnOffLock, 'App lock is off') : undefined)} />
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="heading">Categories</Text>
        <Text variant="caption" color="inkSoft">
          Tap a category to set a limit or rename it. Hidden ones stay on past expenses.
          {limitTotal > 0 && settings.budget > 0
            ? ` Limits total ${formatINR(limitTotal)} of your ${formatINR(settings.budget)} budget.`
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
                  {category.budget > 0 ? `${formatINR(category.budget)} a month` : 'No limit'}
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
          Stored on this phone only and never uploaded. Pennary works offline.
          Uninstalling deletes it, so keep a backup.
        </Text>
        <Pressy
          label="Expense history. See, search and change every expense"
          sink={0.98}
          onPress={() => router.push('/history')}
          style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}
        >
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Expense history</Text>
            <Text variant="caption" color="inkSoft">Search, change or delete any expense</Text>
          </View>
          <Icon name="forward" color={theme.ink} size={18} />
        </Pressy>

        <View style={[styles.auto, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Text variant="bodyStrong">Automatic backup: {autoOn ? 'on' : 'off'}</Text>
          <Text variant="caption" color="inkSoft">
            {autoOn
              ? savedAt && !Number.isNaN(savedAt.getTime())
                ? `Saved to your folder after every change. Last saved ${savedAt.toLocaleString()}.`
                : 'No backup saved yet. The first one is written after your next change.'
              : 'Keeps a backup file in a folder you choose, so your data survives a reinstall.'}
          </Text>
          <Button
            label={autoOn ? 'Change the backup folder' : 'Choose a backup folder'}
            kind="quiet"
            disabled={working}
            onPress={() => void run(async () => { if (await chooseBackupFolder()) notify('Automatic backup is on'); })}
          />
          <InlineError text={autoOn ? backupError : null} />
          {autoOn && backupError ? <Button label="Try the backup again" kind="quiet" disabled={working} onPress={() => void run(backupNow, 'Backup saved')} /> : null}
          {autoOn ? <Button label="Turn off automatic backup" kind="danger" style={{ minHeight: 44 }} disabled={working} onPress={() => void run(stopAutoBackup)} /> : null}
        </View>

        {working ? (
          <Text variant="caption" color="inkSoft" accessibilityLiveRegion="polite">Working on it. Keep Pennary open until this finishes.</Text>
        ) : null}
        <Button label="Save a backup file" kind="quiet" disabled={working} onPress={() => void run(exportBackup)} />
        <Button label="Export expenses (CSV)" kind="quiet" disabled={working} onPress={() => void run(exportCsv)} />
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
            This replaces everything on this phone with the backup.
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
            Deletes everything on this phone for good. Saved backup files are not touched.
          </Text>
        ) : null}
      </View>

      <MadeBy />
      {/* Shows which version is running, and whether it arrived as an over-the-air update. */}
      <Text variant="caption" color="inkSoft" center style={{ marginTop: space.xs }}>
        Version {Constants.expoConfig?.version ?? 'unknown'}
        {Updates.isEmbeddedLaunch ? '' : ', updated over the air'}
      </Text>
      {Platform.OS === 'android' ? (
        <>
          <UpdateCard />
          <Button
            label={checking ? 'Checking' : 'Check for a new version'}
            kind="quiet"
            disabled={checking}
            onPress={() => {
              setChecking(true);
              void attempt(async () => { if (!(await checkForUpdate())) notify('You have the latest version'); }).then(() => setChecking(false));
            }}
          />
        </>
      ) : null}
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
