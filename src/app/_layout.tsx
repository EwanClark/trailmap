import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { Tabs, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { MAP_STYLES } from '../lib/mapStyles';
import { StoreProvider, useApp } from '../lib/store';

export default function RootLayout() {
  const [fontsLoaded] = useFonts(MaterialCommunityIcons.font);
  if (!fontsLoaded) return null;

  return (
    <StoreProvider>
      <TabLayout />
    </StoreProvider>
  );
}

function TabLayout() {
  const { colours, settings } = useApp();
  const onMap = usePathname() === '/';
  const dark = onMap ? MAP_STYLES[settings.mapStyle].dark : settings.theme === 'dark';

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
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
      <StatusBar style={dark ? 'light' : 'dark'} />
    </>
  );
}

function TabIcon({ name, focused }: { name: 'map-outline' | 'format-list-bulleted' | 'cog-outline'; focused: boolean }) {
  const { colours } = useApp();
  return <MaterialCommunityIcons name={name} size={24} color={focused ? colours.accent : colours.muted} />;
}
