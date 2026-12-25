import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { deletePhoto, photoUri, pickPhotos } from '../lib/photos';
import { OTHER, Place, useApp } from '../lib/store';
import { TypePicker } from './TypePicker';

// Everything about a place, shown when its card is open
export function PlaceDetails({ place }: { place: Place }) {
  const { changePlace, colours } = useApp();
  const photos = place.photos ?? [];

  async function addPhotos() {
    try {
      const added = await pickPhotos();
      if (added.length) changePlace(place.id, { photos: [...photos, ...added] });
    } catch {
      Alert.alert("Couldn't add photo", 'Try again, or choose a different one.');
    }
  }

  function confirmRemove(photo: string) {
    Alert.alert('Remove photo?', "It will stay in your phone's gallery.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          changePlace(place.id, { photos: photos.filter((p) => p !== photo) });
          deletePhoto(photo);
        },
      },
    ]);
  }

  return (
    <View style={styles.details}>
      {place.address !== '' && <Text style={{ color: colours.muted, fontSize: 15 }}>{place.address}</Text>}

      <Pressable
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
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
        {photos.map((photo) => (
          <View key={photo}>
            <Image source={{ uri: photoUri(photo) }} style={styles.photo} />
            <Pressable style={styles.remove} hitSlop={8} accessibilityLabel="Remove photo" onPress={() => confirmRemove(photo)}>
              <MaterialCommunityIcons name="close" size={16} color="#fff" />
            </Pressable>
          </View>
        ))}
        <Pressable
          style={[styles.addPhoto, photos.length > 0 && styles.addPhotoTall, { borderColor: colours.line }]}
          onPress={addPhotos}>
          <MaterialCommunityIcons name="image-plus" size={22} color={colours.accent} />
          <Text style={{ color: colours.accent, fontWeight: '600' }}>Add photos</Text>
        </Pressable>
      </ScrollView>

      <TextInput
        style={[styles.notes, { color: colours.text, backgroundColor: colours.background, borderColor: colours.line }]}
        placeholder="Add notes"
        placeholderTextColor={colours.muted}
        multiline
        defaultValue={place.notes}
        onChangeText={(notes) => changePlace(place.id, { notes })}
      />

      <TypePicker
        selected={place.typeIds}
        onChange={(typeIds) => changePlace(place.id, { typeIds: typeIds.length ? typeIds : [OTHER.id] })}
      />

      {/* Where the weather and travel times will go */}
      <View style={styles.tiles}>
        <Tile icon="weather-partly-rainy" title="Weather" />
        <Tile icon="train" title="Getting there" />
      </View>
    </View>
  );
}

function Tile({ icon, title }: { icon: 'weather-partly-rainy' | 'train'; title: string }) {
  const { colours } = useApp();
  return (
    <View style={[styles.tile, { borderColor: colours.line }]}>
      <MaterialCommunityIcons name={icon} size={24} color={colours.muted} />
      <Text style={{ color: colours.muted, fontWeight: '600' }}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  details: { gap: 18, paddingHorizontal: 18, paddingBottom: 24 },
  ridden: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
  photos: { flexGrow: 1, gap: 10 },
  photo: { width: 240, height: 180, borderRadius: 16 },
  remove: { position: 'absolute', top: 8, right: 8, padding: 5, borderRadius: 13, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  addPhoto: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 16, borderWidth: 1 },
  addPhotoTall: { flexGrow: 0, height: 180 },
  notes: { minHeight: 90, padding: 14, borderRadius: 16, borderWidth: 1, fontSize: 16, textAlignVertical: 'top' },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, height: 110, padding: 14, gap: 8, borderRadius: 16, borderWidth: 1 },
});
