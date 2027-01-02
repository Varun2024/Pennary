import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { startAutoBackup } from '@/features/autoBackup';
import { keepScreenshotWatch } from '@/features/autofill';
import { Intro } from '@/features/Intro';
import { LockGate } from '@/features/lock';
import { syncReminders } from '@/features/reminders';
import { takeSharedPayment } from '@/features/sms';
import { checkForUpdate } from '@/features/updater';
import { SavedHost } from '@/features/Saved';
import { SheetHost } from '@/features/sheets';
import { Onboarding } from '@/features/Onboarding';
import { startWidgetSync } from '@/features/widget';
import { todayKey } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useIsDark, useTheme } from '@/theme/useTheme';
import { Button, NoticeHost } from '@/ui/kit';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

/**
 * Shown in place of a screen that failed to draw. Records are in the database, not on the
 * screen, so a crash here loses nothing.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, backgroundColor: theme.bg }}>
      <Text variant="title">This screen hit a problem</Text>
      <Text color="inkSoft">Your records are safe. Try again, and if it keeps happening, close Pennary and open it again.</Text>
      <Button label="Try again" onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const theme = useTheme();
  const isDark = useIsDark();
  const status = useStore((s) => s.status);
  const error = useStore((s) => s.error);
  const load = useStore((s) => s.load);
  const sheetOpen = useUi((s) => s.sheet !== null);
  // First run only: nothing logged, no budget, and the welcome not yet seen.
  const showWelcome = useStore((s) => !s.settings.welcomed && s.txs.length === 0 && s.settings.budget === 0);
  const bills = useStore((s) => s.bills);
  const remindersOn = useStore((s) => s.settings.reminders);
  const lockOn = useStore((s) => s.settings.lock);
  const locked = useUi((s) => s.locked);
  const notify = useUi((s) => s.notify);
  const [introDone, setIntroDone] = useState(false);
  const endIntro = useCallback(() => setIntroDone(true), []);
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
  });

  useEffect(() => {
    void load();
  }, [load]);

  // Reminders are rebuilt whenever the bills or the switch change, and on every launch.
  useEffect(() => {
    if (status !== 'ready') return;
    syncReminders(bills, remindersOn).catch(() => notify('Bill reminders could not be updated.', 'bad'));
  }, [status, bills, remindersOn, notify]);

  // A payment shared to Pennary from another app, as text or a receipt image, opens the add sheet filled in.
  const openSheet = useUi((s) => s.openSheet);
  useEffect(() => {
    if (status !== 'ready') return;
    const check = async () => {
      const shared = await takeSharedPayment();
      if (!shared) return;
      if (!shared.payment) {
        notify('Pennary could not find a payment amount in what you shared.', 'bad');
        return;
      }
      openSheet({ kind: 'expense', prefill: { amount: shared.payment.amount, note: shared.payment.merchant, day: todayKey(), smsId: '', altAmount: shared.payment.other } });
    };
    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, [status, notify, openSheet]);

  useEffect(() => startAutoBackup(), []);
  // A failed check at start is not worth interrupting anyone for; Settings has a button that reports it.
  useEffect(() => void checkForUpdate().catch(() => undefined), []);
  useEffect(() => startWidgetSync(), []);
  useEffect(() => keepScreenshotWatch(), []);

  // A font that fails to load must not lock anyone out of their data: system type is the fallback.
  const fontsSettled = fontsLoaded || fontError !== null;

  let body;
  if (status === 'error') {
    body = (
      <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
        <Text variant="title">Your data could not be opened</Text>
        <Text color="inkSoft">{error ?? 'The database on this phone did not respond.'} Nothing has been deleted.</Text>
        <Button label="Try again" onPress={() => void load()} />
      </View>
    );
  } else if (status === 'loading' || !fontsSettled) {
    // The intro covers this state.
    body = null;
  } else {
    body = (
      <>
        {/* TalkBack must not reach the screen behind an open sheet. */}
        <View style={{ flex: 1 }} importantForAccessibility={sheetOpen || showWelcome || locked ? 'no-hide-descendants' : 'auto'}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: 'slide_from_right' }} />
        </View>
        {showWelcome ? <Onboarding /> : null}
        <SheetHost />
        <SavedHost />
        {/* Above the sheets, so a message about a sheet that stays open can be read. */}
        <NoticeHost />
        {lockOn ? <LockGate /> : null}
      </>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <StatusBar style={isDark || (!introDone && status !== 'error') ? 'light' : 'dark'} />
        {body}
        {introDone || status === 'error' ? null : (
          <Intro ready={status === 'ready' && fontsSettled} fontsLoaded={fontsLoaded} onDone={endIntro} />
        )}
      </View>
    </SafeAreaProvider>
  );
}
