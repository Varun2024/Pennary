import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';

import { loadAll } from '@/data/db';
import { describeError, useStore } from '@/data/store';
import { toBackup } from '@/lib/backup';
import { useUi } from '@/ui/uiStore';

export const AUTO_BACKUP_NAME = 'pennary-backup.json';
const SETTLE_MS = 3_000;

function existingBackup(folder: Directory): File | null {
  for (const entry of folder.list()) {
    if (entry instanceof File && entry.name === AUTO_BACKUP_NAME) return entry;
  }
  return null;
}

/** True when there is nothing worth saving, so an empty app can never overwrite a real backup. */
function isEmpty(): boolean {
  const s = useStore.getState();
  return s.txs.length === 0 && s.bills.length === 0 && s.goals.length === 0 && s.ious.length === 0;
}

async function writeBackup(folderUri: string): Promise<void> {
  const folder = new Directory(folderUri);
  const data = await loadAll();
  const file = existingBackup(folder) ?? folder.createFile(AUTO_BACKUP_NAME, 'application/json');
  await file.write(toBackup(data, new Date().toISOString()));
  await useStore.getState().setBackupSaved(new Date().toISOString());
  useUi.getState().setBackupError(null);
}

const WRITE_FAILED = 'The backup file could not be written. The folder may have been moved or removed. Choose the backup folder again.';

/**
 * Asks for a folder outside the app (Documents, say) and keeps a backup file there from then on.
 * Files in such a folder survive uninstalling the app, which the app's own storage does not.
 */
export async function chooseBackupFolder(): Promise<boolean> {
  if (Platform.OS === 'web') throw new Error('Automatic backup needs the app on a phone.');
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (failure: unknown) {
    // Backing out of the picker is a choice, not a failure.
    if (/cancel/i.test(describeError(failure))) return false;
    throw failure;
  }
  if (isEmpty() && existingBackup(folder)) {
    throw new Error('That folder already holds a Pennary backup. Use "Restore from a backup file" first, so it is not overwritten.');
  }
  const before = useStore.getState().settings;
  await useStore.getState().setBackupFolder(folder.uri);
  if (isEmpty()) return true;
  try {
    await writeBackup(folder.uri);
  } catch {
    // Never leave "on" showing for a folder that could not be written: go back to what was set before.
    await useStore.getState().setBackupFolder(before.backupFolder);
    if (before.backupSavedAt !== '') await useStore.getState().setBackupSaved(before.backupSavedAt);
    throw new Error('Pennary could not write a backup to that folder, so nothing was changed. Pick another folder, such as Documents.');
  }
  return true;
}

/** Writes the backup now. For the "Try again" button after a failed automatic backup. */
export async function backupNow(): Promise<void> {
  const folderUri = useStore.getState().settings.backupFolder;
  if (folderUri === '') throw new Error('Choose a backup folder first.');
  try {
    await writeBackup(folderUri);
  } catch {
    useUi.getState().setBackupError(WRITE_FAILED);
    throw new Error(WRITE_FAILED);
  }
}

export async function stopAutoBackup(): Promise<void> {
  await useStore.getState().setBackupFolder('');
  useUi.getState().setBackupError(null);
}

/**
 * Rewrites the backup file a few seconds after the data last changed. Returns a stop function.
 * A failure is said once, then stays written in Settings until a backup succeeds.
 */
export function startAutoBackup(): () => void {
  if (Platform.OS === 'web') return () => undefined;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = useStore.subscribe((state, previous) => {
    const folderUri = state.settings.backupFolder;
    const changed =
      state.txs !== previous.txs || state.bills !== previous.bills || state.categories !== previous.categories ||
      state.goals !== previous.goals || state.goalEntries !== previous.goalEntries || state.ious !== previous.ious ||
      state.noSpendDays !== previous.noSpendDays || state.settings.budget !== previous.settings.budget;
    if (!changed || folderUri === '' || state.status !== 'ready' || isEmpty()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      writeBackup(folderUri).catch(() => {
        const ui = useUi.getState();
        if (ui.backupError === null) ui.notify('Automatic backup failed. Open Settings to fix it.', 'bad');
        ui.setBackupError(WRITE_FAILED);
      });
    }, SETTLE_MS);
  });
  return () => {
    if (timer) clearTimeout(timer);
    unsubscribe();
  };
}
