import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { EMAIL_INPUT, ErrorBox, Field, FormScreen, isEmail, TextLink, useSubmit, type FieldRef } from '@/components/form';
import { GoogleSection } from '@/components/google-section';
import { Button } from '@/components/ui/button';
import { enterApp } from '@/lib/enter-app';
import { signInWithEmail } from '@/lib/auth';
import { SignInError } from '@/lib/sign-in-error';

export default function SignInScreen() {
  const params = useLocalSearchParams<{ email?: string; next?: string }>();
  const nextPricing = params.next === 'pricing' ? 'pricing' : undefined;
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [unverified, setUnverified] = useState(false);
  const passwordInput = useRef<FieldRef>(null);
  const ready = isEmail(email) && password.length > 0;

  const { busy, error, submit } = useSubmit(async () => {
    if (!ready) return;
    setUnverified(false);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (e) {
      setUnverified(e instanceof SignInError && e.reason === 'unverified');
      throw e;
    }
    enterApp(nextPricing);
  });

  return (
    <FormScreen title="Enter your details">
      <Field
        {...EMAIL_INPUT}
        value={email}
        onChangeText={setEmail}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <Field
        ref={passwordInput}
        label="Password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        maxLength={128}
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <ErrorBox message={error} />
      {unverified && (
        <Button
          label="Send a new confirmation email"
          variant="secondary"
          onPress={() => router.push({ pathname: '/check-email', params: { email: email.trim(), kind: 'verify', send: '1' } })}
        />
      )}
      <Button size="large" label="Sign in" onPress={submit} loading={busy} disabled={!ready} />
      <TextLink
        label="Forgot password?"
        onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })}
      />
      <GoogleSection onSignedIn={() => enterApp(nextPricing)} />
      <TextLink
        label="New here? Create an account"
        onPress={() => router.replace(nextPricing ? { pathname: '/register', params: { next: 'pricing' } } : '/register')}
      />
    </FormScreen>
  );
}
