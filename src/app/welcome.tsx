import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';

const HIGHLIGHTS = [
  { icon: 'sparkles', label: 'Guided by DI' },
  { icon: 'language', label: 'Tamil & English' },
  { icon: 'trophy', label: 'Daily goals' },
] as const;

/** The first screen for anyone who has not used the app before. */
export default function WelcomeScreen() {
  const { width, height } = useWindowDimensions();
  const mascotSize = Math.min(width * 0.5, height * 0.28, 240);

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#F6EEFF', '#FFFFFF', '#FFFFFF']}
        locations={[0, 0.58, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe}>
        <Animated.View entering={FadeIn.duration(420)} style={styles.hero}>
          <View style={styles.badge}>
            <Ionicons name="school" size={14} color={UI.accent} />
            <Text style={styles.badgeText}>TNPSC GROUP 4</Text>
          </View>

          <View style={styles.mascotWrap}>
            <View style={[styles.haloOuter, { width: mascotSize * 1.15, height: mascotSize * 1.15, borderRadius: mascotSize }]} />
            <View style={[styles.haloInner, { width: mascotSize * 0.88, height: mascotSize * 0.88, borderRadius: mascotSize }]} />
            <BlinkingMascot size={mascotSize} />
          </View>

          <Text style={styles.title} accessibilityRole="header">
            Radience Group 4
          </Text>
          <Text style={styles.sub}>
            Master TNPSC Group 4 a few minutes a day with smart practice tests and your companion DI.
          </Text>

          <View style={styles.pills}>
            {HIGHLIGHTS.map((item) => (
              <View key={item.label} style={styles.pill}>
                <Ionicons name={item.icon} size={13} color={UI.accent} />
                <Text style={styles.pillText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(400)} style={styles.actions}>
          <Button size="large" label="Get Started" onPress={() => router.push('/onboarding')} />
          <Button
            size="large"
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
  hero: { flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: UI.accentSoft, marginBottom: 18 },
  badgeText: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.1, color: UI.accent },
  mascotWrap: { alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  haloOuter: { position: 'absolute', backgroundColor: 'rgba(129,3,251,0.06)' },
  haloInner: { position: 'absolute', backgroundColor: 'rgba(129,3,251,0.09)' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.7, color: UI.text, textAlign: 'center', marginTop: 12 },
  sub: { fontSize: 16, lineHeight: 24, color: UI.grey, textAlign: 'center', marginTop: 8, maxWidth: 330 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: UI.bg, borderWidth: 1, borderColor: UI.border },
  pillText: { fontSize: 12.5, fontWeight: '600', color: UI.text },
  actions: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 20, paddingTop: 8 },
});
