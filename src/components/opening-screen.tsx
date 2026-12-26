import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { UI } from '@/constants/ui';

const SHOW_MS = 1800;
const LOGO = require('../../assets/images/logo.png');
const LOGO_RATIO = 1023 / 724;

/** The logo, shown over the app for a moment each time it is opened. */
export function OpeningScreen({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const enter = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    enter.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [enter, onDone]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: 0.88 + 0.12 * enter.value }],
  }));

  return (
    <Animated.View exiting={FadeOut.duration(300)} style={styles.screen}>
      <Animated.View style={logoStyle}>
        <Image
          source={LOGO}
          style={{ width: Math.min(width * 0.68, 320), aspectRatio: LOGO_RATIO }}
          contentFit="contain"
          accessibilityLabel="Group 4"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: UI.bg },
});
