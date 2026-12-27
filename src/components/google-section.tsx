import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Pressable } from '@/components/ui/pressable';
import { ErrorBox, useSubmit } from '@/components/form';
import { Text } from '@/components/ui/text';
import { PRIVACY_URL, TERMS_URL } from '@/constants/links';
import { UI } from '@/constants/ui';
import { signInWithGoogle } from '@/lib/auth';
import { googleSignInAvailable } from '@/lib/google-sign-in';

/** The other way in, under the email form: Google, and what signing in means. */
export function GoogleSection({ onSignedIn }: { onSignedIn: () => void }) {
  const { busy, error, submit } = useSubmit(async () => {
    // Null means the student closed the account chooser: nothing to say.
    if (await signInWithGoogle()) onSignedIn();
  });
  return (
    <View style={styles.section}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.or}>or</Text>
        <View style={styles.line} />
      </View>
      <ErrorBox message={error} />
      <GoogleButton onPress={submit} loading={busy} disabled={!googleSignInAvailable} />
      {!googleSignInAvailable && <Text style={styles.note}>Google sign-in works only in the installed app.</Text>}
      <Text style={styles.note}>
        By signing in to Radience Group 4, you agree to our{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)}>
          Terms
        </Text>{' '}
        and{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
          Privacy Policy
        </Text>
        .
      </Text>
    </View>
  );
}

type Props = { onPress: () => void; loading: boolean; disabled?: boolean };

// Colours, logo and wording follow Google's sign-in branding rules, so this
// button deliberately does not use the app's own palette.
function GoogleButton({ onPress, loading, disabled }: Props) {
  const inactive = loading || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={loading ? 'Signing in with Google' : 'Sign in with Google'}
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      android_ripple={{ color: 'rgba(48,48,48,0.10)' }}
      style={[styles.button, disabled && styles.disabled]}>
      <View style={styles.icon}>{loading ? <ActivityIndicator size="small" color="#4285F4" /> : <GoogleLogo />}</View>
      <Text style={styles.label}>{loading ? 'Signing in…' : 'Sign in with Google'}</Text>
    </Pressable>
  );
}

function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  section: { gap: 18 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: UI.border },
  or: { fontSize: 14, color: UI.grey },
  note: { fontSize: 13.5, lineHeight: 20, color: UI.grey, textAlign: 'center' },
  link: { fontWeight: '700', color: UI.text, textDecorationLine: 'underline' },
  button: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#747775',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  disabled: { opacity: 0.45 },
  icon: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '500', color: '#1F1F1F' },
});
