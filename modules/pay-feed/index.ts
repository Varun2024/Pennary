import { requireOptionalNativeModule } from 'expo';

export type NotedPayment = { id: string; body: string; date: number };

type PayFeedNative = {
  takeSharedText(): string | null;
  readSharedImage(): Promise<string | null>;
  /** Absent in builds before 1.6.0. Rejects with PDF_PASSWORD in its message when the password is wrong or missing. */
  readPdfText?(uri: string, password: string): Promise<string>;
  /** Absent in builds before 1.6.0. Opens Android's install prompt for a downloaded Pennary APK. */
  installApk?(contentUri: string): void;
  isListening(): boolean;
  openListenerSettings(): void;
  readNotifications(): NotedPayment[];
  forget(ids: string[]): void;
};

/** Null wherever the native module is absent: Expo Go, the web, or a build made before it existed. */
export const PayFeed = requireOptionalNativeModule<PayFeedNative>('PayFeed');
