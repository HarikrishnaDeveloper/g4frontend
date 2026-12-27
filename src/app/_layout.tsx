import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { OpeningScreen } from '@/components/opening-screen';
import { UI } from '@/constants/ui';
import { api } from '@/lib/api';
import { useToday } from '@/hooks/use-today';
import { isSignedIn, loadSession } from '@/lib/auth';
import { planReminders } from '@/lib/reminders';
import { finishOnboarding, getStore, loadStore, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

// Started as the app's code loads, before anything is drawn.
const firstContent = api.categories();
const hideSplash = () => SplashScreen.hide();

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(true);
  const endOpening = useCallback(() => {
    hideSplash(); // In case the logo image never reported being shown.
    setOpening(false);
  }, []);

  useEffect(() => {
    Promise.all([loadStore(), loadSession()]).then(() => {
      if (isSignedIn() && !getStore().onboarded) finishOnboarding();
      setReady(true);
    });
  }, []);

  useEffect(() => {
    // Ready before the student opens the Previous Year tab.
    if (!opening) api.papers().catch(() => {});
  }, [opening]);

  // Each day practised moves the next reminder on.
  const { reminders, days } = useStore();
  const doneToday = !!days[useToday()]?.done;
  useEffect(() => {
    if (ready && reminders) planReminders();
  }, [ready, reminders, doneToday]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style={opening ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: UI.bg } }}>
        <Stack.Screen name="(tabs)" />
        {/* Leaving these mid-way asks first, so no accidental back swipe. */}
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="stage/[topicId]/[stage]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="test/[id]" options={{ gestureEnabled: false }} />
      </Stack>
      {/* The first screen loads underneath while the logo shows. */}
      {opening && <OpeningScreen waitFor={firstContent} onShown={hideSplash} onDone={endOpening} />}
    </GestureHandlerRootView>
  );
}
