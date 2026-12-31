import { PermissionsAndroid } from 'react-native';

import { useStore } from '@/data/store';
import { dayKey } from '@/lib/dates';
import { mergePayments, parseBankSms, parseReceiptText, type FoundPayment, type SmsPayment } from '@/lib/sms';

import { PayFeed } from '../../modules/pay-feed';
import { SENSITIVE_SOURCES } from './sources';
import { SmsInbox } from '../../modules/sms-inbox';

export type SmsSuggestion = FoundPayment;
export type NotificationAccess = 'on' | 'off' | 'unsupported';

const LOOKBACK_DAYS = 7;
const MAX_MESSAGES = 300;
const MAX_SUGGESTIONS = 5;

/** Asks Android for permission to read messages, then switches the feature on. */
export async function turnOnSms(): Promise<void> {
  if (!SmsInbox || !SENSITIVE_SOURCES) throw new Error('This version of Pennary cannot read messages.');
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
    title: 'Let Pennary read bank messages?',
    message: 'Pennary looks for payment messages from your bank and offers them as expenses for you to confirm. Messages are read on this phone only and are never sent anywhere.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Permission was not given, so bank messages stay off. You can allow SMS for Pennary in your phone settings.');
  }
  await useStore.getState().setSmsOn(true);
}

export function notificationAccess(): NotificationAccess {
  if (!PayFeed || !SENSITIVE_SOURCES) return 'unsupported';
  try {
    return PayFeed.isListening() ? 'on' : 'off';
  } catch {
    return 'unsupported';
  }
}

export function openNotificationAccess(): void {
  if (!PayFeed) throw new Error('This build cannot read payment notifications. Install the latest Pennary APK.');
  PayFeed.openListenerSettings();
}

async function fromMessages(): Promise<FoundPayment[]> {
  if (!SmsInbox || !SENSITIVE_SOURCES || !useStore.getState().settings.smsOn) return [];
  if (!(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS))) return [];
  const messages = await SmsInbox.readSince(Date.now() - LOOKBACK_DAYS * 86_400_000, MAX_MESSAGES);
  return messages.flatMap((message) => {
    const payment = parseBankSms(message.body);
    return payment ? [{ id: `s:${message.id}`, ...payment, day: dayKey(new Date(message.date)) }] : [];
  });
}

function fromNotifications(): FoundPayment[] {
  if (notificationAccess() !== 'on' || !PayFeed) return [];
  return PayFeed.readNotifications().flatMap((note) => {
    const payment = parseBankSms(note.body);
    return payment ? [{ id: `n:${note.id}`, ...payment, day: dayKey(new Date(note.date)) }] : [];
  });
}

/**
 * Payments from the last week, found in bank messages and payment-app notifications, that have
 * not been handled yet. One is left out once it was added or dismissed, or when an expense of
 * the same amount already exists on the same day, which usually means it was logged by hand.
 */
export async function scanPayments(): Promise<SmsSuggestion[]> {
  const { smsSeen, txs } = useStore.getState();
  const seen = new Set(smsSeen);
  // Notifications first: they usually name the payee, which a bank text often leaves out.
  const found = [...fromNotifications(), ...(await fromMessages())].filter((item) => !seen.has(item.id));
  return mergePayments(found)
    .filter((item) => !txs.some((tx) => tx.day === item.day && tx.amount === item.amount))
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * A payment shared to Pennary from another app: as text, or as a receipt image whose words are
 * read on this phone. Null when nothing was shared.
 */
export async function takeSharedPayment(): Promise<{ payment: SmsPayment | null } | null> {
  if (!PayFeed) return null;
  let text: string | null = null;
  let imageText: string | null = null;
  try {
    text = PayFeed.takeSharedText();
    imageText = await PayFeed.readSharedImage();
  } catch {
    // Something was shared but could not be read; say so instead of doing nothing.
    return { payment: null };
  }
  if ((text ?? '').trim() === '' && imageText === null) return null;
  return { payment: (text ? parseBankSms(text) : null) ?? (imageText ? parseReceiptText(imageText) : null) };
}
