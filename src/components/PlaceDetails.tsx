import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { usefulHours } from '../lib/hours';
import { deletePhoto, isGooglePhoto, photoUri, pickPhotos } from '../lib/photos';
import { OTHER, Place, useApp } from '../lib/store';
import type { useWeather } from '../lib/weather';
import { showDialog } from './Dialog';
import { GettingThere, useTravel } from './GettingThere';
import { OpeningHours } from './OpeningHours';
import { PhotoViewer } from './PhotoViewer';
import { PlaceLinks } from './PlaceLinks';
import { Stars } from './Stars';
import { SuggestedBikes } from './SuggestedBikes';
import { Tappable } from './Tappable';
import { TypePicker } from './TypePicker';
import { WeatherDays } from './WeatherInfo';

type Props = { place: Place; weather: ReturnType<typeof useWeather>; travel: ReturnType<typeof useTravel> };

// Everything about a place, shown when its card is open
export function PlaceDetails({ place, weather, travel }: Props) {
  const { changePlace, colours } = useApp();
  const photos = place.photos ?? [];
  const hours = usefulHours(place.google?.hours);
  const [viewing, setViewing] = useState<number | null>(null);

  async function addPhotos() {
    try {
      const added = await pickPhotos();
      if (added.length) changePlace(place.id, { photos: [...photos, ...added] });
    } catch {
      showDialog({ title: "Couldn't add photo", message: 'Try again, or choose a different one.' });
    }
  }

  function confirmRemove(photo: string) {
    showDialog({
      title: 'Remove photo?',
      message: isGooglePhoto(photo)
        ? "This one came from Google. It won't be added again."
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
      <Tappable
        style={[styles.ridden, { borderColor: place.ridden ? colours.accent : colours.line }]}
        onPress={() => changePlace(place.id, { ridden: !place.ridden })}>
        <MaterialCommunityIcons
          name={place.ridden ? 'check-circle' : 'circle-outline'}
          size={22}
          color={place.ridden ? colours.accent : colours.muted}
        />
        <Text style={{ color: place.ridden ? colours.text : colours.muted, fontSize: 16, fontWeight: '600' }}>
          {place.ridden ? 'Ridden' : 'Mark as ridden'}
        </Text>
      </Tappable>

      <View style={styles.rating}>
        <Text style={{ color: colours.text, fontSize: 16, fontWeight: '600' }}>Your rating</Text>
        <Stars value={place.rating ?? 0} onChange={(rating) => changePlace(place.id, { rating })} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
        {photos.map((photo, index) => (
          <View key={photo}>
            <Tappable accessibilityLabel="Open photo" onPress={() => setViewing(index)}>
              <Image source={{ uri: photoUri(photo) }} style={styles.photo} />
            </Tappable>
            <Tappable style={styles.remove} hitSlop={8} accessibilityLabel="Remove photo" onPress={() => confirmRemove(photo)}>
              <MaterialCommunityIcons name="close" size={16} color="#fff" />
            </Tappable>
          </View>
        ))}
        <Tappable
          style={[styles.addPhoto, photos.length > 0 && styles.addPhotoTall, { borderColor: colours.line }]}
          onPress={addPhotos}>
          <MaterialCommunityIcons name="image-plus" size={22} color={colours.accent} />
          <Text style={{ color: colours.accent, fontWeight: '600' }}>Add photos</Text>
        </Tappable>
      </ScrollView>

      {viewing !== null && <PhotoViewer photos={photos} startAt={viewing} onClose={() => setViewing(null)} />}

      {!!place.google?.description && (
        <Text style={{ color: colours.text, fontSize: 15, lineHeight: 21 }}>{place.google.description}</Text>
      )}

      {hours.length > 0 && <OpeningHours hours={hours} />}

      <PlaceLinks place={place} />

      <TypePicker
        selected={place.typeIds}
        onChange={(typeIds) => changePlace(place.id, { typeIds: typeIds.length ? typeIds : [OTHER.id] })}
      />

      <SuggestedBikes place={place} />

      <WeatherDays {...weather} />

      <GettingThere place={place} {...travel} />

      <TextInput
        style={[styles.notes, { color: colours.text, backgroundColor: colours.background, borderColor: colours.line }]}
        placeholder="Add notes"
        placeholderTextColor={colours.muted}
        multiline
        defaultValue={place.notes}
        onChangeText={(notes) => changePlace(place.id, { notes })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  details: { gap: 18, paddingHorizontal: 18, paddingBottom: 24 },
  ridden: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
  rating: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  photos: { flexGrow: 1, gap: 10 },
  photo: { width: 240, height: 180, borderRadius: 16 },
  remove: { position: 'absolute', top: 8, right: 8, padding: 5, borderRadius: 13, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  addPhoto: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 16, borderWidth: 1 },
  addPhotoTall: { flexGrow: 0, height: 180 },
  notes: { minHeight: 90, padding: 14, borderRadius: 16, borderWidth: 1, fontSize: 16, textAlignVertical: 'top' },
});
