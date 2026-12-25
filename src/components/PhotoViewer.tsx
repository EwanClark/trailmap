import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { FlatList, Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoUri } from '../lib/photos';
import { Tappable } from './Tappable';

type Props = { photos: string[]; startAt: number; onClose: () => void };

// A place's photos, full screen. Swipe for the next one, tap or go back to close
export function PhotoViewer({ photos, startAt, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.screen}>
        <FlatList
          data={photos}
          keyExtractor={(photo) => photo}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={startAt}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          contentContainerStyle={styles.photos}
          renderItem={({ item }) => (
            <Pressable accessibilityLabel="Close photo" onPress={onClose}>
              <Image source={{ uri: photoUri(item) }} style={{ width, height }} resizeMode="contain" />
            </Pressable>
          )}
        />
        <Tappable style={[styles.close, { top: insets.top + 12 }]} hitSlop={10} accessibilityLabel="Close" onPress={onClose}>
          <MaterialCommunityIcons name="close" size={24} color="#fff" />
        </Tappable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  photos: { alignItems: 'center' },
  close: { position: 'absolute', right: 16, padding: 8, borderRadius: 20, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
});
