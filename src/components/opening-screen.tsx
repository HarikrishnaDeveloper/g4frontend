import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { UI } from '@/constants/ui';

/** Long enough to see the logo, short enough not to be a wait. */
const MIN_MS = 900;
/** On a slow connection the app opens anyway and shows its own loading state. */
const MAX_MS = 3500;

// The same image and size as the native splash screen in app.json, so the
// change from one to the other cannot be seen.
const LOGO = require('../../assets/images/splash-icon.png');
const LOGO_SIZE = 200;

type Props = {
  /** Settles when the first screen has what it needs. */
  waitFor: Promise<unknown>;
  /** The logo is on screen, so the native splash can go. */
  onShown: () => void;
  onDone: () => void;
};

/** Continues the native splash while the first screen loads underneath. */
export function OpeningScreen({ waitFor, onShown, onDone }: Props) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    let active = true;
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const loaded = Promise.all([waitFor.catch(() => {}), pause(MIN_MS)]);
    Promise.race([loaded, pause(MAX_MS)]).then(() => active && onDone());
    // Quick at first and slower later, so it never looks stuck.
    progress.set(withTiming(1, { duration: MAX_MS, easing: Easing.out(Easing.poly(4)) }));
    return () => {
      active = false;
    };
  }, [waitFor, onDone, progress]);

  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: reduceMotion ? 1 : 1 + 0.12 * progress.value }] }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <Animated.View exiting={FadeOut.duration(220)} style={styles.screen}>
      <Animated.View style={logoStyle}>
        <Image source={LOGO} style={styles.logo} contentFit="contain" onDisplay={onShown} onError={onShown} accessibilityLabel="Group 4" />
      </Animated.View>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: UI.bg },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  // Out of the layout, so the logo stays exactly in the centre.
  track: {
    position: 'absolute',
    top: '50%',
    marginTop: LOGO_SIZE / 2 + 24,
    width: 120,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: UI.border,
  },
  bar: { width: '100%', height: '100%', backgroundColor: '#E05000', transformOrigin: 'left' },
});
