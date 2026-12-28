import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { ApiError, apiFetch } from '@/lib/api';
import { authFetch, isSignedIn } from '@/lib/auth';
import type { LeaderboardEntry, LeaderboardResponse } from '@/types/features';

type Period = 'all' | 'week' | 'month';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

const HERO_GRADIENT = ['#0D4C80', UI.accent, '#011C34'] as const;
const ROW_GRADIENT = ['#0B4373', '#012B50'] as const;
const GOLD = '#F5B82E';
const GOLD_DEEP = '#C98A00';
const GOLD_SOFT = '#FFF4D2';

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
};

const HOW_IT_WORKS =
  'Rankings are based on your average best score across Previous-Year papers completed in Exam mode. Tie-breakers use papers attempted and total stars earned.';

export default function LeaderboardScreen() {
  const reduceMotion = useReducedMotion();
  const [period, setPeriod] = useState<Period>('all');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (activePeriod: Period = period) => {
    try {
      const path = `/leaderboard?limit=50&period=${activePeriod}`;
      let res: LeaderboardResponse;
      if (isSignedIn()) {
        try {
          res = await authFetch<LeaderboardResponse>(path);
        } catch {
          res = await apiFetch<LeaderboardResponse>(path);
        }
      } else {
        res = await apiFetch<LeaderboardResponse>(path);
      }
      setData(res);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError('Leaderboard API is not deployed on the server yet.');
      } else if (err instanceof ApiError && err.status >= 500) {
        setError('Server error while loading rankings. Make sure database migrations are applied.');
      } else {
        setError('Could not load rankings right now. Pull down to retry.');
      }
    }
  }, [period]);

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

  const enter = (delay: number) => (reduceMotion ? undefined : FadeInDown.delay(delay).duration(360));
  const total = data?.totalRanked ?? 0;
  const me = data?.me ?? null;
  const top3 = data?.top.slice(0, 3) ?? [];
  const rest = data?.top.slice(3) ?? [];
  const meInTop = data?.top.some((e) => e.isMe) ?? false;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={UI.accent}
            colors={[UI.accent]}
          />
        }
      >
        {/* Top Navy Gradient Hero with Title, Period Toggle & Podium */}
        <LinearGradient
          colors={HERO_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.heroPanel}
        >
          {/* Subtle decorative rings inspired by reference */}
          <View style={styles.ringLarge} pointerEvents="none" />
          <View style={styles.ringSmall} pointerEvents="none" />
          <View style={styles.orangeGlow} pointerEvents="none" />

          <SafeAreaView edges={['top']} style={styles.heroInner}>
            <View style={styles.headerRow}>
              <View style={styles.headerSide} />
              <Text style={styles.heroHeading}>LEADERBOARD</Text>
              <Pressable
                onPress={() => Alert.alert('How ranking works', HOW_IT_WORKS)}
                style={styles.infoBtn}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="How ranking works"
              >
                <Ionicons name="information-circle-outline" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            {/* Segmented Period Toggle */}
            <View style={styles.periodBar} accessibilityRole="tablist">
              {PERIODS.map((p) => {
                const active = period === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      setPeriod(p.id);
                      load(p.id);
                    }}
                    style={[styles.periodTab, active && styles.periodTabActive]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.periodText, active && styles.periodTextActive]}>
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Podium directly inside the hero */}
            <View style={styles.podiumSection}>
              <PodiumHero top={top3} />
            </View>
          </SafeAreaView>
        </LinearGradient>

        {/* White body below the navy hero */}
        <View style={styles.body}>
          {/* Single DI Robot presence showing your current rank */}
          <Animated.View entering={enter(80)} style={styles.myCard}>
            <BlinkingMascot size={54} cheers={me?.rank === 1 ? 1 : 0} />
            <View style={styles.flex}>
              {me ? (
                <>
                  <Text style={styles.myTitle}>You’re Rank #{me.rank}</Text>
                  <Text style={styles.mySub}>
                    {me.scorePercent}% avg · {me.papersAttempted}{' '}
                    {me.papersAttempted === 1 ? 'paper' : 'papers'} · {me.totalStars} ★
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.myTitle}>Climb the Group 4 Board</Text>
                  <Text style={styles.mySub}>
                    {total > 0
                      ? `${total.toLocaleString()} aspirants ranked · Take a paper to join.`
                      : 'Take a previous-year paper in Exam mode to get ranked.'}
                  </Text>
                </>
              )}
            </View>
            {!me ? (
              <Pressable
                onPress={() => router.push('/(tabs)/previous-year')}
                style={styles.goBtn}
                accessibilityRole="button"
              >
                <Text style={styles.goBtnText}>Go</Text>
              </Pressable>
            ) : null}
          </Animated.View>

          {!data ? (
            <View style={styles.center}>
              {error ? (
                <>
                  <Text style={styles.errorText}>{error}</Text>
                  <Button label="Try again" onPress={() => load(period)} />
                </>
              ) : (
                <ActivityIndicator color={UI.accent} size="large" />
              )}
            </View>
          ) : data.top.length === 0 ? (
            <Animated.View entering={enter(140)} style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="trophy" size={32} color={GOLD_DEEP} />
              </View>
              <Text style={styles.emptyTitle}>The podium is waiting</Text>
              <Text style={styles.emptySub}>
                Complete your first full question paper in Exam mode to claim the #1 crown.
              </Text>
              <Button
                size="large"
                label="Take a Paper"
                onPress={() => router.push('/(tabs)/previous-year')}
                style={styles.emptyBtn}
              />
            </Animated.View>
          ) : (
            <Animated.View entering={enter(140)} style={styles.rowsWrap}>
              {rest.map((entry) => (
                <NavyRankRow key={entry.userId} entry={entry} />
              ))}
              {me && !meInTop ? (
                <>
                  <Text style={styles.gapDots}>• • •</Text>
                  <NavyRankRow entry={me} />
                </>
              ) : null}
              {rest.length === 0 && top3.length > 0 ? (
                <Text style={styles.onlyTopText}>
                  Top {top3.length} shown above. Complete a paper to climb the rankings!
                </Text>
              ) : null}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function PodiumHero({ top }: { top: LeaderboardEntry[] }) {
  const slots: { rank: 1 | 2 | 3; entry: LeaderboardEntry | null }[] = [
    { rank: 2, entry: top[1] ?? null },
    { rank: 1, entry: top[0] ?? null },
    { rank: 3, entry: top[2] ?? null },
  ];

  return (
    <View style={styles.podiumRow}>
      {slots.map(({ rank, entry }) => {
        const isFirst = rank === 1;
        return (
          <View
            key={rank}
            style={[styles.podiumCol, isFirst ? styles.podiumCenter : styles.podiumSide]}
          >
            {isFirst ? (
              <View style={styles.crownWrap}>
                <Ionicons name="trophy" size={24} color={GOLD} />
              </View>
            ) : (
              <View style={styles.sideRankWrap}>
                <Text style={styles.sideRankNum}>{rank}</Text>
                <Ionicons
                  name={rank === 2 ? 'caret-up' : 'caret-down'}
                  size={10}
                  color={rank === 2 ? '#4ADE80' : UI.flame}
                />
              </View>
            )}

            <View
              style={[
                styles.podiumAvatarOuter,
                isFirst ? styles.avatarOuterFirst : styles.avatarOuterSide,
                entry?.isMe && { borderColor: UI.flame },
              ]}
            >
              <LinearGradient
                colors={isFirst ? ['#165A94', '#022749'] : ['#0E4B80', '#02203B']}
                style={[
                  styles.podiumAvatarInner,
                  isFirst ? styles.avatarInnerFirst : styles.avatarInnerSide,
                ]}
              >
                {entry ? (
                  <Text
                    style={[
                      styles.podiumInitials,
                      isFirst && { fontSize: 22 },
                    ]}
                  >
                    {initials(entry.name)}
                  </Text>
                ) : (
                  <Ionicons
                    name="person"
                    size={isFirst ? 36 : 26}
                    color="rgba(245,184,46,0.45)"
                  />
                )}
              </LinearGradient>
            </View>

            <Text style={styles.podiumName} numberOfLines={1}>
              {entry ? entry.name : '—'}
            </Text>
            <Text style={[styles.podiumScore, isFirst && styles.podiumScoreFirst]}>
              {entry ? `${entry.scorePercent}%` : 'Open'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function NavyRankRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <LinearGradient
      colors={ROW_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.navyRow, entry.isMe && styles.navyRowMe]}
    >
      <Text style={[styles.rowRank, entry.isMe && { color: GOLD }]}>{entry.rank}</Text>

      <View style={styles.rowAvatarRing}>
        <Text style={styles.rowInitials}>{initials(entry.name)}</Text>
      </View>

      <View style={styles.flex}>
        <Text style={styles.rowName} numberOfLines={1}>
          {entry.name}
          {entry.isMe ? ' (You)' : ''}
        </Text>
        <Text style={styles.rowMeta}>
          {entry.papersAttempted} {entry.papersAttempted === 1 ? 'paper' : 'papers'} · {entry.totalStars} ★
        </Text>
      </View>

      <Text style={styles.rowScore}>{entry.scorePercent}%</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  // Hero navy panel
  heroPanel: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  ringLarge: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 28,
    borderColor: 'rgba(255,255,255,0.04)',
    top: -70,
    right: -70,
  },
  ringSmall: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 18,
    borderColor: 'rgba(255,255,255,0.04)',
    bottom: -40,
    left: -40,
  },
  orangeGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(225,78,5,0.14)',
    top: 40,
    left: '28%',
  },
  heroInner: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  headerSide: { width: 36 },
  heroHeading: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2.2,
    color: '#FFFFFF',
  },
  infoBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Segmented period tabs
  periodBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    padding: 4,
    marginTop: 18,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodTabActive: {
    backgroundColor: GOLD,
  },
  periodText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.82)',
  },
  periodTextActive: {
    color: '#012240',
    fontWeight: '800',
  },

  // Podium
  podiumSection: { marginTop: 22 },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 10,
  },
  podiumCol: { flex: 1, alignItems: 'center' },
  podiumCenter: { paddingBottom: 14 },
  podiumSide: { paddingBottom: 0 },

  crownWrap: {
    marginBottom: 6,
  },
  sideRankWrap: {
    alignItems: 'center',
    marginBottom: 6,
    gap: 0,
  },
  sideRankNum: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 16,
  },

  podiumAvatarOuter: {
    borderRadius: 999,
    padding: 3,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.45)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  avatarOuterFirst: {
    borderColor: GOLD,
    borderWidth: 3,
  },
  avatarOuterSide: {
    borderColor: 'rgba(255,255,255,0.4)',
  },
  podiumAvatarInner: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  avatarInnerFirst: {
    width: 82,
    height: 82,
  },
  avatarInnerSide: {
    width: 62,
    height: 62,
  },
  podiumInitials: {
    fontSize: 18,
    fontWeight: '800',
    color: GOLD,
  },
  podiumName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
    marginTop: 8,
    maxWidth: 100,
  },
  podiumScore: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  podiumScoreFirst: {
    fontSize: 19,
    color: GOLD,
  },

  // Lower white area
  body: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 14,
  },
  myCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: UI.accentSoft,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#D6E2EE',
  },
  myTitle: { fontSize: 15, fontWeight: '800', color: UI.text },
  mySub: { fontSize: 12.5, color: UI.grey, marginTop: 2, lineHeight: 17 },
  goBtn: {
    backgroundColor: UI.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  goBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },

  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 12 },
  errorText: { fontSize: 14, color: UI.grey, textAlign: 'center' },

  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 22,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.subtle,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: GOLD_SOFT,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: UI.text },
  emptySub: {
    fontSize: 13.5,
    lineHeight: 19.5,
    color: UI.grey,
    textAlign: 'center',
    marginTop: 5,
    maxWidth: 260,
  },
  emptyBtn: { width: '100%', marginTop: 18 },

  // Stacked navy ranking rows (matching reference)
  rowsWrap: { gap: 10 },
  navyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  navyRowMe: {
    borderWidth: 2,
    borderColor: UI.flame,
  },
  rowRank: {
    width: 24,
    fontSize: 14,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rowAvatarRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: GOLD,
    borderWidth: 2,
    borderColor: GOLD_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInitials: {
    fontSize: 13,
    fontWeight: '900',
    color: '#012240',
  },
  rowName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  rowMeta: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 1,
  },
  rowScore: {
    fontSize: 15,
    fontWeight: '800',
    color: GOLD,
    fontVariant: ['tabular-nums'],
  },
  gapDots: {
    textAlign: 'center',
    color: UI.greyLight,
    paddingVertical: 2,
    fontWeight: '700',
  },
  onlyTopText: {
    textAlign: 'center',
    fontSize: 13,
    color: UI.grey,
    paddingVertical: 12,
  },
});
