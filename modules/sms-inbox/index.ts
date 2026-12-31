import { requireOptionalNativeModule } from 'expo';

export type RawSms = { id: string; address: string; body: string; date: number };

type SmsInboxNative = {
  readSince(sinceMs: number, limit: number): Promise<RawSms[]>;
};

/** Null wherever the native module is absent: Expo Go, the web, or a build made before it existed. */
export const SmsInbox = requireOptionalNativeModule<SmsInboxNative>('SmsInbox');
