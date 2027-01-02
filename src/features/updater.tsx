import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { openURL } from 'expo-linking';
import { Platform, StyleSheet, View } from 'react-native';
import { create } from 'zustand';

import { describeError } from '@/data/store';
import { isNewer, readRelease, RELEASE_PAGE, RELEASES_API, type Release } from '@/lib/update';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, InlineError } from '@/ui/kit';
import { Text } from '@/ui/Text';
import { PayFeed } from '../../modules/pay-feed';

const CHECK_TIMEOUT_MS = 10_000;

type UpdateState = {
  release: Release | null;
  /** 0 to 1 while the new version downloads, otherwise null. */
  progress: number | null;
  error: string | null;
  /** Put away with "Later". It comes back the next time the app starts. */
  hidden: boolean;
};

export const useUpdate = create<UpdateState>(() => ({ release: null, progress: null, error: null, hidden: false }));

export const currentVersion = (): string => Constants.expoConfig?.version ?? '';

/**
 * Asks GitHub whether a newer Pennary has been released. Nothing about the person or their
 * records is sent. Returns true when one is waiting. Only the installed Android app can be
 * updated this way, so elsewhere this does nothing.
 */
// ponytail: checks once each time the app starts, with no saved "last checked" day. Add one if the
// app is ever opened often enough to meet GitHub's limit of 60 unsigned requests an hour.
export async function checkForUpdate(): Promise<boolean> {
  if (Platform.OS !== 'android' || !PayFeed) return false;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' }, signal: abort.signal });
    if (!response.ok) throw new Error('The update check did not get an answer. Try again later.');
    const release = readRelease(await response.json());
    const waiting = release !== null && isNewer(release.version, currentVersion());
    useUpdate.setState({ release: waiting ? release : null, error: null, hidden: false });
    return waiting;
  } catch (failure: unknown) {
    throw new Error(abort.signal.aborted ? 'The update check timed out. Check your connection.' : describeError(failure));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Downloads the new version and hands it to Android, which asks the person before installing.
 * Android only accepts it if it is signed with the same key as the app already installed, so a
 * tampered file cannot replace Pennary. Builds from before 1.6.0 cannot install, so they open the download page.
 */
export async function installUpdate(): Promise<void> {
  const { release, progress } = useUpdate.getState();
  if (!release || progress !== null) return;
  if (!PayFeed?.installApk) {
    await openURL(RELEASE_PAGE);
    return;
  }
  useUpdate.setState({ progress: 0, error: null });
  try {
    const target = new File(Paths.cache, 'Pennary-update.apk');
    if (target.exists) target.delete();
    const task = File.createDownloadTask(release.url, target, {
      onProgress: ({ bytesWritten }) => useUpdate.setState({ progress: Math.min(1, bytesWritten / release.bytes) }),
    });
    const file = await task.downloadAsync();
    if (!file || file.size !== release.bytes) throw new Error('The download did not finish. Check your connection and try again.');
    PayFeed.installApk(file.contentUri);
  } catch (failure: unknown) {
    useUpdate.setState({ error: describeError(failure) });
  } finally {
    useUpdate.setState({ progress: null });
  }
}

/** Shown on Home and in Settings while a newer version is waiting. */
export function UpdateCard() {
  const theme = useTheme();
  const { release, progress, error, hidden } = useUpdate();
  if (!release || hidden) return null;
  const canInstall = Boolean(PayFeed?.installApk);
  const busy = progress !== null;
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.ink }]} accessibilityLiveRegion="polite">
      <Text variant="label" color="inkSoft">Update</Text>
      <Text variant="bodyStrong">Pennary {release.version} is ready</Text>
      <Text color="inkSoft">
        {canInstall
          ? `A ${Math.round(release.bytes / (1024 * 1024))} MB download. Android will ask before installing. Your records stay as they are.`
          : 'This version has to be installed from its download page. Your records stay as they are.'}
      </Text>
      <InlineError text={error} />
      {busy ? (
        <View
          style={[styles.track, { backgroundColor: theme.sunken }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round((progress ?? 0) * 100) }}
        >
          <View style={[styles.fill, { backgroundColor: theme.ink, width: `${Math.round((progress ?? 0) * 100)}%` }]} />
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button
          label={busy ? `Downloading ${Math.round((progress ?? 0) * 100)}%` : error ? 'Try the download again' : canInstall ? 'Download and install' : 'Open download page'}
          disabled={busy}
          style={{ flex: 1 }}
          onPress={() => void installUpdate()}
        />
        {busy ? null : <Button label="Later" kind="quiet" onPress={() => useUpdate.setState({ hidden: true })} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The same dashed edge as a reminder: it is a passing notice, not a lasting card.
  card: { padding: space.lg, borderRadius: radius.card, borderWidth: 1.5, borderStyle: 'dashed', gap: space.sm, marginTop: space.lg },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
});
