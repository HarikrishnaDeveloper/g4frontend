import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useToday } from '@/hooks/use-today';
import { useStore } from '@/lib/store';
import { currentStreak } from '@/lib/streak';

/** Today's streak and goal at the top of the Practice screen. Opens the streak screen. */
export function StreakStrip() {
  const today = useToday();
  const { days, goalMinutes } = useStore();
  const streak = currentStreak(days, today);
  const done = !!days[today]?.done;
  const minutes = Math.floor((days[today]?.seconds ?? 0) / 60);
  const progress = Math.min(1, minutes / Math.max(1, goalMinutes));
  const title = streak > 0 ? `${streak}-day streak` : 'Start your streak';
  const goal = minutes >= goalMinutes ? 'Goal reached' : `${minutes} / ${goalMinutes} min`;

  return (
    <Pressable
      onPress={() => router.push('/streak')}
      accessibilityRole="button"
      accessibilityLabel={`${title}. Today: ${goal}.${done ? '' : ' Finish a stage to keep your streak.'}`}
      style={({ pressed }) => [styles.strip, pressed && { backgroundColor: UI.subtle }]}
    >
      <View style={styles.topRow}>
        <View style={[styles.flameBadge, done && styles.flameBadgeActive]}>
          <Ionicons name="flame" size={14} color={done ? '#FFFFFF' : UI.flame} />
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.goal, minutes >= goalMinutes && { color: UI.green, fontWeight: '700' }]}>
          {goal}
        </Text>
        <Ionicons name="chevron-forward" size={15} color={UI.greyLight} />
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${progress * 100}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    marginHorizontal: 22,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.bg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flameBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFF1E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameBadgeActive: { backgroundColor: UI.flame },
  title: { flex: 1, fontSize: 14, fontWeight: '700', color: UI.text },
  goal: { fontSize: 12.5, fontWeight: '600', color: UI.grey, fontVariant: ['tabular-nums'] },
  track: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: UI.subtle },
  bar: { height: '100%', borderRadius: 3, backgroundColor: UI.flame },
});
