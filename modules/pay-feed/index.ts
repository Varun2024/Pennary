import { requireOptionalNativeModule } from 'expo';

export type NotedPayment = { id: string; body: string; date: number };

type PayFeedNative = {
  takeSharedText(): string | null;
  readSharedImage(): Promise<string | null>;
  isListening(): boolean;
  openListenerSettings(): void;
  readNotifications(): NotedPayment[];
  forget(ids: string[]): void;
};

/** Null wherever the native module is absent: Expo Go, the web, or a build made before it existed. */
export const PayFeed = requireOptionalNativeModule<PayFeedNative>('PayFeed');
