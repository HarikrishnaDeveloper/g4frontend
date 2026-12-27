import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useToday } from '@/hooks/use-today';
import { useStore } from '@/lib/store';
import { currentStreak } from '@/lib/streak';

/** Today's streak and goal at the top of the home screen. Opens the streak screen. */
export function StreakStrip() {
  const today = useToday();
  const { days, goalMinutes } = useStore();
  const streak = currentStreak(days, today);
  const done = !!days[today]?.done;
  const minutes = Math.floor((days[today]?.seconds ?? 0) / 60);
  const title = streak > 0 ? `${streak}-day streak` : 'Start your streak';
  const goal = minutes >= goalMinutes ? 'Goal reached' : `${minutes} of ${goalMinutes} min`;

  return (
    <Pressable
      onPress={() => router.push('/streak')}
      accessibilityRole="button"
      accessibilityLabel={`${title}. Today: ${goal}.${done ? '' : ' Finish a stage to keep your streak.'}`}
      style={({ pressed }) => [styles.strip, pressed && { backgroundColor: UI.subtle }]}>
      <Ionicons name="flame" size={20} color={done ? UI.flame : UI.greyLight} />
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${Math.min(1, minutes / goalMinutes) * 100}%` }]} />
      </View>
      <Text style={styles.goal}>{goal}</Text>
      <Ionicons name="chevron-forward" size={16} color={UI.greyLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginHorizontal: 22, marginTop: 12, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: UI.border },
  title: { flexShrink: 1, fontSize: 14.5, fontWeight: '700', color: UI.text },
  track: { flex: 1, minWidth: 24, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: UI.border },
  bar: { height: '100%', borderRadius: 3, backgroundColor: UI.flame },
  goal: { fontSize: 13, color: UI.grey },
});
