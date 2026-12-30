import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';

import { loadAll } from '@/data/db';
import { useStore } from '@/data/store';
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
}

/**
 * Asks for a folder outside the app (Documents, say) and keeps a backup file there from then on.
 * Files in such a folder survive uninstalling the app, which the app's own storage does not.
 */
export async function chooseBackupFolder(): Promise<void> {
  if (Platform.OS === 'web') throw new Error('Automatic backup needs the app on a phone.');
  const folder = await Directory.pickDirectoryAsync();
  if (isEmpty() && existingBackup(folder)) {
    throw new Error('That folder already holds a Pennary backup. Use "Restore from a backup file" first, so it is not overwritten.');
  }
  await useStore.getState().setBackupFolder(folder.uri);
  if (!isEmpty()) await writeBackup(folder.uri);
}

export async function stopAutoBackup(): Promise<void> {
  await useStore.getState().setBackupFolder('');
}

let warned = false;

/**
 * Rewrites the backup file a few seconds after the data last changed. Returns a stop function.
 * A failure is reported once per launch rather than on every change.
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
        if (warned) return;
        warned = true;
        useUi.getState().notify('Automatic backup failed. Choose the backup folder again in Settings.', 'bad');
      });
    }, SETTLE_MS);
  });
  return () => {
    if (timer) clearTimeout(timer);
    unsubscribe();
  };
}
