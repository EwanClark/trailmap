import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';

import { Place, useApp } from '../lib/store';
import { Tappable } from './Tappable';
import { TypePicker } from './TypePicker';

// For a place you're only looking at. The first tap asks for a tag, then it's added
export function AddPlace({ place }: { place: Place }) {
  const { types, changePlace, addPlace, colours } = useApp();
  const [choosing, setChoosing] = useState(false);
  const needsTags = choosing && !types.some((type) => place.typeIds.includes(type.id));

  function press() {
    if (choosing) return addPlace(place);
    LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    setChoosing(true);
  }

  return (
    <View style={styles.add}>
      {choosing && <TypePicker selected={place.typeIds} onChange={(typeIds) => changePlace(place.id, { typeIds })} />}
      <Tappable
        style={[styles.button, { backgroundColor: colours.accent, opacity: needsTags ? 0.4 : 1 }]}
        disabled={needsTags}
        onPress={press}>
        {!needsTags && <MaterialCommunityIcons name="plus" size={20} color="#fff" />}
        <Text style={styles.text}>{needsTags ? 'Choose tags' : 'Add place'}</Text>
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  add: { gap: 12, marginTop: 8 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 14 },
  text: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
