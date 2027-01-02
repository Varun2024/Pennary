import { requireOptionalNativeModule } from 'expo';

export type NotedPayment = { id: string; body: string; date: number };

type PayFeedNative = {
  takeSharedText(): string | null;
  readSharedImage(): Promise<string | null>;
  /** Absent in builds before 1.6.0. Rejects with PDF_PASSWORD in its message when the password is wrong or missing. */
  readPdfText?(uri: string, password: string): Promise<string>;
  /** Absent in builds before 1.6.0. Opens Android's install prompt for a downloaded Pennary APK. */
  installApk?(contentUri: string): void;
  /** Absent in builds before 1.7.0. Opens a UPI app with the link and resolves with its answer, or null when it gives none. */
  payUpi?(link: string): Promise<string | null>;
  /** Absent in builds before 1.7.0. */
  screenshotWatch?(): boolean;
  setScreenshotWatch?(on: boolean): void;
  isListening(): boolean;
  openListenerSettings(): void;
  readNotifications(): NotedPayment[];
  forget(ids: string[]): void;
};

/** Null wherever the native module is absent: Expo Go, the web, or a build made before it existed. */
export const PayFeed = requireOptionalNativeModule<PayFeedNative>('PayFeed');
