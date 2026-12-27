import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Appearance, Keyboard } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Dialog } from '../components/Dialog';
import { appReady, Opening } from '../components/Opening';
import { Tappable } from '../components/Tappable';
import { Welcome } from '../components/Welcome';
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
        <Tabs
          screenOptions={{
            headerShown: false,
            // Presses like the app's other buttons. The tab bar asks for Android's big ripple, so that's turned off
            tabBarButton: ({ ref, ...props }) => <Tappable {...props} android_ripple={undefined} />,
            tabBarActiveTintColor: colours.accent,
            tabBarInactiveTintColor: colours.muted,
            tabBarStyle: { backgroundColor: colours.surface, borderTopColor: colours.line },
            sceneStyle: { backgroundColor: colours.background },
          }}>
          <Tabs.Screen
            name="index"
            options={{
              title: 'Map',
              tabBarIcon: ({ focused }) => <TabIcon name="map-outline" focused={focused} />,
            }}
          />
          <Tabs.Screen
            name="places"
            options={{
              title: 'Places',
              tabBarIcon: ({ focused }) => <TabIcon name="format-list-bulleted" focused={focused} />,
            }}
          />
          <Tabs.Screen
            name="settings"
            options={{
              title: 'Settings',
              tabBarIcon: ({ focused }) => <TabIcon name="cog-outline" focused={focused} />,
            }}
          />
        </Tabs>
      ) : (
        <Welcome />
      )}
      <Dialog />
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
    </>
  );
}

function TabIcon({ name, focused }: { name: 'map-outline' | 'format-list-bulleted' | 'cog-outline'; focused: boolean }) {
  const { colours } = useApp();
  return <MaterialCommunityIcons name={name} size={24} color={focused ? colours.accent : colours.muted} />;
}
