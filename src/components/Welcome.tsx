import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode, useEffect, useState } from 'react';
import { Animated, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../lib/store';
import { ACCENTS } from '../lib/theme';
import { Choices, Swatches } from './Choices';
import { HomePlace } from './HomePlace';

const STEPS = [
  {
    icon: 'map-marker-radius',
    title: 'Welcome to Trailmap',
    text: 'Your own map of the MTB spots you find.',
  },
  {
    icon: 'train',
    title: 'Your home station',
    text: "The map opens here, and the home button brings you back to it. Skip this if you don't use the train.",
  },
  {
    icon: 'home',
    title: 'Your home address',
    text: 'This gets its own pin on the map. Skip it if you want to.',
  },
  {
    icon: 'palette',
    title: 'Pick your look',
    text: 'Dark or light, and a main colour. The map changes to match.',
  },
  {
    icon: 'map-search',
    title: 'Add your first spot',
    text: 'Search for a place at the top of the map, or press the pin button to drop one yourself. Then pick what type it is.',
  },
] as const;

const FEATURES = [
  { icon: 'map-marker', title: 'Save your spots', text: 'Every place you find, on one map', soon: false },
  { icon: 'weather-pouring', title: 'Know the conditions', text: "Rain over the past days, so you know if it's dry", soon: true },
  { icon: 'train', title: 'Get there', text: 'Trains from your station, and the ride at the other end', soon: true },
] as const;

// Shown the first time the app is opened
export function Welcome() {
  const { settings, changeSettings, colours } = useApp();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [goingBack, setGoingBack] = useState(false);
  const [progress] = useState(() => new Animated.Value(1 / STEPS.length));

  function goTo(newStep: number) {
    setGoingBack(newStep < step);
    setStep(newStep);
    Animated.timing(progress, { toValue: (newStep + 1) / STEPS.length, duration: 300, useNativeDriver: true }).start();
  }

  // Android's back swipe goes back a step instead of closing the app
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      goTo(step - 1);
      return true;
    });
    return () => listener.remove();
  }, [step]);

  const isLast = step === STEPS.length - 1;
  const skipping = (step === 1 && !settings.homeStation) || (step === 2 && !settings.homeAddress);
  const finish = () => changeSettings({ welcomed: true });

  let nextLabel = 'Next';
  if (step === 0) nextLabel = 'Get started';
  else if (isLast) nextLabel = 'Open the map';
  else if (skipping) nextLabel = 'Skip';

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colours.background, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 },
      ]}>
      <View style={[styles.bar, { backgroundColor: colours.line }]}>
        <Animated.View style={[styles.barFill, { backgroundColor: colours.accent, transform: [{ scaleX: progress }] }]} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled">
        <SlideIn key={step} fromLeft={goingBack}>
          <View style={[styles.icon, { backgroundColor: colours.accent }]}>
            <MaterialCommunityIcons name={STEPS[step].icon} size={36} color="#fff" />
          </View>
          <Text style={[styles.title, { color: colours.text }]}>{STEPS[step].title}</Text>
          <Text style={[styles.text, { color: colours.muted }]}>{STEPS[step].text}</Text>

          {step === 0 && FEATURES.map((feature) => <Feature key={feature.title} {...feature} />)}
          {step === 1 && <HomePlace kind="station" />}
          {step === 2 && <HomePlace kind="address" />}
          {step === 3 && (
            <>
              <Choices
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
                value={settings.theme}
                onChange={(theme) => changeSettings({ theme })}
              />
              <Swatches options={ACCENTS} value={settings.accent} onChange={(accent) => changeSettings({ accent })} />
            </>
          )}
        </SlideIn>
      </ScrollView>

      <View style={styles.buttons}>
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={step === 0 ? finish : () => goTo(step - 1)}>
          <Text style={[styles.buttonText, { color: colours.muted }]}>{step === 0 ? 'Skip setup' : 'Back'}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.next,
            { backgroundColor: skipping ? colours.surface : colours.accent },
            pressed && styles.pressed,
          ]}
          onPress={isLast ? finish : () => goTo(step + 1)}>
          <Text style={[styles.buttonText, { color: skipping ? colours.text : '#fff' }]}>{nextLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Feature({ icon, title, text, soon }: (typeof FEATURES)[number]) {
  const { colours } = useApp();
  return (
    <View style={[styles.feature, { backgroundColor: colours.surface, borderColor: colours.line }]}>
      <MaterialCommunityIcons name={icon} size={28} color={colours.accent} />
      <View style={styles.featureText}>
        <View style={styles.featureTop}>
          <Text style={[styles.featureTitle, { color: colours.text }]}>{title}</Text>
          {soon && <Text style={{ color: colours.accent, fontSize: 13, fontWeight: '600' }}>Coming soon</Text>}
        </View>
        <Text style={{ color: colours.muted, fontSize: 15, lineHeight: 21 }}>{text}</Text>
      </View>
    </View>
  );
}

function SlideIn({ fromLeft, children }: { fromLeft: boolean; children: ReactNode }) {
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  }, []);

  const translateX = shown.interpolate({ inputRange: [0, 1], outputRange: [fromLeft ? -40 : 40, 0] });
  return <Animated.View style={[styles.content, { opacity: shown, transform: [{ translateX }] }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, gap: 24 },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { flex: 1, transformOrigin: 'left' },
  icon: { width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 16, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  text: { fontSize: 18, lineHeight: 26 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  featureText: { flex: 1, gap: 2 },
  featureTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  featureTitle: { flexShrink: 1, fontSize: 17, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  next: { flex: 2 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
