import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { formatRupees, usePricing } from '@/lib/access';
import { signOut, useStudent } from '@/lib/auth';
import type { Student } from '@/types/auth';

const LOGO = require('../../assets/images/logo.png');

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function AccountScreen() {
  const student = useStudent();
  const pricing = usePricing();
  return (
    <SafeAreaView style={styles.screen}>
      <Pressable onPress={goBack} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={UI.text} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        {student ? <SignedIn student={student} /> : <SignedOut />}
        <View style={styles.links}>
          <Pressable onPress={() => router.push('/pricing')} style={styles.linkRow} accessibilityRole="button">
            <View style={styles.linkIcon}>
              <Ionicons name="sparkles" size={18} color={UI.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>Pricing & Plans</Text>
              <Text style={styles.linkSub}>
                {pricing
                  ? `Monthly ${formatRupees(pricing.monthlyAmountPaise)} · Annual ${formatRupees(pricing.annualAmountPaise)} · ${pricing.freeStageLimit} free session`
                  : 'View current plans & benefits'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={UI.grey} />
          </Pressable>
          <Pressable onPress={() => router.push('/referrals')} style={styles.linkRow} accessibilityRole="button">
            <View style={styles.linkIcon}>
              <Ionicons name="gift" size={18} color={UI.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>Refer & Earn</Text>
              <Text style={styles.linkSub}>
                {pricing
                  ? `Both you & your friend get ${formatRupees(pricing.referralBonusPaise)} + ${pricing.referralBonusDays} bonus days`
                  : 'Invite friends & earn rewards'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={UI.grey} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SignedOut() {
  return (
    <>
      <Image source={LOGO} style={styles.logo} contentFit="contain" accessibilityLabel="Group 4" />
      <Text style={styles.title}>Your student account</Text>
      <Text style={styles.sub}>Sign in or create an account. You can also keep practising without one.</Text>
      <View style={styles.actions}>
        <Button size="large" label="Sign in" onPress={() => router.push('/sign-in')} />
        <Button size="large" label="Create an account" variant="secondary" onPress={() => router.push('/register')} />
        <Button size="large" label="Not now" variant="secondary" onPress={goBack} />
      </View>
    </>
  );
}

function SignedIn({ student }: { student: Student }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Avatar student={student} size={88} />
      <Text style={styles.title}>{student.name || 'Your student account'}</Text>
      <Text style={styles.sub}>{student.email}</Text>
      <Text style={styles.note}>Your stars, streak and test results are saved on this phone only.</Text>
      <View style={styles.actions}>
        <Button label="Sign out" size="large" variant="secondary" onPress={() => setAsking(true)} />
      </View>
      <Confirm
        visible={asking}
        title="Sign out?"
        cancelLabel="Cancel"
        confirmLabel="Sign out"
        onCancel={() => setAsking(false)}
        onConfirm={signOut}>
        Your stars, streak and test results stay on this phone.
      </Confirm>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  back: { alignSelf: 'flex-start', marginLeft: 16, marginTop: 12 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 28, paddingBottom: 64 },
  logo: { width: 200, aspectRatio: 1023 / 724 },
  title: { fontSize: 24, fontWeight: '700', color: UI.text, letterSpacing: -0.4, textAlign: 'center', marginTop: 20 },
  sub: { fontSize: 15, lineHeight: 22, color: UI.grey, textAlign: 'center', marginTop: 8, maxWidth: 320 },
  note: { fontSize: 13, lineHeight: 19, color: UI.grey, textAlign: 'center', marginTop: 4 },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 28 },
  links: { width: '100%', maxWidth: 360, gap: 10, marginTop: 28 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg },
  linkIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: UI.accentSoft, alignItems: 'center', justifyContent: 'center' },
  linkTitle: { fontSize: 15, fontWeight: '700', color: UI.text },
  linkSub: { fontSize: 12.5, color: UI.grey, marginTop: 2 },
});
