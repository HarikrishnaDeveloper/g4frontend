import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { setLanguage, useStore } from '@/lib/store';

const OPTIONS = [
  { key: 'ta', label: 'த', name: 'Tamil' },
  { key: 'en', label: 'En', name: 'English' },
] as const;

/** Switches question and subject text between Tamil and English everywhere. */
export function LanguageToggle() {
  const { language } = useStore();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const active = o.key === language;
        return (
          <Pressable
            key={o.key}
            onPress={() => setLanguage(o.key)}
            hitSlop={{ top: 8, bottom: 8 }}
            style={[styles.option, active && styles.active]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={o.name}>
            <Text style={[styles.label, active && styles.labelActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 3, borderRadius: 999, backgroundColor: '#F2F2F2' },
  option: { minWidth: 36, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 999, alignItems: 'center' },
  active: { backgroundColor: UI.accent },
  label: { fontSize: 13, fontWeight: '700', color: UI.grey },
  labelActive: { color: UI.bg },
});
