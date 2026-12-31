import { PermissionsAndroid } from 'react-native';

import { useStore } from '@/data/store';
import { dayKey } from '@/lib/dates';
import { parseBankSms } from '@/lib/sms';

import { SmsInbox } from '../../modules/sms-inbox';

export type SmsSuggestion = { id: string; amount: number; merchant: string; day: string };

const LOOKBACK_DAYS = 7;
const MAX_MESSAGES = 300;
const MAX_SUGGESTIONS = 5;

/** Asks Android for permission to read messages, then switches the feature on. */
export async function turnOnSms(): Promise<void> {
  if (!SmsInbox) throw new Error('This build cannot read messages. Install the latest Pennary APK.');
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

/**
 * Payment messages from the last week that have not been handled yet, newest first. A message
 * is left out once it was added or dismissed, or when an expense of the same amount already
 * exists on the same day, which usually means it was logged by hand.
 */
export async function scanSms(): Promise<SmsSuggestion[]> {
  const { settings, smsSeen, txs } = useStore.getState();
  if (!SmsInbox || !settings.smsOn) return [];
  const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
  if (!granted) return [];
  const messages = await SmsInbox.readSince(Date.now() - LOOKBACK_DAYS * 86_400_000, MAX_MESSAGES);
  const seen = new Set(smsSeen);
  const found: SmsSuggestion[] = [];
  for (const message of messages) {
    if (found.length >= MAX_SUGGESTIONS) break;
    if (seen.has(message.id)) continue;
    const payment = parseBankSms(message.body);
    if (!payment) continue;
    const day = dayKey(new Date(message.date));
    if (txs.some((tx) => tx.day === day && tx.amount === payment.amount)) continue;
    found.push({ id: message.id, amount: payment.amount, merchant: payment.merchant, day });
  }
  return found;
}
