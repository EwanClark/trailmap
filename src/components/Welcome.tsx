import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode, useEffect, useState } from 'react';
import { Animated, BackHandler, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../lib/store';
import { ACCENTS, THEMES } from '../lib/theme';
import { Choices, Swatches } from './Choices';
import { HomePlace } from './HomePlace';
import { Tappable } from './Tappable';

const APP_ICON = require('../../assets/icon.png');

const STEPS = [
  {
    // Shows the app's own icon
    icon: null,
    title: 'Welcome to Trailmap',
    text: 'Your own map of the MTB places you find.',
  },
  {
    icon: 'train',
    title: 'Your home station',
    text: "Shows you the way to places by train, and the map opens here. Skip this if you don't use the train.",
  },
  {
    icon: 'home',
    title: 'Your home address',
    text: 'Drive and ride times start from here. You can also add it later in Settings.',
  },
  {
    icon: 'palette',
    title: 'Appearance',
    text: 'It matches your phone unless you change it. The map changes too.',
  },
  {
    icon: 'map-search',
    title: 'Add your first place',
    text: 'Search at the top of the map, or hold down on the map to drop a pin. Then choose a tag.',
  },
] as const;

const FEATURES = [
  { icon: 'map-marker', title: 'Save your places', text: 'Every place you find, on one map' },
  { icon: 'weather-pouring', title: 'Know the conditions', text: "Rain and wind, so you know if it's worth going" },
  { icon: 'train', title: 'Get there', text: 'The closest station and the ride from it, or the drive from home' },
] as const;

// Shown the first time the app is opened
export function Welcome() {
  const { settings, changeSettings, colours } = useApp();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const { icon } = STEPS[step];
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
          {icon ? (
            <View style={[styles.icon, { backgroundColor: colours.accent }]}>
              <MaterialCommunityIcons name={icon} size={36} color="#fff" />
            </View>
          ) : (
            <Image source={APP_ICON} style={[styles.icon, { borderWidth: 1, borderColor: colours.line }]} />
          )}
          <Text style={[styles.title, { color: colours.text }]}>{STEPS[step].title}</Text>
          <Text style={[styles.text, { color: colours.muted }]}>{STEPS[step].text}</Text>

          {step === 0 && FEATURES.map((feature) => <Feature key={feature.title} {...feature} />)}
          {step === 1 && <HomePlace kind="station" />}
          {step === 2 && <HomePlace kind="address" />}
          {step === 3 && (
            <>
              <Choices
                options={THEMES}
                value={settings.theme}
                onChange={(theme) => changeSettings({ theme })}
              />
              <Swatches options={ACCENTS} value={settings.accent} onChange={(accent) => changeSettings({ accent })} />
            </>
          )}
        </SlideIn>
      </ScrollView>

      <View style={styles.buttons}>
        <Tappable
          style={styles.button}
          onPress={step === 0 ? finish : () => goTo(step - 1)}>
          <Text style={[styles.buttonText, { color: colours.muted }]}>{step === 0 ? 'Skip setup' : 'Back'}</Text>
        </Tappable>
        <Tappable
          style={[
            styles.button,
            styles.next,
            { backgroundColor: skipping ? colours.surface : colours.accent },
          ]}
          onPress={isLast ? finish : () => goTo(step + 1)}>
          <Text style={[styles.buttonText, { color: skipping ? colours.text : '#fff' }]}>{nextLabel}</Text>
        </Tappable>
      </View>
    </View>
  );
}

function Feature({ icon, title, text }: (typeof FEATURES)[number]) {
  const { colours } = useApp();
  return (
    <View style={[styles.feature, { backgroundColor: colours.surface, borderColor: colours.line }]}>
      <MaterialCommunityIcons name={icon} size={28} color={colours.accent} />
      <View style={styles.featureText}>
        <Text style={[styles.featureTitle, { color: colours.text }]}>{title}</Text>
        <Text style={{ color: colours.muted, lineHeight: 20 }}>{text}</Text>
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
  screen: { flex: 1, paddingHorizontal: 16, gap: 24 },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { flex: 1, transformOrigin: 'left' },
  icon: { width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 16, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  text: { fontSize: 18, lineHeight: 26 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  featureText: { flex: 1, gap: 2 },
  featureTitle: { fontSize: 16, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  next: { flex: 2 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
