import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { apiFetch } from '@/lib/api';

type ApiStatus = 'checking' | 'connected' | 'unavailable';

const statusLabel: Record<ApiStatus, string> = {
  checking: 'Checking…',
  connected: 'Connected',
  unavailable: 'Unavailable',
};

export default function HomeScreen() {
  const [status, setStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    let active = true;
    apiFetch('/health')
      .then(() => active && setStatus('connected'))
      .catch(() => active && setStatus('unavailable'));
    return () => {
      active = false;
    };
  }, []);

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="subtitle">Welcome</ThemedText>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Backend API
        </ThemedText>
        <ThemedText>{statusLabel[status]}</ThemedText>
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.four, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: Spacing.two, gap: Spacing.one },
});
