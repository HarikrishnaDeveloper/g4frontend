import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { SPLASH } from '@/constants/ui';

/** Long enough for the logo to settle, short enough not to be a wait. */
const MIN_MS = 1500;
/** On a slow connection the app opens anyway and shows its own loading state. */
const MAX_MS = 3500;

// The same image, size and background as the native splash screen in app.json,
// so the change from one to the other cannot be seen.
const LOGO = require('../../assets/images/splash-icon.png');
const LOGO_SIZE = 132;
const LIFT = 56;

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
  const settle = useSharedValue(reduceMotion ? 1 : 0);
  const pulse = useSharedValue(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    let active = true;
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const loaded = Promise.all([waitFor.catch(() => {}), pause(MIN_MS)]);
    Promise.race([loaded, pause(MAX_MS)]).then(() => active && onDone());
    if (!reduceMotion) {
      settle.set(withDelay(120, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) })));
      pulse.set(withDelay(300, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1)));
    }
    // Quick at first and slower later, so it never looks stuck.
    progress.set(withTiming(1, { duration: MAX_MS, easing: Easing.out(Easing.poly(4)) }));
    return () => {
      active = false;
    };
  }, [waitFor, onDone, progress, pulse, reduceMotion, settle]);

  const gradientStyle = useAnimatedStyle(() => ({ opacity: settle.value }));
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -LIFT * settle.value }] }));
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(settle.value, [0.35, 1], [0, 1], 'clamp'),
    transform: [{ translateY: 18 * (1 - settle.value) }],
  }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <Animated.View exiting={FadeOut.duration(260)} style={styles.screen}>
      <Animated.View style={[StyleSheet.absoluteFill, gradientStyle]}>
        <LinearGradient colors={SPLASH.gradient} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.orbTop} />
        <View pointerEvents="none" style={styles.orbBottom} />
      </Animated.View>

      <Animated.View style={[styles.logoBox, liftStyle]}>
        <Ring pulse={pulse} delay={0} />
        <Ring pulse={pulse} delay={0.5} />
        <View pointerEvents="none" style={styles.logoHalo} />
        <Image source={LOGO} style={styles.logo} contentFit="contain" onDisplay={onShown} onError={onShown} accessibilityLabel="Group 4" />
      </Animated.View>

      <Animated.View style={[styles.words, wordsStyle]}>
        <Text style={styles.eyebrow}>WELCOME TO</Text>
        <Text style={styles.name}>Radience Group 4</Text>
        <Text style={styles.tagline}>Practise today. Serve tomorrow.</Text>
      </Animated.View>

      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>
    </Animated.View>
  );
}

/** A soft ring that grows out from behind the logo and fades. */
function Ring({ pulse, delay }: { pulse: SharedValue<number>; delay: number }) {
  const style = useAnimatedStyle(() => {
    const t = (pulse.value + delay) % 1;
    return { opacity: pulse.value === 0 ? 0 : (1 - t) * 0.32, transform: [{ scale: 1 + t * 1.15 }] };
  });
  return <Animated.View style={[styles.ring, style]} />;
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: SPLASH.background },
  orbTop: { position: 'absolute', top: -110, right: -90, width: 280, height: 280, borderRadius: 140, backgroundColor: 'rgba(255,255,255,0.1)' },
  orbBottom: { position: 'absolute', bottom: -120, left: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(178,107,255,0.16)' },
  logoBox: { width: LOGO_SIZE, height: LOGO_SIZE, alignItems: 'center', justifyContent: 'center' },
  logoHalo: { position: 'absolute', width: LOGO_SIZE + 28, height: LOGO_SIZE + 28, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.12)' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  ring: { ...StyleSheet.absoluteFill, borderRadius: 32, borderWidth: 2, borderColor: '#FFFFFF' },
  // Out of the layout, so the logo starts exactly in the centre.
  words: { position: 'absolute', top: '50%', left: 24, right: 24, marginTop: LOGO_SIZE / 2 - LIFT + 28, alignItems: 'center' },
  eyebrow: { fontSize: 11.5, fontWeight: '700', letterSpacing: 2.2, color: 'rgba(233,216,255,0.85)', marginBottom: 4, textAlign: 'center' },
  name: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, color: '#FFFFFF', textAlign: 'center' },
  tagline: { fontSize: 15.5, color: '#E9D8FF', marginTop: 6, textAlign: 'center' },
  track: { position: 'absolute', bottom: 72, width: 108, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.22)' },
  bar: { width: '100%', height: '100%', borderRadius: 2, backgroundColor: '#FFFFFF', transformOrigin: 'left' },
});
