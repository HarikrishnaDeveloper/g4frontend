import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { EMAIL_INPUT, ErrorBox, Field, FormScreen, isEmail, MIN_PASSWORD, TextLink, useSubmit, type FieldRef } from '@/components/form';
import { GoogleSection } from '@/components/google-section';
import { Button } from '@/components/ui/button';
import { register } from '@/lib/auth';
import { enterApp } from '@/lib/enter-app';

export default function RegisterScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const emailInput = useRef<FieldRef>(null);
  const passwordInput = useRef<FieldRef>(null);
  const ready = name.trim().length > 0 && isEmail(email) && password.length >= MIN_PASSWORD;

  const { busy, error, submit } = useSubmit(async () => {
    if (!ready) return;
    await register(name.trim(), email.trim(), password);
    router.replace({ pathname: '/check-email', params: { email: email.trim(), kind: 'verify' } });
  });

  return (
    <FormScreen title="Create your account" intro="We will email you a link to confirm your address.">
      <Field
        label="Name"
        autoComplete="name"
        maxLength={100}
        value={name}
        onChangeText={setName}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailInput.current?.focus()}
      />
      <Field
        ref={emailInput}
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
        hint={`At least ${MIN_PASSWORD} characters`}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        maxLength={128}
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <ErrorBox message={error} />
      <Button size="large" label="Create account" onPress={submit} loading={busy} disabled={!ready} />
      <GoogleSection onSignedIn={() => enterApp(next === 'pricing' ? 'pricing' : undefined)} />
      <TextLink
        label="Already have an account? Sign in"
        onPress={() => router.replace(next === 'pricing' ? { pathname: '/sign-in', params: { next: 'pricing' } } : '/sign-in')}
      />
    </FormScreen>
  );
}
