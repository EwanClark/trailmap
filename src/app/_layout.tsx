import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { TabList, TabSlot, TabSlotProps, Tabs, TabTrigger, TabTriggerSlotProps } from 'expo-router/ui';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
import { Appearance, Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dialog } from '../components/Dialog';
import { appReady, Opening } from '../components/Opening';
import { Tappable } from '../components/Tappable';
import { Welcome } from '../components/Welcome';
import { useFullScreen } from '../lib/keyboard';
import { StoreProvider, useApp } from '../lib/store';

export default function RootLayout() {
  const [fontsLoaded] = useFonts(MaterialCommunityIcons.font);

  return (
    <GestureHandlerRootView>
      {fontsLoaded && (
        <StoreProvider>
          <TabLayout />
        </StoreProvider>
      )}
      <Opening />
    </GestureHandlerRootView>
  );
}

function TabLayout() {
  const { colours, settings, changeSettings, theme } = useApp();
  const insets = useSafeAreaInsets();
  // Makes pop-ups and the keyboard match the app
  useEffect(() => Appearance.setColorScheme(settings.theme === 'device' ? 'auto' : settings.theme), [settings.theme]);

  // The opening animation has had its first go by now, so it's the still logo from the next time
  useEffect(() => {
    if (settings.openingAnimation === null) changeSettings({ openingAnimation: false });
  }, []);

  // The map says when it's ready, but setup has no map
  useEffect(() => {
    if (!settings.welcomed) appReady();
  }, [settings.welcomed]);

  // Swiping the keyboard away on Android leaves the box selected, so this makes it count as finished
  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidHide', () => Keyboard.dismiss());
    return () => listener.remove();
  }, []);

  return (
    <>
      {settings.welcomed ? (
        <Tabs>
          <TabSlot detachInactiveScreens={false} renderFn={renderScreen} />
          <TabList asChild>
            <View
              style={{
                ...styles.tabBar,
                height: 49 + insets.bottom,
                paddingBottom: insets.bottom,
                backgroundColor: colours.surface,
                borderTopColor: colours.line,
              }}>
              <TabTrigger name="index" href="/" asChild>
                <TabButton icon="map-outline" label="Map" />
              </TabTrigger>
              <TabTrigger name="places" href="/places" asChild>
                <TabButton icon="format-list-bulleted" label="Places" />
              </TabTrigger>
              <TabTrigger name="settings" href="/settings" asChild>
                <TabButton icon="cog-outline" label="Settings" />
              </TabTrigger>
            </View>
          </TabList>
        </Tabs>
      ) : (
        <AboveKeyboard>
          <Welcome />
        </AboveKeyboard>
      )}
      <Dialog />
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
    </>
  );
}

// Android puts the keyboard on top of the app, so this shrinks the screen to fit above it.
// On iPhones, each screen handles the keyboard itself
function AboveKeyboard({ enabled = true, children }: { enabled?: boolean; children: ReactNode }) {
  const { screen, keyboardCover, onLayout } = useFullScreen();
  const shrinks = enabled && Platform.OS === 'android' && keyboardCover > 0;
  return (
    <View style={styles.screen} onLayout={onLayout}>
      <View style={shrinks ? { height: screen.height - keyboardCover } : styles.screen}>{children}</View>
    </View>
  );
}

// Expo's usual tabs take the map off the screen when you leave it, and it gets made again when you come back.
// The old ones never leave the phone's memory, so the app ends up crashing. This only makes the other tabs invisible.
// display: 'none' and zIndex can't be used, as they take the map off the screen too
function TabScreen({ focused, children }: { focused: boolean; children: ReactNode }) {
  const { colours } = useApp();
  return (
    <View
      collapsable={false}
      pointerEvents={focused ? 'auto' : 'none'}
      aria-hidden={!focused}
      style={[StyleSheet.absoluteFill, { backgroundColor: colours.background, opacity: focused ? 1 : 0 }]}>
      {children}
    </View>
  );
}

const renderScreen: TabSlotProps['renderFn'] = ({ route, render }, { isFocused, loaded }) =>
  loaded || isFocused ? (
    <TabScreen key={route.key} focused={isFocused}>
      {/* The map stays still behind the keyboard, and moves its card up instead */}
      <AboveKeyboard enabled={route.name !== 'index'}>{render()}</AboveKeyboard>
    </TabScreen>
  ) : null;

type TabButtonProps = TabTriggerSlotProps & { icon: 'map-outline' | 'format-list-bulleted' | 'cog-outline'; label: string };

function TabButton({ icon, label, isFocused, style, ...props }: TabButtonProps) {
  const { colours } = useApp();
  const colour = isFocused ? colours.accent : colours.muted;
  return (
    <Tappable {...props} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: isFocused }}>
      <MaterialCommunityIcons name={icon} size={24} color={colour} />
      <Text style={[styles.tabLabel, { color: colour }]}>{label}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabBar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabLabel: { fontSize: 10, fontWeight: '500' },
});
