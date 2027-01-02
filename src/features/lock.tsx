import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { dark, light, space } from '@/theme/tokens';
import { Button } from '@/ui/kit';
import { Mascot } from '@/ui/Mascot';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

const SUPPORTED = Platform.OS !== 'web';
/** Switching apps for a moment (to copy an amount, say) should not demand a fingerprint again. */
const GRACE_MS = 30_000;
/** Set while the lock is being switched on, so the gate does not ask again a second after the owner just confirmed. */
let justConfirmed = false;

async function phoneHasLock(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

/** Fingerprint, face or the phone's own PIN or pattern. Pennary never sees or stores any of them. */
async function confirmOwner(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage });
  return result.success;
}

export async function turnOnLock(): Promise<void> {
  if (!SUPPORTED) throw new Error('The app lock needs the app on a phone.');
  if (!(await phoneHasLock())) {
    throw new Error('Set a fingerprint or screen lock in your phone settings first. Pennary uses that to lock the app.');
  }
  if (!(await confirmOwner('Confirm it is you to lock Pennary'))) throw new Error('Not confirmed, so the lock stays off.');
  justConfirmed = true;
  await useStore.getState().setLock(true);
}

export async function turnOffLock(): Promise<void> {
  if (SUPPORTED && (await phoneHasLock()) && !(await confirmOwner('Confirm it is you to remove the lock'))) {
    throw new Error('Not confirmed, so the lock stays on.');
  }
  await useStore.getState().setLock(false);
}

/**
 * Covers the app until the owner is confirmed: at launch, and after the app has been
 * in the background for longer than the grace period. Mounted only while the lock is on.
 */
export function LockGate() {
  const insets = useSafeAreaInsets();
  const locked = useUi((s) => s.locked);
  const setLocked = useUi((s) => s.setLocked);
  const notify = useUi((s) => s.notify);
  const [asking, setAsking] = useState(false);
  // Shown on the cover itself: a notice would be drawn underneath it.
  const [problem, setProblem] = useState<string | null>(null);
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (asking) return;
    setAsking(true);
    setProblem(null);
    try {
      if (!(await phoneHasLock())) {
        // The phone's lock was removed, so there is nothing left to check against. Locking
        // the owner out of their own data for good would be worse than opening.
        await useStore.getState().setLock(false);
        setLocked(false);
        notify('Your phone no longer has a screen lock, so the app lock was turned off.');
        return;
      }
      if (await confirmOwner('Unlock Pennary')) setLocked(false);
      else setProblem('Not confirmed. Tap Unlock to try again. After several misses your phone may ask you to wait a little.');
    } catch {
      setProblem('Pennary could not reach your fingerprint or screen lock. Tap Unlock to try again.');
    } finally {
      setAsking(false);
    }
  }, [asking, notify, setLocked]);

  // Lock on mount (app launch, or the lock just being enabled by a restored setting) and prompt once.
  useEffect(() => {
    if (justConfirmed) justConfirmed = false;
    else setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);

  const prompted = useRef(false);
  useEffect(() => {
    if (!locked || prompted.current) return;
    prompted.current = true;
    void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt.current = Date.now();
        return;
      }
      if (state !== 'active' || leftAt.current === null) return;
      const away = Date.now() - leftAt.current;
      leftAt.current = null;
      if (away > GRACE_MS) {
        prompted.current = false;
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [setLocked]);

  if (!locked) return null;
  return (
    <View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, styles.cover, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
    >
      <View style={styles.middle}>
        <Mascot mood="sleepy" size={120} interactive={false} />
        <Text variant="display" color={dark.ink} center style={{ marginTop: space.lg }} accessibilityRole="header">
          Pennary is locked
        </Text>
        <Text color={light.heroSoft} center style={{ marginTop: space.sm }}>
          Use your fingerprint, face or phone screen lock to open your diary.
        </Text>
        {problem ? (
          <Text color={dark.bad} center style={{ marginTop: space.md }} accessibilityLiveRegion="polite">
            {problem}
          </Text>
        ) : null}
      </View>
      <Button label={asking ? 'Checking' : 'Unlock'} disabled={asking} onPress={() => void unlock()} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Ink in both themes, like the intro: nothing of the app shows through.
  cover: { backgroundColor: light.ink, paddingHorizontal: space.xl, justifyContent: 'space-between' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
