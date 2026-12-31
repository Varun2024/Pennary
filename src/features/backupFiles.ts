import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { loadAll } from '@/data/db';
import { useStore } from '@/data/store';
import { MAX_BACKUP_BYTES, toBackup, toCsv } from '@/lib/backup';
import { todayKey } from '@/lib/dates';

/** Writes text to a temporary file and hands it to the phone's share sheet (Drive, email, Files). */
async function shareText(name: string, text: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (!(await isAvailableAsync())) throw new Error('Sharing files is not available on this device.');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await shareAsync(file.uri, { mimeType, dialogTitle });
}

/** Everything in the database, read fresh so the file matches what is saved, not what is on screen. */
export async function exportBackup(): Promise<void> {
  const data = await loadAll();
  await shareText(
    `pennary-backup-${todayKey()}.json`,
    toBackup(data, new Date().toISOString()),
    'application/json',
    'Save your Pennary backup',
  );
}

export async function exportCsv(): Promise<void> {
  const data = await loadAll();
  if (data.txs.length === 0) throw new Error('There are no expenses to export yet.');
  await shareText(`pennary-expenses-${todayKey()}.csv`, toCsv(data.txs, data.categories), 'text/csv', 'Export your expenses');
}

/** The text of a file the person picked. A browser hands over the file itself; the phone gives a location to read. */
export async function readPickedText(asset: DocumentPickerAsset, maxBytes: number, what: string): Promise<string> {
  const tooLarge = new Error(`That file is too large to be ${what}.`);
  if (asset.size !== undefined && asset.size > maxBytes) throw tooLarge;
  const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
  if (text.length > maxBytes) throw tooLarge;
  return text;
}

/** Lets the person choose a backup file. Returns its text, or null if they backed out. */
export async function pickBackupText(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if (!asset) return null;
  return readPickedText(asset, MAX_BACKUP_BYTES, 'a Pennary backup');
}

/** Picks a backup file and restores it. Returns false if the person backed out of choosing. */
export async function restoreFromPickedFile(): Promise<boolean> {
  const text = await pickBackupText();
  if (text === null) return false;
  await useStore.getState().restore(text);
  return true;
}

/** The raw bytes of a picked file, for formats that are not text. */
export async function readPickedBytes(asset: DocumentPickerAsset, maxBytes: number, what: string): Promise<Uint8Array> {
  if (asset.size !== undefined && asset.size > maxBytes) throw new Error(`That file is too large to be ${what}.`);
  const buffer = asset.file ? await asset.file.arrayBuffer() : await new File(asset.uri).arrayBuffer();
  if (buffer.byteLength > maxBytes) throw new Error(`That file is too large to be ${what}.`);
  return new Uint8Array(buffer);
}
