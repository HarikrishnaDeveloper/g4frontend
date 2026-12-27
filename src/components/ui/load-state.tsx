import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';

/** Fills the screen while something loads, or offers a retry when it failed. */
export function LoadState({ error, onRetry, onBack }: { error: boolean; onRetry: () => void; onBack?: () => void }) {
  return (
    <View style={styles.fill}>
      {error ? (
        <>
          <Text style={styles.text}>Could not load. Check your connection and try again.</Text>
          <Button label="Try again" onPress={onRetry} />
          {onBack && <Button label="Go back" variant="secondary" onPress={onBack} />}
        </>
      ) : (
        <ActivityIndicator color={UI.accent} />
      )}
    </View>
  );
}

/** In place of a list that has nothing in it yet. */
export function EmptyState({ children, onRetry }: { children: string; onRetry: () => void }) {
  return (
    <View style={styles.fill}>
      <Text style={styles.text}>{children}</Text>
      <Button label="Check again" variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: UI.bg },
  text: { fontSize: 15, color: UI.grey, textAlign: 'center' },
});
