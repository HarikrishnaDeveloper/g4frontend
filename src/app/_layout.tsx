import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { OpeningScreen } from '@/components/opening-screen';
import { UI } from '@/constants/ui';
import { loadSession } from '@/lib/auth';
import { loadStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(true);
  const endOpening = useCallback(() => setOpening(false), []);

  useEffect(() => {
    Promise.all([loadStore(), loadSession()]).then(() => {
      setReady(true);
      SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: UI.bg } }}>
        <Stack.Screen name="(tabs)" />
        {/* Leaving these mid-way asks first, so no accidental back swipe. */}
        <Stack.Screen name="stage/[topicId]/[stage]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="test/[id]" options={{ gestureEnabled: false }} />
      </Stack>
      {/* The first screen loads underneath while the logo shows. */}
      {opening && <OpeningScreen onDone={endOpening} />}
    </GestureHandlerRootView>
  );
}
