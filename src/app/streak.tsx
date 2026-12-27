import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OptionCard } from '@/components/onboarding/option-card';
import { ProgressRing } from '@/components/progress-ring';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { GOALS } from '@/constants/onboarding';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { useToday } from '@/hooks/use-today';
import { allowReminders, stopReminders } from '@/lib/reminders';
import { setGoal, useStore } from '@/lib/store';
import { bestStreak, currentStreak, thisWeek, type WeekDay } from '@/lib/streak';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MARK = { done: 'done', today: 'not done yet', missed: 'missed', ahead: 'to come' } as const;
const plural = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function StreakScreen() {
  const today = useToday();
  const { days, goalMinutes, reminders } = useStore();
  const [refused, setRefused] = useState(false);
  const streak = currentStreak(days, today);
  const done = !!days[today]?.done;
  const minutes = Math.floor((days[today]?.seconds ?? 0) / 60);

  const toggle = async (on: boolean) => {
    if (on) setRefused(!(await allowReminders()));
    else stopReminders();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.heading} accessibilityRole="header">
          Your streak
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <LinearGradient colors={[UI.flame, '#9C3200']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.fill}>
            <Text style={styles.count}>{streak}</Text>
            <Text style={styles.countLabel}>{streak === 1 ? 'day streak' : 'days in a row'}</Text>
            <Text style={styles.message}>
              {done ? 'Done for today. See you tomorrow!' : streak > 0 ? 'Finish a stage or test today to keep it going.' : 'Finish a stage or test to start your streak.'}
            </Text>
          </View>
          <Ionicons name="flame" size={96} color="rgba(255,255,255,0.9)" />
        </LinearGradient>

        <View style={styles.week}>
          {thisWeek(days, today).map((d, i) => (
            <View key={d.day} style={styles.day} accessible accessibilityLabel={`${WEEKDAYS[i]}, ${MARK[d.status]}`}>
              <Text style={[styles.dayName, d.day === today && styles.dayToday]}>{WEEKDAYS[i]}</Text>
              <DayMark status={d.status} />
            </View>
          ))}
        </View>
        <Text style={styles.best}>Best streak: {plural(bestStreak(days))}</Text>

        <Text style={styles.section} accessibilityRole="header">
          Daily goal
        </Text>
        <View style={styles.goal}>
          <ProgressRing percent={Math.min(100, Math.round((minutes / goalMinutes) * 100))} size={76} strokeWidth={8} color={UI.accent} trackColor={UI.accentSoft}>
            <Text style={styles.ringText}>{minutes}</Text>
          </ProgressRing>
          <View style={styles.fill}>
            <Text style={styles.goalTitle}>{minutes >= goalMinutes ? 'Goal reached!' : `${goalMinutes - minutes} min to go`}</Text>
            <Text style={styles.note}>
              {minutes} of {goalMinutes} minutes of practice today
            </Text>
          </View>
        </View>
        <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="Daily goal">
          {GOALS.map((g) => (
            <OptionCard key={g.id} choice={g} selected={g.minutes === goalMinutes} onPress={() => setGoal(g.minutes)} />
          ))}
        </View>

        <Text style={styles.section} accessibilityRole="header">
          Reminder
        </Text>
        <View style={styles.reminder}>
          <View style={styles.fill}>
            <Text style={styles.goalTitle}>Daily reminder</Text>
            <Text style={styles.note}>
              {refused ? 'Notifications are off for this app. Turn them on in your phone’s settings, then try again.' : 'Around 7 in the evening, only if you haven’t practised yet'}
            </Text>
          </View>
          <Switch value={reminders} onValueChange={toggle} trackColor={{ true: UI.accent, false: UI.greyLight }} thumbColor={UI.bg} accessibilityLabel="Daily reminder" />
        </View>
        <Text style={styles.footnote}>Your streak is saved on this phone only.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function DayMark({ status }: { status: WeekDay['status'] }) {
  if (status === 'done') {
    return (
      <View style={[styles.dot, { backgroundColor: UI.flame, borderColor: UI.flame }]}>
        <Ionicons name="checkmark" size={18} color={UI.bg} />
      </View>
    );
  }
  return (
    <View style={[styles.dot, status === 'today' && { borderColor: UI.flame }]}>
      {status === 'today' && <Ionicons name="flame-outline" size={17} color={UI.flame} />}
      {status === 'missed' && <Ionicons name="remove" size={16} color={UI.greyLight} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16 },
  heading: { fontSize: 20, fontWeight: '700', color: UI.text },
  content: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', padding: 20, paddingTop: 8, paddingBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', padding: 22, borderRadius: 20 },
  count: { fontSize: 56, lineHeight: 62, fontWeight: '800', color: '#FFFFFF' },
  countLabel: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  message: { fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#FFFFFF', marginTop: 8 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 },
  day: { alignItems: 'center', gap: 8 },
  dayName: { fontSize: 12.5, color: UI.grey },
  dayToday: { fontWeight: '700', color: UI.text },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: UI.border, alignItems: 'center', justifyContent: 'center' },
  best: { fontSize: 14, color: UI.grey, marginTop: 14 },
  section: { fontSize: 18, fontWeight: '700', color: UI.text, marginTop: 30, marginBottom: 12 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 },
  ringText: { fontSize: 20, fontWeight: '800', color: UI.text },
  goalTitle: { fontSize: 16, fontWeight: '700', color: UI.text },
  note: { fontSize: 14, lineHeight: 20, color: UI.grey, marginTop: 2 },
  list: { gap: 10 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  footnote: { fontSize: 13, color: UI.grey, marginTop: 28 },
});
