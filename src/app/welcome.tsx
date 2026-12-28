import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot, MASCOT_ASPECT } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';

/** The first screen for anyone who has not used the app before. */
export default function WelcomeScreen() {
  const { width, height } = useWindowDimensions();
  const compact = height < 740 || width < 380;

  // Sized by rendered height (width / MASCOT_ASPECT) so the mascot stays balanced
  // and never crowds small or medium phones.
  const maxMascotHeight = Math.min(height * (compact ? 0.25 : 0.29), 210);
  const mascotSize = Math.min(width * (compact ? 0.36 : 0.4), maxMascotHeight * MASCOT_ASPECT);

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#EAF1F7', '#FFFFFF', '#FFFFFF']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.hero, compact && styles.heroCompact]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View entering={FadeIn.duration(420)} style={styles.heroInner}>
            <View style={styles.mascotWrap}>
              <View style={[styles.haloOuter, { width: mascotSize * 1.18, height: mascotSize * 1.18, borderRadius: mascotSize }]} />
              <View style={[styles.haloInner, { width: mascotSize * 0.9, height: mascotSize * 0.9, borderRadius: mascotSize }]} />
              <BlinkingMascot size={mascotSize} />
            </View>

            <Text
              style={[styles.title, compact && styles.titleCompact]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              accessibilityRole="header"
            >
              Radience Group 4
            </Text>
            <Text style={[styles.sub, compact && styles.subCompact]}>
              Your TNPSC Group 4 Journey Starts Here.
            </Text>
          </Animated.View>
        </ScrollView>

        <Animated.View
          entering={FadeInDown.delay(140).duration(400)}
          style={[styles.actions, compact && styles.actionsCompact]}
        >
          <Button size={compact ? undefined : 'large'} label="Get Started" onPress={() => router.push('/onboarding')} />
          <Button
            size={compact ? undefined : 'large'}
            label="I Already Have an Account"
            variant="secondary"
            onPress={() => router.push('/sign-in')}
          />
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  safe: { flex: 1 },
  scroll: { flex: 1 },
  hero: {
    flexGrow: 1,
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  heroCompact: { paddingHorizontal: 20, paddingVertical: 12 },
  heroInner: { alignItems: 'center', width: '100%' },
  mascotWrap: { alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  haloOuter: { position: 'absolute', backgroundColor: 'rgba(1,48,87,0.06)' },
  haloInner: { position: 'absolute', backgroundColor: 'rgba(1,48,87,0.09)' },
  title: {
    width: '100%',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: UI.text,
    textAlign: 'center',
  },
  titleCompact: { fontSize: 24 },
  sub: {
    fontSize: 15.5,
    lineHeight: 22,
    color: UI.grey,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 300,
  },
  subCompact: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  actions: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingBottom: 18,
    paddingTop: 8,
  },
  actionsCompact: { gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
});
