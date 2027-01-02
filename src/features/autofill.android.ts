import * as Notifications from 'expo-notifications';
import { PermissionsAndroid, Platform } from 'react-native';

import { parseUpiResult, type UpiOutcome } from '@/lib/upi';

import { PayFeed } from '../../modules/pay-feed';

export type ScreenshotWatch = 'on' | 'off' | 'unsupported';

const ANDROID_13 = 33;

export function canScanToPay(): boolean {
  return typeof PayFeed?.payUpi === 'function';
}

/**
 * Opens a UPI app with the payment filled in and waits for the person to come back. `status` is
 * the word the UPI app reported, shown as is so a wrong guess about it can be seen.
 */
export async function payWithUpi(link: string): Promise<{ outcome: UpiOutcome; status: string }> {
  if (!PayFeed?.payUpi) throw new Error('This build cannot hand a payment to a UPI app. Install the latest Pennary APK.');
  const response = await PayFeed.payUpi(link);
  return { outcome: parseUpiResult(response), status: /(?:^|&)status=([^&]*)/i.exec(response ?? '')?.[1]?.slice(0, 24) ?? '' };
}

export function screenshotWatch(): ScreenshotWatch {
  if (!PayFeed?.screenshotWatch) return 'unsupported';
  try {
    return PayFeed.screenshotWatch() ? 'on' : 'off';
  } catch {
    return 'unsupported';
  }
}

/** Asks for the two permissions the watcher needs, then switches it on. */
export async function turnOnScreenshotWatch(): Promise<void> {
  if (!PayFeed?.setScreenshotWatch) throw new Error('This build cannot watch for screenshots. Install the latest Pennary APK.');
  const photos = Number(Platform.Version) >= ANDROID_13 ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
  if ((await PermissionsAndroid.request(photos)) !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Pennary needs to see all photos to notice a new screenshot. Choose "Allow all" for photos in your phone settings, then try again.');
  }
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && !(await Notifications.requestPermissionsAsync()).granted) {
    throw new Error('Notifications are blocked for Pennary, so it could not offer to log a payment. Allow them in your phone settings, then try again.');
  }
  PayFeed.setScreenshotWatch(true);
}

export function turnOffScreenshotWatch(): void {
  PayFeed?.setScreenshotWatch?.(false);
}

/** Android forgets the watcher when the phone restarts, so every launch lines it up again. */
export function keepScreenshotWatch(): void {
  try {
    if (screenshotWatch() === 'on') PayFeed?.setScreenshotWatch?.(true);
  } catch {
    // Not worth interrupting a launch for: Settings shows whether the watcher is on.
  }
}
