import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { GoogleButton } from '@/components/google-button';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { signInWithGoogle, signOut, useStudent } from '@/lib/auth';
import { googleSignInAvailable } from '@/lib/google-sign-in';
import { SignInError } from '@/lib/sign-in-error';
import type { Student } from '@/types/auth';

const LOGO = require('../../assets/images/logo.png');

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function AccountScreen() {
  const student = useStudent();
  return (
    <SafeAreaView style={styles.screen}>
      <Pressable onPress={goBack} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={UI.text} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        {student ? <SignedIn student={student} /> : <SignedOut />}
      </ScrollView>
    </SafeAreaView>
  );
}

function SignedOut() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle(); // Null means the student closed the chooser: nothing to say.
    } catch (e) {
      setError(e instanceof SignInError ? e.message : 'Could not sign in. Please try again.');
    }
    setLoading(false);
  };

  return (
    <>
      <Image source={LOGO} style={styles.logo} contentFit="contain" accessibilityLabel="Group 4" />
      <Text style={styles.title}>Your student account</Text>
      <Text style={styles.sub}>Sign in or create an account with Google. You can also keep practising without one.</Text>
      {error && (
        <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={20} color={UI.red} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      <View style={styles.actions}>
        <GoogleButton onPress={signIn} loading={loading} disabled={!googleSignInAvailable} />
        {!googleSignInAvailable && <Text style={styles.note}>Google sign-in works only in the installed app.</Text>}
        <Button label="Not now" variant="secondary" onPress={goBack} disabled={loading} style={styles.pill} />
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
      <Text style={styles.note}>Your stars and test results are saved on this phone only.</Text>
      <View style={styles.actions}>
        <Button label="Sign out" variant="secondary" onPress={() => setAsking(true)} style={styles.pill} />
      </View>
      <Confirm
        visible={asking}
        title="Sign out?"
        cancelLabel="Cancel"
        confirmLabel="Sign out"
        onCancel={() => setAsking(false)}
        onConfirm={signOut}>
        Your stars and test results stay on this phone.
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
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 360,
    marginTop: 20,
    padding: 14,
    borderRadius: UI.radius,
    backgroundColor: UI.redSoft,
  },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20, color: UI.text },
  actions: { width: '100%', maxWidth: 360, gap: 12, marginTop: 28 },
  pill: { borderRadius: 26, minHeight: 52 },
});
