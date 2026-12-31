import type { SmsPayment } from '@/lib/sms';

export type SmsSuggestion = {
  /** Where it came from and its id there, used to remember it was handled. */
  id: string;
  amount: number;
  merchant: string;
  day: string;
};

export type NotificationAccess = 'on' | 'off' | 'unsupported';

/** Reading messages and notifications only exists in the installed Android app; elsewhere these do nothing. */
export async function turnOnSms(): Promise<void> {
  throw new Error('Reading bank messages needs the installed Android app.');
}

export async function scanPayments(): Promise<SmsSuggestion[]> {
  return [];
}

export function notificationAccess(): NotificationAccess {
  return 'unsupported';
}

export function openNotificationAccess(): void {
  throw new Error('Payment notifications need the installed Android app.');
}

/** A payment in text shared to Pennary from another app, if there is one waiting. */
export function takeSharedPayment(): { text: string; payment: SmsPayment | null } | null {
  return null;
}
