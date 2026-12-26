import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import type { Place, PlaceType, Settings } from './store';

export type AppData = { places: Place[]; types: PlaceType[]; settings: Settings };

// One file holds everything. It starts with how long the info is, then the info, then the photos one after another
type Info = AppData & { app: 'trailmap'; photos: { name: string; size: number }[] };
export type Backup = { info: Info; file: File; photosStart: number };

const LENGTH_DIGITS = 10;
const FILE_TYPE = 'application/octet-stream';
// Since Android 11, apps can add their own files here without asking
const DOWNLOADS = 'file:///storage/emulated/0/Download';
// The same folder, the way Android's file picker knows it. Its own Downloads shortcut doesn't always show every file
const DOWNLOADS_IN_PICKER = 'content://com.android.externalstorage.documents/document/primary%3ADownload';

function newCacheFile(name: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  return file;
}

async function copyToCache(from: File) {
  const copy = new File(Paths.cache, 'backup-copy.trailmap');
  if (copy.exists) copy.delete();
  await from.copy(copy);
  return copy;
}

// Saves to Downloads on Android and gives back the file's name.
// On iPhone it opens the share menu, which has Save to Files
export async function exportBackup(data: AppData) {
  // Such as "2026-12-26 18.30"
  const time = new Date().toLocaleString('sv').slice(0, 16).replace(':', '.');
  const name = `Trailmap ${time}.trailmap`;
  // Only the folder is allowed to make a new file there. Making one from its full address is refused
  const backup = Platform.OS === 'android' ? new Directory(DOWNLOADS).createFile(name, FILE_TYPE) : newCacheFile(name);

  const files = data.places
    .flatMap((place) => place.photos ?? [])
    .map((photo) => new File(Paths.document, photo))
    .filter((file) => file.exists);
  const photos = files.map(({ name, size }) => ({ name, size }));
  const infoFile = newCacheFile('backup-info.json');
  await infoFile.write(JSON.stringify({ app: 'trailmap', ...data, photos }));
  const length = String(infoFile.size).padStart(LENGTH_DIGITS, '0');

  try {
    const handle = backup.open(FileMode.Truncate);
    try {
      await handle.writeBytes(Uint8Array.from(length, (digit) => digit.charCodeAt(0)));
      for (const file of [infoFile, ...files]) await handle.writeBytes(await file.bytes());
    } finally {
      handle.close();
    }
    // Read it back the same way importing does, so it never says it's saved when it isn't
    const size = [infoFile, ...files].reduce((total, file) => total + file.size, LENGTH_DIGITS);
    if ((await copyToCache(backup)).size !== size) throw new Error("The file didn't save properly. Check your phone has enough space.");
  } catch (e) {
    // Half a file is no use
    if (backup.exists) backup.delete();
    throw e;
  } finally {
    infoFile.delete();
  }
  if (Platform.OS === 'ios') await shareAsync(backup.uri, { mimeType: FILE_TYPE });
  return name;
}

// Nothing in the app changes until the backup is restored. Null if you didn't pick one
export async function pickBackup(): Promise<Backup | null> {
  const picked = await File.pickFileAsync(Platform.OS === 'android' ? { initialUri: DOWNLOADS_IN_PICKER } : undefined);
  if (picked.canceled) return null;

  // It could be in Google Drive, so get the whole thing first
  const file = await copyToCache(picked.result);

  const handle = file.open(FileMode.ReadOnly);
  try {
    const length = Number(String.fromCharCode(...(await handle.readBytes(LENGTH_DIGITS))));
    if (!(length > 0 && length < file.size)) throw new Error();
    const infoFile = newCacheFile('backup-info.json');
    await infoFile.write(await handle.readBytes(length));
    const info: Info = JSON.parse(await infoFile.text());
    infoFile.delete();

    const photosStart = LENGTH_DIGITS + length;
    const isWhole = file.size === info.photos.reduce((total, photo) => total + photo.size, photosStart);
    // Someone else could have made the file, so only allow names the app gives its own photos
    const namesAreFine = info.photos.every(({ name }) => /^(photo|frame|google)-[\w.-]+$/.test(name));
    if (info.app !== 'trailmap' || !isWhole || !namesAreFine) throw new Error();
    return { info, file, photosStart };
  } catch {
    file.delete();
    throw new Error("This isn't a Trailmap file, or part of it is missing.");
  } finally {
    handle.close();
  }
}

export async function restorePhotos({ info, file, photosStart }: Backup) {
  const handle = file.open(FileMode.ReadOnly);
  handle.offset = photosStart;
  const added: File[] = [];
  try {
    for (const { name, size } of info.photos) {
      const bytes = await handle.readBytes(size);
      const photo = new File(Paths.document, name);
      // Names are never used twice, so if it's already here it's the same photo
      if (photo.exists && photo.size === size) continue;
      added.push(photo);
      photo.create({ overwrite: true });
      await photo.write(bytes);
    }
  } catch (e) {
    // Such as running out of space
    added.forEach((photo) => photo.exists && photo.delete());
    throw e;
  } finally {
    handle.close();
  }
  file.delete();
}
