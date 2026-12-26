import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { VideoThumbnail } from 'expo-video';
import { Platform } from 'react-native';

import { googlePhotoUrl } from './google';
import type { Place } from './store';

// Only the file name is saved with a place, because the folder's address can change when the app updates
export function photoUri(name: string) {
  return new File(Paths.document, name).uri;
}

export function mainPhotoOf({ photos = [], mainPhoto }: Place): string | undefined {
  return photos.find((photo) => photo === mainPhoto) ?? photos[0];
}

// Photos are saved straight away. Videos aren't kept, so they come back to have a frame picked from them
export async function pickPhotos() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    quality: 0.7,
  });
  const assets = result.assets ?? [];
  const videos = assets.filter((asset) => asset.type === 'video').map((asset) => asset.uri);

  // The picker's own copies get cleared by the phone, so keep our own
  const names: string[] = [];
  for (const [index, { uri, type }] of assets.entries()) {
    if (type === 'video') continue;
    const name = `photo-${Date.now()}-${index}${Paths.extname(uri)}`;
    await new File(uri).copy(new File(Paths.document, name));
    names.push(name);
  }
  return { names, videos };
}

// On Android, saving a frame can't find the video from its normal address if a folder has a % in its name.
// Expo Go's folders do
export function videoSource(uri: string) {
  return Platform.OS === 'android' ? new File(uri).contentUri : uri;
}

export async function saveFrame(frame: VideoThumbnail) {
  const image = await ImageManipulator.manipulate(frame).renderAsync();
  const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const name = `frame-${Date.now()}.jpg`;
  await new File(uri).move(new File(Paths.document, name));
  return name;
}

export const isFrame = (name: string) => name.startsWith('frame-');

// The picker makes its own copy of a video, which can be huge. The one in the gallery is never touched
export function deletePickedVideo(uri: string) {
  const file = new File(uri);
  if (uri.startsWith(Paths.cache.uri) && file.exists) file.delete();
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
