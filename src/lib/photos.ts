import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { googlePhotoUrl } from './google';

// Only the file name is saved with a place, because the folder's address can change when the app updates
export function photoUri(name: string) {
  return new File(Paths.document, name).uri;
}

export async function pickPhotos() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 0.7,
  });
  if (result.canceled) return [];

  // The picker's own copies get cleared by the phone, so keep our own
  const names: string[] = [];
  for (const [index, { uri }] of result.assets.entries()) {
    const name = `photo-${Date.now()}-${index}${Paths.extname(uri)}`;
    await new File(uri).copy(new File(Paths.document, name));
    names.push(name);
  }
  return names;
}

export const isGooglePhoto = (name: string) => name.startsWith('google-');

export async function saveGooglePhoto(googleName: string) {
  const name = `google-${Date.now()}.jpg`;
  await File.downloadFileAsync(googlePhotoUrl(googleName), new File(Paths.document, name));
  return name;
}

export function deletePhoto(name: string) {
  const file = new File(Paths.document, name);
  if (file.exists) file.delete();
}
