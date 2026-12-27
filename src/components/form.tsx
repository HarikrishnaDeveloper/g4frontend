import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { messageOf } from '@/lib/sign-in-error';

export const MIN_PASSWORD = 8;
export const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim());

/** Runs one submission at a time and keeps its error for an ErrorBox. */
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  return { busy, error, submit };
}

/** A titled screen with a back button that keeps its fields above the keyboard. */
export function FormScreen({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/account'))}
          hitSlop={12}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {intro && <Text style={styles.intro}>{intro}</Text>}
          <View style={styles.fields}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export type FieldRef = ComponentRef<typeof TextInput>;

type FieldProps = TextInputProps & { label: string; hint?: string | null; ref?: Ref<FieldRef> };

export function Field({ label, hint, secureTextEntry, ref, ...input }: FieldProps) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused]}>
        <TextInput
          ref={ref}
          {...input}
          secureTextEntry={secureTextEntry && hidden}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={UI.greyLight}
          accessibilityLabel={label}
          style={styles.input}
        />
        {secureTextEntry && (
          <Pressable
            onPress={() => setHidden(!hidden)}
            hitSlop={8}
            style={styles.eye}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={22} color={UI.grey} />
          </Pressable>
        )}
      </View>
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

export const EMAIL_INPUT = {
  label: 'Email',
  placeholder: 'you@example.com',
  keyboardType: 'email-address',
  autoCapitalize: 'none',
  autoCorrect: false,
  autoComplete: 'email',
  maxLength: 254,
} as const;

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={20} color={UI.red} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={styles.link} accessibilityRole="link">
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  back: { alignSelf: 'flex-start', marginLeft: 16, marginTop: 12 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 24, paddingBottom: 48 },
  title: { fontSize: 28, fontWeight: '700', color: UI.text, letterSpacing: -0.5 },
  intro: { fontSize: 15, lineHeight: 22, color: UI.grey, marginTop: 8 },
  fields: { gap: 18, marginTop: 28 },
  label: { fontSize: 14, fontWeight: '600', color: UI.text, marginBottom: 7 },
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: UI.greyLight, borderRadius: UI.radius },
  boxFocused: { borderColor: UI.accent },
  input: { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 14, fontSize: 16, color: UI.text },
  eye: { padding: 12 },
  hint: { fontSize: 13, color: UI.grey, marginTop: 6 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: UI.radius,
    backgroundColor: UI.redSoft,
  },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20, color: UI.text },
  link: { alignSelf: 'center', paddingVertical: 6 },
  linkText: { fontSize: 15, fontWeight: '600', color: UI.accent },
});
