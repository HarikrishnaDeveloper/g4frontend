import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Confirm } from '@/components/ui/confirm';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { useToday } from '@/hooks/use-today';
import { daysUntil, formatExpiry, formatRupees, useAccess, usePricing } from '@/lib/access';
import { signOut, useStudent } from '@/lib/auth';
import { allowReminders, stopReminders } from '@/lib/reminders';
import { setGoal, setLanguage, useStore } from '@/lib/store';
import { currentStreak } from '@/lib/streak';

const GOAL_OPTIONS = [3, 10, 15, 30] as const;

export default function ProfileScreen() {
  const student = useStudent();
  const { isPremium, premiumUntil, plan, isAutopay } = useAccess();
  const pricing = usePricing();
  const { language, goalMinutes, reminders, days, stars, papers } = useStore();
  const remainingDays = daysUntil(premiumUntil);
  const streak = currentStreak(days, useToday());
  const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);
  const papersDone = Object.keys(papers).length;
  const [askingSignOut, setAskingSignOut] = useState(false);
  const [busyReminder, setBusyReminder] = useState(false);

  async function toggleReminders(next: boolean) {
    setBusyReminder(true);
    if (next) await allowReminders();
    else stopReminders();
    setBusyReminder(false);
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* Top bar */}
          <View style={styles.topBar}>
            <Text style={styles.pageTitle}>Profile</Text>
            {!student ? (
              <Pressable
                onPress={() => router.push('/sign-in')}
                style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
              >
                <Text style={styles.actionPillText}>Sign in</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Centered Hero */}
          <View style={styles.hero}>
            <View style={styles.avatarRing}>
              {student ? (
                <Avatar student={student} size={84} />
              ) : (
                <View style={styles.guestAvatar}>
                  <Ionicons name="person" size={38} color={UI.bg} />
                </View>
              )}
            </View>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={2}>
                {student ? student.name || 'Student' : 'Guest Student'}
              </Text>
              {isPremium ? (
                <View style={styles.proBadge}>
                  <Text style={styles.proBadgeText}>PRO</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.email} numberOfLines={1}>
              {student ? student.email : 'Sign in to sync ranks, plans & referrals'}
            </Text>
            <View style={styles.goalChip}>
              <Text style={styles.goalChipText}>
                TNPSC Group 4 · {goalMinutes} min/day
              </Text>
            </View>
          </View>

          {isPremium ? (
            <Pressable
              onPress={() => router.push('/pricing')}
              style={styles.proCard}
              accessibilityRole="button"
            >
              <View style={styles.flex}>
                <View style={styles.proCardTop}>
                  <Text style={styles.proCardTitle}>
                    {plan === 'ANNUAL' ? 'Annual Pro' : 'Monthly Pro'} Active
                  </Text>
                  {isAutopay ? (
                    <View style={styles.autopayChip}>
                      <Text style={styles.autopayChipText}>Autopay</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.proCardSub}>
                  {premiumUntil
                    ? `Expires ${formatExpiry(premiumUntil)} · ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} left`
                    : 'Full access unlocked'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#FFE27A" />
            </Pressable>
          ) : null}

          {/* Compact stats bar */}
          <View style={styles.statsCard}>
            <StatItem value={`${streak}d`} label="Streak" highlight={streak > 0} />
            <View style={styles.statSep} />
            <StatItem value={totalStars.toLocaleString()} label="Stars" />
            <View style={styles.statSep} />
            <StatItem value={String(papersDone)} label="Papers" />
          </View>

          {/* Study preferences */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>STUDY PREFERENCES</Text>
            <View style={styles.card}>
              <View style={styles.prefBlock}>
                <Text style={styles.rowLabel}>Preferred language</Text>
                <Text style={styles.rowSub}>Tamil subject questions always remain in Tamil.</Text>
                <View style={styles.chips}>
                  {(
                    [
                      { id: 'ta', label: 'Tamil' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((opt) => {
                    const active = language === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setLanguage(opt.id)}
                        style={[styles.chip, active && styles.chipActive]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.prefBlock}>
                <Text style={styles.rowLabel}>Daily learning goal</Text>
                <View style={styles.chips}>
                  {GOAL_OPTIONS.map((m) => {
                    const active = goalMinutes === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setGoal(m)}
                        style={[styles.chip, active && styles.chipActive]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{m} min</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.switchRow}>
                <View style={styles.flex}>
                  <Text style={styles.rowLabel}>Daily reminders</Text>
                  <Text style={styles.rowSub}>Evening nudge if you haven’t practised</Text>
                </View>
                <Switch
                  value={reminders}
                  disabled={busyReminder}
                  onValueChange={toggleReminders}
                  trackColor={{ true: UI.accent, false: UI.border }}
                />
              </View>
            </View>
          </View>

          {/* Account & Rewards */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ACCOUNT & REWARDS</Text>
            <View style={styles.card}>
              <MenuRow
                label="Streak & activity"
                sub="Calendar and daily study minutes"
                onPress={() => router.push('/streak')}
              />
              <View style={styles.divider} />
              <MenuRow
                label="Pricing & plans"
                sub={
                  isPremium && premiumUntil
                    ? `Pro active until ${formatExpiry(premiumUntil)}`
                    : pricing
                      ? `Monthly ${formatRupees(pricing.monthlyAmountPaise)} · Annual ${formatRupees(pricing.annualAmountPaise)}`
                      : 'View current plans & benefits'
                }
                onPress={() => router.push('/pricing')}
              />
              <View style={styles.divider} />
              <MenuRow
                label="Refer & earn"
                sub={
                  pricing
                    ? `${formatRupees(pricing.referralBonusPaise)} credit + ${pricing.referralBonusDays} bonus days each`
                    : 'Invite friends & earn bonus days'
                }
                onPress={() => router.push('/referrals')}
              />
              {student ? (
                <>
                  <View style={styles.divider} />
                  <Pressable
                    onPress={() => setAskingSignOut(true)}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.rowLabel, styles.flex, { color: UI.red }]}>Sign out</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
            {Constants.expoConfig?.version ? (
              <Text style={styles.versionText}>
                Radience Group 4 · Version {Constants.expoConfig.version}
              </Text>
            ) : null}
          </View>

          <Confirm
            visible={askingSignOut}
            title="Sign out?"
            cancelLabel="Cancel"
            confirmLabel="Sign out"
            onCancel={() => setAskingSignOut(false)}
            onConfirm={() => {
              setAskingSignOut(false);
              signOut();
            }}
          >
            Your stars, streak, and local progress stay safe on this phone.
          </Confirm>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function StatItem({ value, label, highlight = false }: { value: string; label: string; highlight?: boolean }) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statVal, highlight && { color: UI.flame }]}>{value}</Text>
      <Text style={styles.statLbl}>{label}</Text>
    </View>
  );
}

function MenuRow({
  label,
  sub,
  onPress,
}: {
  label: string;
  sub?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
    >
      <View style={styles.flex}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={17} color={UI.greyLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  body: { paddingBottom: 32, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  pressed: { opacity: 0.75 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  pageTitle: { fontSize: 28, fontWeight: '800', color: UI.text, letterSpacing: -0.5 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: UI.accentSoft,
    borderRadius: UI.radius,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  actionPillText: { fontSize: 14, fontWeight: '700', color: UI.accent },

  // Centered hero
  hero: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 4 },
  avatarRing: {
    padding: 4,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: UI.accentSoft,
    backgroundColor: UI.bg,
  },
  guestAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: UI.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  name: {
    fontSize: 21,
    fontWeight: '800',
    color: UI.text,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  proBadge: {
    backgroundColor: '#F5B82E',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  proBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#012240',
    letterSpacing: 0.8,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: UI.radius,
    backgroundColor: UI.accent,
  },
  proCardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  proCardTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  proCardSub: { fontSize: 12.5, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  autopayChip: {
    backgroundColor: 'rgba(245,184,46,0.22)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  autopayChipText: { fontSize: 10.5, fontWeight: '800', color: '#FFE27A' },
  email: { marginTop: 2, fontSize: 13.5, color: UI.grey, fontWeight: '500' },
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: UI.accentSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: UI.radius,
  },
  goalChipText: { fontSize: 12.5, fontWeight: '700', color: UI.accent },

  // Stats strip
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.bg,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statSep: { width: 1, height: 28, backgroundColor: UI.border },
  statVal: { fontSize: 19, fontWeight: '800', color: UI.text, fontVariant: ['tabular-nums'] },
  statLbl: { fontSize: 12, fontWeight: '600', color: UI.grey, marginTop: 2 },

  // Grouped sections
  section: { paddingHorizontal: 20, paddingTop: 24 },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: UI.greyLight,
    letterSpacing: 0.9,
    marginBottom: 8,
    marginLeft: 2,
  },
  card: {
    backgroundColor: UI.bg,
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: UI.radius,
    overflow: 'hidden',
  },
  divider: { height: 1, backgroundColor: UI.border },

  prefBlock: { paddingVertical: 14, paddingHorizontal: 16, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.bg,
  },
  chipActive: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  chipText: { fontSize: 13.5, fontWeight: '600', color: UI.text },
  chipTextActive: { color: UI.accent, fontWeight: '700' },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowPressed: { backgroundColor: UI.subtle },
  rowLabel: { fontSize: 15, fontWeight: '600', color: UI.text },
  rowSub: { fontSize: 12.5, color: UI.grey, marginTop: 1 },

  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: UI.greyLight,
    fontWeight: '500',
    marginTop: 18,
  },
});
