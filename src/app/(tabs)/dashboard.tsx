import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguageToggle } from '@/components/ui/language-toggle';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { useLoad } from '@/hooks/use-load';
import { useToday } from '@/hooks/use-today';
import { api, apiFetch } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { authFetch, isSignedIn, useStudent } from '@/lib/auth';
import { localName } from '@/lib/language';
import { buildNotifications, loadReadNotifications, useReadNotifications } from '@/lib/notifications';
import { categoryProgress } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { currentStreak } from '@/lib/streak';
import type { LeaderboardEntry, LeaderboardResponse } from '@/types/features';

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const SHORTCUTS: { title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap; route: Href }[] = [
  { title: 'Category Practice', subtitle: 'Subject-wise MCQs & notes', icon: 'book-outline', route: '/(tabs)' },
  { title: 'Previous Papers', subtitle: 'Timed full exam sets', icon: 'document-text-outline', route: '/(tabs)/previous-year' },
  { title: 'Leaderboard', subtitle: 'See where you rank', icon: 'trophy-outline', route: '/(tabs)/leaderboard' },
  { title: 'Streak Log', subtitle: 'Daily study history', icon: 'flame-outline', route: '/streak' },
];

export default function DashboardScreen() {
  const student = useStudent();
  const { isPremium } = useAccess();
  const { stars, papers, drafts, days, goalMinutes, reminders, language } = useStore();
  const today = useToday();
  const readIds = useReadNotifications();
  const { data: categories, reload } = useLoad('categories', api.categories);
  const [board, setBoard] = useState<LeaderboardResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadReadNotifications();
  }, []);

  const unreadCount = useMemo(
    () =>
      buildNotifications({ days, goalMinutes, reminders, stars, papers, drafts, today }).filter(
        (n) => !readIds.has(n.id),
      ).length,
    [days, goalMinutes, reminders, stars, papers, drafts, today, readIds],
  );

  const loadBoard = useCallback(async () => {
    try {
      let res: LeaderboardResponse;
      if (isSignedIn()) {
        try {
          res = await authFetch<LeaderboardResponse>('/leaderboard?limit=3');
        } catch {
          res = await apiFetch<LeaderboardResponse>('/leaderboard?limit=3');
        }
      } else {
        res = await apiFetch<LeaderboardResponse>('/leaderboard?limit=3');
      }
      setBoard(res);
    } catch {
      // Keep dashboard usable offline.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBoard();
    }, [loadBoard]),
  );

  async function refresh() {
    setRefreshing(true);
    api.forgetLists();
    reload();
    await loadBoard();
    setRefreshing(false);
  }

  const streak = currentStreak(days, today);
  const todayLog = days[today] ?? { seconds: 0, done: false };
  const todayMinutes = Math.floor(todayLog.seconds / 60);
  const goalMet = goalMinutes > 0 && todayMinutes >= goalMinutes;
  const segments = 5;
  const filledSegments = Math.min(segments, Math.round((todayMinutes / Math.max(1, goalMinutes)) * segments));

  const summary = useMemo(() => {
    const rows = (categories ?? []).map((c) => ({ category: c, progress: categoryProgress(c, stars) }));
    const earned = rows.reduce((sum, r) => sum + r.progress.earned, 0);
    const completed = rows.reduce((sum, r) => sum + r.progress.completed, 0);
    const totalStages = rows.reduce((sum, r) => sum + r.progress.total, 0);
    const nextRow = rows.find((r) => r.progress.next);
    return {
      rows,
      earned,
      completed,
      totalStages,
      overallPercent: totalStages > 0 ? Math.round((completed / totalStages) * 100) : 0,
      stagePercent: totalStages > 0 ? Math.round((completed / totalStages) * 100) : 0,
      nextCategory: nextRow ? localName(nextRow.category, language) : null,
      nextPercent: nextRow?.progress.percent ?? 0,
      nextCompleted: nextRow?.progress.completed ?? 0,
      nextTotal: nextRow?.progress.total ?? 0,
      nextStage: nextRow?.progress.next ?? null,
    };
  }, [categories, stars, language]);

  const papersDone = Object.keys(papers).length;
  const studentName = student?.name?.trim() || 'Student';
  const topUnits = summary.rows.slice(0, 5);
  const topBoard = board?.top ?? [];
  const meInTop = topBoard.some((e) => e.isMe);

  const startNext = () => {
    if (summary.nextStage) {
      router.push({
        pathname: '/stage/[topicId]/[stage]',
        params: { topicId: summary.nextStage.topicId, stage: summary.nextStage.stage },
      });
    } else {
      router.push('/(tabs)');
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {/* 1. Pinned deep-navy Group 4 header — greeting, actions, streak & daily goal */}
      <LinearGradient
        colors={['#0D4C80', UI.accent, '#011C34']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroPanel}
      >
        <View style={styles.heroGlow} pointerEvents="none" />
        <SafeAreaView edges={['top']} style={styles.heroInner}>
          <View style={styles.topRow}>
            <View style={styles.flex}>
              <Text style={styles.greeting}>{greetingFor(new Date().getHours())}</Text>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {studentName}
                </Text>
                {isPremium ? (
                  <View style={styles.proPill}>
                    <Text style={styles.proPillText}>PRO</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={styles.topActions}>
              <LanguageToggle />
              <Pressable
                onPress={() => router.push('/notifications')}
                style={({ pressed }) => [styles.bellBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              >
                <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
                {unreadCount > 0 ? (
                  <View style={styles.bellBadge}>
                    <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Pressable
              onPress={() => router.push('/streak')}
              style={({ pressed }) => [styles.streakPill, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${streak} day streak`}
            >
              <Ionicons name="flame" size={16} color={streak > 0 ? '#FF8A4C' : 'rgba(255,255,255,0.45)'} />
              <Text style={styles.streakValue}>{streak}</Text>
              <Text style={styles.streakLabel}>day streak</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/streak')}
              style={({ pressed }) => [styles.goalCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Today's goal: ${todayMinutes} of ${goalMinutes} minutes`}
            >
              <View style={styles.goalHead}>
                <Text style={[styles.goalLabel, goalMet && { color: '#4ADE80', fontWeight: '700' }]}>
                  {goalMet ? 'Daily goal met' : "Today's goal"}
                </Text>
                <Text style={styles.goalValue}>
                  {todayMinutes}/{goalMinutes} <Text style={styles.goalUnit}>min</Text>
                </Text>
              </View>
              <View style={styles.segments}>
                {Array.from({ length: segments }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.segment,
                      i < filledSegments && { backgroundColor: goalMet ? '#4ADE80' : UI.flame },
                    ]}
                  />
                ))}
              </View>
            </Pressable>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* Scrollable dashboard sections */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={UI.accent} colors={[UI.accent]} />}
      >
        {/* 2. Continue learning card */}
        <Pressable
          onPress={startNext}
          style={({ pressed }) => [styles.section, pressed && { opacity: 0.92 }]}
          accessibilityRole="button"
        >
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.eyebrow}>
                {summary.nextStage ? `Continue · Stage ${summary.nextStage.stage}` : 'Continue learning'}
              </Text>
              <Text style={styles.percent}>{summary.nextPercent}%</Text>
            </View>
            <Text style={styles.resumeTitle} numberOfLines={2}>
              {summary.nextCategory ?? 'Pick a unit and start practicing'}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(summary.nextPercent, 2)}%` }]} />
            </View>
            <Text style={styles.progressLabel}>
              {summary.nextTotal > 0
                ? `${summary.nextCompleted} of ${summary.nextTotal} stages completed`
                : `${summary.overallPercent}% overall syllabus covered`}
            </Text>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>{summary.nextCompleted > 0 ? 'Resume' : 'Start'}</Text>
              <Ionicons name="arrow-forward" size={14} color={UI.bg} />
            </View>
          </View>
        </Pressable>

        {/* 3. Leaderboard preview */}
        <View style={styles.section}>
          <SectionHeader
            subtitle="From full paper tests"
            title="Leaderboard"
            actionLabel={topBoard.length > 0 ? 'View all' : undefined}
            onAction={() => router.push('/(tabs)/leaderboard')}
          />
          <View style={styles.listCard}>
            {topBoard.length === 0 ? (
              <View style={styles.emptyRow}>
                <Ionicons name="trophy-outline" size={18} color={UI.grey} />
                <Text style={styles.emptyText}>
                  No rankings yet. Complete a previous-year paper to get on the board.
                </Text>
              </View>
            ) : (
              <>
                {topBoard.map((entry, idx) => (
                  <LeaderboardRow key={entry.userId} entry={entry} first={idx === 0} />
                ))}
                {board?.me && !meInTop && (
                  <>
                    <View style={styles.gapRow}>
                      <Text style={styles.gapText}>···</Text>
                    </View>
                    <LeaderboardRow entry={board.me} first />
                  </>
                )}
              </>
            )}
            {topBoard.length > 0 && !board?.me && (
              <Pressable onPress={() => router.push('/(tabs)/previous-year')} style={styles.cardFooter} accessibilityRole="button">
                <Text style={styles.footerLink}>Take a paper test to get ranked</Text>
                <Ionicons name="arrow-forward" size={13} color={UI.accent} />
              </Pressable>
            )}
            {board?.me && (
              <View style={styles.cardFooter}>
                <Text style={styles.footerMuted}>
                  You&apos;re #{board.me.rank} of {board.totalRanked}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* 4. Your progress (2x2 clean grid) */}
        <View style={styles.section}>
          <SectionHeader title="Your progress" />
          <View style={styles.statsGrid}>
            <StatCell
              label="Stages done"
              value={`${summary.completed}/${summary.totalStages}`}
              percent={summary.stagePercent}
              index={0}
            />
            <StatCell label="Stars earned" value={summary.earned.toLocaleString()} index={1} />
            <StatCell label="Syllabus covered" value={`${summary.overallPercent}%`} percent={summary.overallPercent} index={2} />
            <StatCell label="Papers taken" value={String(papersDone)} index={3} />
          </View>
        </View>

        {/* 5. Shortcuts (2x2 clean tiles) */}
        <View style={styles.section}>
          <SectionHeader title="Shortcuts" />
          <View style={styles.shortcutGrid}>
            {SHORTCUTS.map((item) => (
              <Pressable
                key={item.title}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
                accessibilityRole="button"
                accessibilityLabel={item.title}
              >
                <View style={styles.tileIcon}>
                  <Ionicons name={item.icon} size={18} color={UI.accent} />
                </View>
                <Text style={styles.tileTitle}>{item.title}</Text>
                <Text style={styles.tileSub}>{item.subtitle}</Text>
                <Ionicons name="arrow-forward" size={14} color={UI.greyLight} style={styles.tileArrow} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* 6. Syllabus units */}
        {topUnits.length > 0 && (
          <View style={styles.sectionLast}>
            <SectionHeader
              title="Syllabus units"
              actionLabel="View all"
              onAction={() => router.push('/(tabs)')}
            />
            <View style={styles.listCard}>
              {topUnits.map(({ category, progress }, idx) => (
                <Pressable
                  key={category.id}
                  onPress={() => router.push({ pathname: '/category/[id]', params: { id: category.id } })}
                  style={[styles.unitRow, idx > 0 && styles.rowBorder]}
                  accessibilityRole="button"
                >
                  <View style={styles.flex}>
                    <Text style={styles.unitName} numberOfLines={1}>
                      {localName(category, language)}
                    </Text>
                    <View style={styles.unitBarRow}>
                      <View style={styles.unitTrack}>
                        <View style={[styles.unitFill, { width: `${progress.percent}%` }]} />
                      </View>
                      <Text style={styles.unitCount}>
                        {progress.completed}/{progress.total}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={UI.greyLight} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.secHead}>
      <View style={styles.flex}>
        <Text style={styles.secTitle}>{title}</Text>
        {subtitle ? <Text style={styles.secSub}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={styles.secAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function StatCell({ label, value, percent, index }: { label: string; value: string; percent?: number; index: number }) {
  return (
    <View
      style={[
        styles.statCell,
        index % 2 === 1 && styles.statRight,
        index >= 2 && styles.statBottom,
      ]}
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      {percent !== undefined ? (
        <View style={styles.statTrack}>
          <View style={[styles.statFill, { width: `${Math.min(Math.max(percent, 0), 100)}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

function LeaderboardRow({ entry, first }: { entry: LeaderboardEntry; first?: boolean }) {
  const isTop3 = entry.rank <= 3;
  return (
    <View
      style={[styles.lbRow, !first && styles.rowBorder, entry.isMe && styles.lbRowMe]}
      accessibilityLabel={`Rank ${entry.rank}, ${entry.isMe ? 'you' : entry.name}, ${entry.scorePercent}%`}
    >
      <View style={[styles.rankDisc, isTop3 && { backgroundColor: UI.accent }]}>
        <Text style={[styles.rankText, isTop3 && { color: UI.bg }]}>{entry.rank}</Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.lbName} numberOfLines={1}>
          {entry.name}
          {entry.isMe ? <Text style={styles.youTag}> (You)</Text> : null}
        </Text>
        <Text style={styles.lbMeta}>
          {entry.papersAttempted} {entry.papersAttempted === 1 ? 'paper' : 'papers'}
        </Text>
      </View>
      <Text style={styles.lbScore}>{entry.scorePercent}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  // Pinned deep-navy Group 4 hero panel
  heroPanel: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    right: -40,
    top: -45,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(225,78,5,0.2)',
  },
  heroInner: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: UI.flame,
    borderWidth: 1.5,
    borderColor: UI.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: { fontSize: 9.5, fontWeight: '800', color: UI.bg },
  greeting: { fontSize: 13.5, color: 'rgba(255,255,255,0.78)' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 1 },
  name: { fontSize: 25, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4, flexShrink: 1 },
  proPill: {
    backgroundColor: '#F5B82E',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  proPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#012240',
    letterSpacing: 0.7,
  },

  metaRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginTop: 16 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  streakValue: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  streakLabel: { fontSize: 12, color: 'rgba(255,255,255,0.78)' },

  goalCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 },
  goalLabel: { fontSize: 12, color: 'rgba(255,255,255,0.78)' },
  goalValue: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  goalUnit: { fontSize: 11.5, fontWeight: '400', color: 'rgba(255,255,255,0.72)' },
  segments: { flexDirection: 'row', gap: 4, marginTop: 8 },
  segment: { flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 2 },

  // Scroll content
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  section: { marginBottom: 26 },
  sectionLast: { marginBottom: 8 },

  // Section header
  secHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  secTitle: { fontSize: 17, fontWeight: '800', color: UI.text, letterSpacing: -0.2 },
  secSub: { fontSize: 12.5, color: UI.grey, marginTop: 2 },
  secAction: { fontSize: 13, fontWeight: '700', color: UI.accent },

  // Continue learning card
  card: {
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 16,
    backgroundColor: UI.bg,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 13, color: UI.grey },
  percent: { fontSize: 13, fontWeight: '700', color: UI.text, fontVariant: ['tabular-nums'] },
  resumeTitle: { fontSize: 17, fontWeight: '700', color: UI.text, marginTop: 6, lineHeight: 23 },
  track: { height: 6, backgroundColor: UI.border, borderRadius: 3, marginTop: 14, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: UI.accent, borderRadius: 3 },
  progressLabel: { fontSize: 13, color: UI.grey, marginTop: 8 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: UI.accent,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: UI.radius,
    marginTop: 14,
  },
  ctaText: { fontSize: 14, fontWeight: '700', color: UI.bg },

  // List card (Leaderboard & Syllabus)
  listCard: {
    backgroundColor: UI.bg,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    overflow: 'hidden',
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: UI.border },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  emptyText: { flex: 1, fontSize: 13, color: UI.grey, lineHeight: 19 },

  lbRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  lbRowMe: { backgroundColor: UI.accentSoft },
  rankDisc: { width: 28, height: 28, borderRadius: 14, backgroundColor: UI.subtle, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 12, fontWeight: '700', color: UI.grey, fontVariant: ['tabular-nums'] },
  lbName: { fontSize: 14, fontWeight: '700', color: UI.text },
  youTag: { color: UI.accent, fontWeight: '700' },
  lbMeta: { fontSize: 11.5, color: UI.grey, marginTop: 2 },
  lbScore: { fontSize: 15, fontWeight: '800', color: UI.text, fontVariant: ['tabular-nums'] },
  gapRow: { alignItems: 'center', borderTopWidth: 1, borderTopColor: UI.border, paddingVertical: 2 },
  gapText: { color: UI.grey, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: UI.border,
    paddingVertical: 11,
    backgroundColor: UI.subtle,
  },
  footerLink: { fontSize: 12.5, fontWeight: '700', color: UI.accent },
  footerMuted: { fontSize: 12, fontWeight: '600', color: UI.grey },

  // 2x2 Stats grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: UI.bg,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
  },
  statCell: { width: '50%', paddingVertical: 14, paddingHorizontal: 16 },
  statRight: { borderLeftWidth: 1, borderLeftColor: UI.border },
  statBottom: { borderTopWidth: 1, borderTopColor: UI.border },
  statLabel: { fontSize: 13, color: UI.grey },
  statValue: { fontSize: 22, fontWeight: '800', color: UI.text, marginTop: 4, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  statTrack: { height: 4, borderRadius: 2, backgroundColor: UI.border, marginTop: 8, overflow: 'hidden' },
  statFill: { height: '100%', borderRadius: 2, backgroundColor: UI.accent },

  // 2x2 Shortcuts grid
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    backgroundColor: UI.bg,
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 14,
  },
  tilePressed: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: UI.radius,
    backgroundColor: UI.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  tileTitle: { fontSize: 14.5, fontWeight: '700', color: UI.text, paddingRight: 16 },
  tileSub: { fontSize: 12, color: UI.grey, marginTop: 3, lineHeight: 16 },
  tileArrow: { position: 'absolute', top: 14, right: 14 },

  // Syllabus unit rows
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  unitName: { fontSize: 14.5, fontWeight: '700', color: UI.text },
  unitBarRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  unitTrack: { flex: 1, height: 4, backgroundColor: UI.border, borderRadius: 2, overflow: 'hidden' },
  unitFill: { height: '100%', backgroundColor: UI.accent, borderRadius: 2 },
  unitCount: { fontSize: 12, fontWeight: '600', color: UI.grey, minWidth: 46, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
