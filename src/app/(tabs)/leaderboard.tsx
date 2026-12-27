import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { apiFetch } from '@/lib/api';
import { authFetch, isSignedIn } from '@/lib/auth';
import type { LeaderboardEntry, LeaderboardResponse } from '@/types/features';

const METAL = {
  1: { face: '#FFC93C', soft: '#FFF6DA', text: '#9A6D00', height: 92 },
  2: { face: '#CBD2DF', soft: '#F2F4F8', text: '#5D6475', height: 68 },
  3: { face: '#E6A06E', soft: '#FCEFE5', text: '#9A5424', height: 54 },
} as const;

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
};

function tierFor(topPct: number) {
  if (topPct <= 1) return { name: 'Legend', color: UI.accent, soft: UI.accentSoft, icon: 'ribbon' as const };
  if (topPct <= 10) return { name: 'Gold League', color: METAL[1].text, soft: METAL[1].soft, icon: 'trophy' as const };
  if (topPct <= 25) return { name: 'Silver League', color: METAL[2].text, soft: METAL[2].soft, icon: 'medal' as const };
  if (topPct <= 50) return { name: 'Bronze League', color: METAL[3].text, soft: METAL[3].soft, icon: 'medal' as const };
  return { name: 'Rising Star', color: UI.accent, soft: UI.accentSoft, icon: 'sparkles' as const };
}

export default function LeaderboardScreen() {
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = isSignedIn()
        ? await authFetch<LeaderboardResponse>('/leaderboard?limit=50')
        : await apiFetch<LeaderboardResponse>('/leaderboard?limit=50');
      setData(res);
      setError(null);
    } catch {
      setError('Could not load the leaderboard. Pull to try again.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const enter = (delay: number) => (reduceMotion ? undefined : FadeInDown.delay(delay).duration(380));
  const total = data?.totalRanked ?? 0;
  const meInList = data?.top.some((e) => e.isMe);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={UI.accent} colors={[UI.accent]} />}
        >
          <Animated.View entering={enter(0)} style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.title}>Leaderboard</Text>
              <Text style={styles.subtitle}>
                {total > 0 ? `${total.toLocaleString()} ${total === 1 ? 'student' : 'students'} ranked` : 'Tamil Nadu Group 4 Rankings'}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/pricing')}
              style={styles.proChip}
              accessibilityRole="button"
              accessibilityLabel="View pricing plans"
            >
              <Ionicons name="sparkles" size={14} color={UI.accent} />
              <Text style={styles.proChipText}>Plans</Text>
            </Pressable>
          </Animated.View>

          <Animated.View entering={enter(80)} style={styles.heroBanner}>
            <LinearGradient colors={['#9B2CFF', UI.accent, '#5A02C2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroGradient}>
              <BlinkingMascot size={74} cheers={data?.me?.rank === 1 ? 1 : 0} />
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>
                  {data?.me ? `You are #${data.me.rank}` : 'Climb the Group 4 Board'}
                </Text>
                <Text style={styles.heroSub}>
                  {data?.me
                    ? `${tierFor(Math.max(1, Math.ceil((data.me.rank / Math.max(total, 1)) * 100))).name} · ${data.me.scorePercent}% avg score`
                    : 'Complete exam-mode papers to earn your rank and compete with friends.'}
                </Text>
              </View>
            </LinearGradient>
          </Animated.View>

          {!data ? (
            <View style={styles.center}>
              {error ? (
                <>
                  <Text style={styles.muted}>{error}</Text>
                  <Button label="Try again" onPress={load} />
                </>
              ) : (
                <ActivityIndicator color={UI.accent} size="large" />
              )}
            </View>
          ) : data.top.length === 0 ? (
            <Animated.View entering={enter(150)} style={styles.emptyCard}>
              <BlinkingMascot size={82} />
              <Text style={styles.emptyTitle}>The podium is waiting!</Text>
              <Text style={styles.emptySub}>Take a full previous-year paper in Exam mode to claim #1.</Text>
              <View style={styles.emptyActions}>
                <Button label="Take a Paper" onPress={() => router.push('/(tabs)/previous-year')} />
                <Button label="Refer & Earn ₹10" variant="secondary" onPress={() => router.push('/referrals')} />
              </View>
            </Animated.View>
          ) : (
            <>
              <Animated.View entering={enter(160)}>
                <Podium top={data.top.slice(0, 3)} />
              </Animated.View>

              <Animated.View entering={enter(240)} style={styles.listCard}>
                <Text style={styles.listTitle}>Top Rankings</Text>
                {data.top.map((entry, idx) => (
                  <RankRow key={entry.userId} entry={entry} divider={idx > 0} />
                ))}
                {data.me && !meInList && (
                  <>
                    <Text style={styles.gapDots}>• • •</Text>
                    <RankRow entry={data.me} divider={false} />
                  </>
                )}
              </Animated.View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Podium({ top }: { top: LeaderboardEntry[] }) {
  const order = [top[1], top[0], top[2]].filter(Boolean) as LeaderboardEntry[];
  return (
    <View style={styles.podium}>
      {order.map((entry) => {
        const rank = (entry.rank >= 1 && entry.rank <= 3 ? entry.rank : 3) as 1 | 2 | 3;
        const m = METAL[rank];
        return (
          <View key={entry.userId} style={styles.podiumSlot}>
            <View style={[styles.podiumAvatar, { borderColor: m.face, backgroundColor: m.soft }]}>
              <Text style={[styles.podiumInitials, { color: m.text }]}>{initials(entry.name)}</Text>
            </View>
            <Text style={styles.podiumName} numberOfLines={1}>
              {entry.name}
            </Text>
            <Text style={styles.podiumScore}>{entry.scorePercent}%</Text>
            <View style={[styles.podiumBlock, { height: m.height, backgroundColor: m.face }]}>
              <Text style={styles.podiumRank}>#{rank}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function RankRow({ entry, divider }: { entry: LeaderboardEntry; divider: boolean }) {
  return (
    <View style={[styles.row, divider && styles.rowDivider, entry.isMe && styles.rowMe]}>
      <Text style={[styles.rowRank, entry.isMe && { color: UI.accent }]}>#{entry.rank}</Text>
      <View style={[styles.rowAvatar, entry.isMe && { backgroundColor: UI.accent }]}>
        <Text style={[styles.rowInitials, entry.isMe && { color: '#FFFFFF' }]}>{initials(entry.name)}</Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.rowName} numberOfLines={1}>
          {entry.name} {entry.isMe ? '(You)' : ''}
        </Text>
        <Text style={styles.rowMeta}>
          {entry.papersAttempted} papers · {entry.totalStars} ★ · {entry.streakDays}d streak
        </Text>
      </View>
      <Text style={styles.rowScore}>{entry.scorePercent}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  body: { padding: 20, paddingBottom: 32, maxWidth: COLUMN, width: '100%', alignSelf: 'center', gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: UI.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13.5, color: UI.grey, marginTop: 2 },
  proChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: UI.accentSoft },
  proChipText: { fontSize: 13, fontWeight: '700', color: UI.accent },
  heroBanner: { borderRadius: 20, overflow: 'hidden' },
  heroGradient: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  heroTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 13.5, lineHeight: 19, color: 'rgba(255,255,255,0.88)', marginTop: 3 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 },
  muted: { fontSize: 14, color: UI.grey, textAlign: 'center' },
  emptyCard: { alignItems: 'center', padding: 24, borderRadius: 20, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: UI.text, marginTop: 12 },
  emptySub: { fontSize: 14, color: UI.grey, textAlign: 'center', marginTop: 6, maxWidth: 280 },
  emptyActions: { width: '100%', gap: 10, marginTop: 18 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10, paddingTop: 10 },
  podiumSlot: { flex: 1, alignItems: 'center', gap: 4 },
  podiumAvatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  podiumInitials: { fontSize: 16, fontWeight: '800' },
  podiumName: { fontSize: 12.5, fontWeight: '700', color: UI.text, maxWidth: 96 },
  podiumScore: { fontSize: 12, fontWeight: '600', color: UI.grey },
  podiumBlock: { width: '100%', borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  podiumRank: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  listCard: { borderRadius: 18, borderWidth: 1.5, borderColor: UI.border, padding: 14, backgroundColor: UI.bg },
  listTitle: { fontSize: 15, fontWeight: '800', color: UI.text, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 6, borderRadius: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: UI.border },
  rowMe: { backgroundColor: UI.accentSoft },
  rowRank: { width: 32, fontSize: 14, fontWeight: '800', color: UI.grey },
  rowAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: UI.subtle, alignItems: 'center', justifyContent: 'center' },
  rowInitials: { fontSize: 13, fontWeight: '800', color: UI.text },
  rowName: { fontSize: 14.5, fontWeight: '700', color: UI.text },
  rowMeta: { fontSize: 12, color: UI.grey, marginTop: 1 },
  rowScore: { fontSize: 15, fontWeight: '800', color: UI.accent },
  gapDots: { textAlign: 'center', color: UI.greyLight, paddingVertical: 4 },
});
