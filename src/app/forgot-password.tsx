import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { EMAIL_INPUT, ErrorBox, Field, FormScreen, isEmail, useSubmit } from '@/components/form';
import { Button } from '@/components/ui/button';
import { requestPasswordReset } from '@/lib/auth';

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const ready = isEmail(email);

  const { busy, error, submit } = useSubmit(async () => {
    if (!ready) return;
    await requestPasswordReset(email.trim());
    router.replace({ pathname: '/check-email', params: { email: email.trim(), kind: 'reset' } });
  });

  return (
    <FormScreen title="Forgot password" intro="We will email you a link to choose a new one.">
      <Field {...EMAIL_INPUT} value={email} onChangeText={setEmail} returnKeyType="send" onSubmitEditing={submit} />
      <ErrorBox message={error} />
      <Button label="Send link" onPress={submit} loading={busy} disabled={!ready} />
    </FormScreen>
  );
}
