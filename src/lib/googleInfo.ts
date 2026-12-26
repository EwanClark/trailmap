import { useEffect } from 'react';

import { getPlaceInfo, isOnGoogle, PlaceInfo } from './google';
import { DAY, THREE_MONTHS } from './lookup';
import { deletePhoto, isGooglePhoto, saveGooglePhoto } from './photos';
import { Place, useApp } from './store';

export type GoogleInfo = PlaceInfo & {
  refreshAfter: number;
  // Set once you remove one of Google's photos, so it doesn't come back
  keepPhotos?: boolean;
};

const PHOTOS = 2;

// So closing and opening a card quickly doesn't look the same place up twice
const looking = new Set<string>();

// Saves what Google knows about a place with it, and gets it all again after 3 months
export function useGoogleInfo(place: Place) {
  const { setPlaces } = useApp();

  function change(changes: (current: Place) => Partial<Place>) {
    setPlaces((places) => places.map((p) => (p.id === place.id ? { ...p, ...changes(p) } : p)));
  }

  function refreshIn(time: number) {
    change(({ google }) => (google ? { google: { ...google, refreshAfter: Date.now() + time } } : {}));
  }

  async function lookUp() {
    const { photos, ...details } = await getPlaceInfo(place.id);
    change(({ google }) => ({ google: { ...details, keepPhotos: google?.keepPhotos, refreshAfter: 0 } }));

    if (photos.length && !place.google?.keepPhotos) {
      const names = await savePhotos(photos.slice(0, PHOTOS));
      // New ones take the places of the old ones, so your order and main photo stay the same
      change((current) => {
        const left = [...names];
        let { mainPhoto } = current;
        const swapped = (current.photos ?? []).flatMap((name) => {
          if (!isGooglePhoto(name)) return name;
          if (name === current.mainPhoto) mainPhoto = left[0];
          return left.splice(0, 1);
        });
        return { photos: [...swapped, ...left], mainPhoto };
      });
      place.photos?.filter(isGooglePhoto).forEach(deletePhoto);
    }
    refreshIn(THREE_MONTHS);
  }

  useEffect(() => {
    if (!isOnGoogle(place) || looking.has(place.id)) return;
    if (Date.now() < (place.google?.refreshAfter ?? 0)) return;
    looking.add(place.id);
    lookUp()
      // What's already saved stays, so there's no rush to try again
      .catch(() => refreshIn(DAY))
      .finally(() => looking.delete(place.id));
  }, [place.id]);
}

// All of them or none, so a bad signal doesn't leave spare files behind
async function savePhotos(googleNames: string[]) {
  const names: string[] = [];
  try {
    for (const googleName of googleNames) names.push(await saveGooglePhoto(googleName));
  } catch (error) {
    names.forEach(deletePhoto);
    throw error;
  }
  return names;
}
