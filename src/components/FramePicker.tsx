import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { saveFrame, videoSource } from '../lib/photos';
import { useApp } from '../lib/store';
import { showDialog } from './Dialog';
import { DragArea } from './DragArea';
import { Tappable } from './Tappable';

// A 4K video can fill the phone's memory and close the app, so only a little is loaded at a time
const BUFFER = { preferredForwardBufferDuration: 1, minBufferForPlayback: 0, maxBufferBytes: 32 * 1024 * 1024 };
// Videos have a full picture every second or so, which is much quicker to show than the frames in between
const ROUGH = { toleranceBefore: 1, toleranceAfter: 1 };
const EXACT = { toleranceBefore: 0, toleranceAfter: 0 };
// Android says when a jump has finished, so this is only in case it doesn't. Others are just given a moment
const LONGEST_JUMP = Platform.OS === 'android' ? 1000 : 100;

type Props = { video: string; onPick: (name: string) => void; onClose: () => void };

// Slide through a video, full screen, and keep the frame you stop on as a photo
export function FramePicker({ video, onPick, onClose }: Props) {
  const { colours } = useApp();
  const insets = useSafeAreaInsets();
  // In seconds
  const [time, setTime] = useState(0);
  const [saving, setSaving] = useState(false);
  const [source] = useState(() => videoSource(video));
  const player = useVideoPlayer(source, (player) => {
    player.muted = true;
    player.bufferOptions = BUFFER;
  });

  // Your finger moves faster than a video can, and a new jump cancels the last one before it shows.
  // So each jump finishes before the next, which goes to wherever you've got to by then
  const wanted = useRef({ time: 0, rough: false });
  const shown = useRef({ time: 0, rough: false });
  const jumping = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(jumping.current), []);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && jumping.current) jump();
  });

  function jump() {
    clearTimeout(jumping.current);
    jumping.current = undefined;
    const moved = Math.abs(wanted.current.time - shown.current.time);
    if (moved === 0 && !shown.current.rough) return;
    // Rough while you're moving fast, then the exact frame once you slow down
    const rough = wanted.current.rough && moved > 0.3;
    shown.current = { time: wanted.current.time, rough };
    player.seekTolerance = rough ? ROUGH : EXACT;
    player.currentTime = wanted.current.time;
    jumping.current = setTimeout(jump, LONGEST_JUMP);
  }

  function goTo(newTime: number, rough = false) {
    if (saving || !player.duration) return;
    // Lands right on a frame. There isn't one at the very end
    const rate = player.videoTrack?.frameRate || 30;
    const lastFrame = Math.floor((player.duration - 0.1) * rate);
    const frame = Math.max(0, Math.min(Math.round(newTime * rate), lastFrame));
    setTime(frame / rate);
    wanted.current = { time: frame / rate, rough };
    if (!jumping.current) jump();
  }

  const step = (frames: number) => goTo(time + frames / (player.videoTrack?.frameRate || 30));

  function close() {
    if (!saving) onClose();
  }

  async function save() {
    setSaving(true);
    try {
      const [frame] = await player.generateThumbnailsAsync(time, { maxWidth: 1600, maxHeight: 1600 });
      onPick(await saveFrame(frame));
      onClose();
    } catch (error) {
      console.warn('Saving a frame failed:', error);
      onClose();
      showDialog({ title: "Couldn't save photo", message: 'Try again, or choose a different video.' });
    }
  }

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <Tappable style={styles.close} hitSlop={10} accessibilityLabel="Close" onPress={close}>
          <MaterialCommunityIcons name="close" size={24} color="#fff" />
        </Tappable>
        <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />
        <View style={styles.controls}>
          <Text style={styles.hint}>Slide to choose a picture</Text>
          <DragArea
            style={styles.timeline}
            x={player.duration ? time / player.duration : 0}
            y={0.5}
            thumb={colours.accent}
            onDrag={(x) => goTo(x * player.duration, true)}
            onDone={() => {}}
          />
          <View style={styles.steps}>
            <StepButton icon="chevron-double-left" size={36} label="Back 10 frames" onPress={() => step(-10)} />
            <StepButton icon="chevron-left" size={28} label="Back 1 frame" onPress={() => step(-1)} />
            <StepButton icon="chevron-right" size={28} label="Forward 1 frame" onPress={() => step(1)} />
            <StepButton icon="chevron-double-right" size={36} label="Forward 10 frames" onPress={() => step(10)} />
          </View>
          <Tappable style={[styles.save, { backgroundColor: colours.accent }]} disabled={saving} onPress={save}>
            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save photo'}</Text>
          </Tappable>
        </View>
      </View>
    </Modal>
  );
}

type StepButtonProps = {
  icon: 'chevron-double-left' | 'chevron-left' | 'chevron-right' | 'chevron-double-right';
  size: number;
  label: string;
  onPress: () => void;
};

function StepButton({ icon, size, label, onPress }: StepButtonProps) {
  return (
    <Tappable style={[styles.step, { width: size + 20, height: size + 20 }]} hitSlop={6} accessibilityLabel={label} onPress={onPress}>
      <MaterialCommunityIcons name={icon} size={size} color="#fff" />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 16, backgroundColor: '#000' },
  close: { alignSelf: 'flex-end', marginRight: 16, padding: 8 },
  video: { flex: 1 },
  controls: { gap: 20, paddingHorizontal: 28 },
  hint: { color: '#fff', fontSize: 15, textAlign: 'center' },
  timeline: { height: 26, borderRadius: 13, backgroundColor: '#3a3d42' },
  steps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  step: { alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: '#3a3d42' },
  save: { alignItems: 'center', paddingVertical: 14, borderRadius: 16 },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
