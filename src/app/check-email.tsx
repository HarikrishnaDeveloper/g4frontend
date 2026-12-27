import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ErrorBox, FormScreen, useSubmit } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { requestPasswordReset, resendVerification } from '@/lib/auth';

const WAIT_SECONDS = 60;

export default function CheckEmailScreen() {
  const { email, kind, send } = useLocalSearchParams<{ email: string; kind: 'verify' | 'reset'; send?: string }>();
  // "send" means nothing has been emailed yet: the student asks with the button.
  const [sent, setSent] = useState(!send);
  const [wait, setWait] = useState(send ? 0 : WAIT_SECONDS);
  const reset = kind === 'reset';

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const { busy, error, submit } = useSubmit(async () => {
    await (reset ? requestPasswordReset(email) : resendVerification(email));
    setSent(true);
    setWait(WAIT_SECONDS);
  });

  // The backend never says whether an address has an account, so neither does this.
  const intro = sent ? (
    <>
      If <Text style={styles.email}>{email}</Text> is right, an email is on its way. Open its link to{' '}
      {reset ? 'choose a new password' : 'confirm your address'}, then come back and sign in. The link works for 30 minutes.
    </>
  ) : (
    <>
      Send a new confirmation link to <Text style={styles.email}>{email}</Text>.
    </>
  );

  return (
    <FormScreen title={sent ? 'Check your email' : 'Confirm your email'} intro={intro}>
      <Ionicons name="mail-outline" size={64} color={UI.accent} style={styles.icon} />
      <ErrorBox message={error} />
      {sent && <Button label="Sign in" onPress={() => router.dismissTo({ pathname: '/sign-in', params: { email } })} />}
      <Button
        label={!sent ? 'Send link' : wait > 0 ? `Send again in ${wait}s` : 'Send again'}
        variant={sent ? 'secondary' : 'primary'}
        onPress={submit}
        loading={busy}
        disabled={wait > 0}
      />
      {sent && <Text style={styles.note}>Nothing there? Look in your spam folder and check the address above.</Text>}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  email: { fontWeight: '700', color: UI.text },
  icon: { alignSelf: 'center', marginVertical: 8 },
  note: { fontSize: 13, lineHeight: 19, color: UI.grey, textAlign: 'center' },
});
