// Must come first: it silences a banner the next import would otherwise raise in Expo Go.
import './quietExpoGo';

import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { useStore } from '@/data/store';
import { parts, todayKey } from '@/lib/dates';
import { planReminders, REMINDER_HOUR } from '@/lib/reminders';
import type { Bill } from '@/lib/types';
import { useUi } from '@/ui/uiStore';

const CHANNEL = 'bills';
const SUPPORTED = Platform.OS !== 'web';

if (SUPPORTED) {
  // Show a reminder even when the app happens to be open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  // Android only shows its permission prompt once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Bill reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

/** Asks for permission if needed and switches reminders on. Throws a readable error if refused. */
export async function turnOnReminders(): Promise<void> {
  if (!SUPPORTED) throw new Error('Reminders need the app on a phone.');
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) {
    throw new Error('Notifications are blocked for Pennary. Allow them in your phone settings, then try again.');
  }
  await useStore.getState().setReminders(true);
}

export async function turnOffReminders(): Promise<void> {
  await useStore.getState().setReminders(false);
}

/**
 * Makes the phone's scheduled reminders match the bills. Pennary schedules nothing else, so
 * clearing everything and scheduling the current plan is always correct, and safe to repeat.
 */
export async function syncReminders(bills: readonly Bill[], enabled: boolean): Promise<void> {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    // On in the settings but blocked by the phone, as after restoring a backup on a new install.
    // Saying "on" while nothing can arrive would be the worst answer.
    await useStore.getState().setReminders(false);
    useUi.getState().notify('Bill reminders were switched off because notifications are blocked for Pennary. Turn them on again in Settings.', 'bad');
    return;
  }
  await ensureChannel();
  for (const reminder of planReminders(bills, todayKey(), new Date().getHours())) {
    const { y, m, d } = parts(reminder.day);
    await Notifications.scheduleNotificationAsync({
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(y, m - 1, d, REMINDER_HOUR),
        channelId: CHANNEL,
      },
    });
  }
}
