import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import type { Choice } from '@/constants/onboarding';
import { UI } from '@/constants/ui';

type Props = { choice: Pick<Choice, 'label' | 'hint' | 'icon'>; selected: boolean; onPress: () => void };

/** One answer to one of Di's questions. */
export function OptionCard({ choice, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      sound="click"
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}>
      <View style={[styles.icon, selected && styles.iconSelected]}>
        <Ionicons name={choice.icon} size={18} color={selected ? UI.bg : UI.accent} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.label}>{choice.label}</Text>
        {choice.hint && <Text style={styles.hint}>{choice.hint}</Text>}
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? UI.accent : UI.greyLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1.5, borderColor: UI.border, borderRadius: 14, backgroundColor: UI.bg },
  selected: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  pressed: { transform: [{ scale: 0.98 }] },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: UI.accentSoft },
  iconSelected: { backgroundColor: UI.accent },
  textWrap: { flex: 1, justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '600', color: UI.text },
  hint: { fontSize: 13, color: UI.grey, marginTop: 1 },
});
