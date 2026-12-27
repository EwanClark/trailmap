import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { startTransition, useOptimistic, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { usefulHours } from '../lib/hours';
import { deletePhoto, deletePickedVideo, isFrame, isGooglePhoto, mainPhotoOf, pickPhotos } from '../lib/photos';
import { OTHER, Place, useApp } from '../lib/store';
import type { useWeather } from '../lib/weather';
import { showDialog } from './Dialog';
import { FramePicker } from './FramePicker';
import { GettingThere, useTravel } from './GettingThere';
import { OpeningHours } from './OpeningHours';
import { PhotoPosition } from './PhotoPosition';
import { PhotoRow } from './PhotoRow';
import { PhotoViewer } from './PhotoViewer';
import { Stars } from './Stars';
import { Tappable } from './Tappable';
import { TypePicker } from './TypePicker';
import { WeatherDays } from './WeatherInfo';

type Props = {
  place: Place;
  // Without this it only shows what's known about the place, and nothing of your own
  added: boolean;
  cardShape: number;
  weather: ReturnType<typeof useWeather>;
  travel: ReturnType<typeof useTravel>;
  onDragging: (dragging: boolean) => void;
};

// Everything about a place, shown when its card is open
export function PlaceDetails({ place, added, cardShape, weather, travel, onDragging }: Props) {
  const { changePlace, setPlaces, colours } = useApp();
  const photos = place.photos ?? [];
  const mainPhoto = mainPhotoOf(place);
  const hours = usefulHours(place.google?.hours);
  const [viewing, setViewing] = useState<number | null>(null);
  const [positioning, setPositioning] = useState(false);
  // Videos still waiting for a frame to be picked, one at a time
  const [videos, setVideos] = useState<string[]>([]);

  // Google's photos can arrive while you're choosing, so this adds to the latest ones
  function savePhotos(names: string[]) {
    setPlaces((places) => places.map((p) => (p.id === place.id ? { ...p, photos: [...(p.photos ?? []), ...names] } : p)));
  }

  // Keeps any that arrived while you were dragging
  function savePhotoOrder(order: string[]) {
    setPlaces((places) =>
      places.map((p) => {
        if (p.id !== place.id) return p;
        const latest = p.photos ?? [];
        return { ...p, photos: [...order.filter((n) => latest.includes(n)), ...latest.filter((n) => !order.includes(n))] };
      }),
    );
  }

  async function addPhotos() {
    try {
      const picked = await pickPhotos();
      if (picked.names.length) savePhotos(picked.names);
      setVideos(picked.videos);
    } catch {
      showDialog({ title: "Couldn't add photo", message: 'Try again, or choose a different one.' });
    }
  }

  function nextVideo() {
    deletePickedVideo(videos[0]);
    setVideos(videos.slice(1));
  }

  function confirmRemove(photo: string) {
    showDialog({
      title: 'Remove photo?',
      message: isGooglePhoto(photo)
        ? "This one came from Google. It won't be added again."
        : isFrame(photo)
          ? "The video stays in your phone's gallery."
          : "It stays in your phone's gallery. It just won't be linked to this place.",
      action: 'Remove',
      onConfirm: () => {
        changePlace(place.id, {
          photos: photos.filter((p) => p !== photo),
          google: place.google && { ...place.google, keepPhotos: place.google.keepPhotos || isGooglePhoto(photo) },
        });
        deletePhoto(photo);
      },
    });
  }

  return (
    <View style={styles.details}>
      {added && (
        <View style={styles.yours}>
          <Ridden ridden={place.ridden ?? false} onChange={(ridden) => changePlace(place.id, { ridden })} />
          <Stars value={place.rating ?? 0} onChange={(rating) => changePlace(place.id, { rating })} />
        </View>
      )}

      {(added || photos.length > 0) && (
        <PhotoRow
          photos={photos}
          canChange={added}
          mainPhoto={mainPhoto}
          onChooseMain={(mainPhoto) => changePlace(place.id, { mainPhoto })}
          onPosition={() => setPositioning(true)}
          onOpen={setViewing}
          onRemove={confirmRemove}
          onReorder={savePhotoOrder}
          onDragging={onDragging}>
          {added && (
            <Tappable
              style={[styles.addPhoto, photos.length > 0 && styles.addPhotoTall, { borderColor: colours.line }]}
              onPress={addPhotos}>
              <MaterialCommunityIcons name="image-plus" size={22} color={colours.accent} />
              <Text style={{ color: colours.accent, fontWeight: '600' }}>Add photo or video</Text>
            </Tappable>
          )}
        </PhotoRow>
      )}

      {videos.length > 0 && (
        <FramePicker key={videos[0]} video={videos[0]} onPick={(name) => savePhotos([name])} onClose={nextVideo} />
      )}

      {viewing !== null && <PhotoViewer photos={photos} startAt={viewing} onClose={() => setViewing(null)} />}

      {positioning && mainPhoto && (
        <PhotoPosition
          photo={mainPhoto}
          spot={place.photoSpots?.[mainPhoto]}
          cardShape={cardShape}
          onSave={(spot) => changePlace(place.id, ({ photoSpots }) => ({ photoSpots: { ...photoSpots, [mainPhoto]: spot } }))}
          onClose={() => setPositioning(false)}
        />
      )}

      {!!place.google?.description && (
        <Text style={{ color: colours.text, fontSize: 15, lineHeight: 21 }}>{place.google.description}</Text>
      )}

      {hours.length > 0 && <OpeningHours hours={hours} />}

      {added && (
        <TypePicker
          selected={place.typeIds}
          onChange={(typeIds) => changePlace(place.id, { typeIds: typeIds.length ? typeIds : [OTHER.id] })}
        />
      )}

      <WeatherDays {...weather} />

      <GettingThere place={place} {...travel} />

      {added && (
        <TextInput
          style={[styles.notes, { color: colours.text, backgroundColor: colours.background, borderColor: colours.line }]}
          placeholder="Add notes"
          placeholderTextColor={colours.muted}
          multiline
          defaultValue={place.notes}
          onChangeText={(notes) => changePlace(place.id, { notes })}
        />
      )}
    </View>
  );
}

function Ridden({ ridden, onChange }: { ridden: boolean; onChange: (ridden: boolean) => void }) {
  const { colours } = useApp();
  // Changes straight away, then the rest of the app catches up
  const [on, setOn] = useOptimistic(ridden);

  function toggle() {
    startTransition(() => {
      setOn(!on);
      onChange(!on);
    });
  }

  return (
    <Tappable style={[styles.ridden, { borderColor: on ? colours.accent : colours.line }]} hitSlop={6} onPress={toggle}>
      <MaterialCommunityIcons name={on ? 'check-circle' : 'circle-outline'} size={18} color={on ? colours.accent : colours.muted} />
      <Text style={{ color: on ? colours.text : colours.muted, fontSize: 15 }}>{on ? 'Ridden' : 'Mark as ridden'}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  details: { gap: 18, paddingHorizontal: 16, paddingBottom: 24 },
  yours: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  ridden: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5 },
  addPhoto: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 16, borderWidth: 1 },
  addPhotoTall: { flexGrow: 0, height: 180 },
  notes: { minHeight: 90, padding: 14, borderRadius: 16, borderWidth: 1, fontSize: 16, textAlignVertical: 'top' },
});
