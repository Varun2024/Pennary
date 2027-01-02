import type { UpiOutcome } from '@/lib/upi';

export type ScreenshotWatch = 'on' | 'off' | 'unsupported';

/** Paying from Pennary and the screenshot watcher only exist in the installed Android app. */
export function canScanToPay(): boolean {
  return false;
}

export async function payWithUpi(_link: string): Promise<{ outcome: UpiOutcome; status: string }> {
  throw new Error('Paying from Pennary needs the installed Android app.');
}

export function screenshotWatch(): ScreenshotWatch {
  return 'unsupported';
}

export async function turnOnScreenshotWatch(): Promise<void> {
  throw new Error('Watching for payment screenshots needs the installed Android app.');
}

export function turnOffScreenshotWatch(): void {}

export function keepScreenshotWatch(): void {}
