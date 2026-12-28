import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterTabs } from '@/components/practice/filter-tabs';
import { SubjectCarousel } from '@/components/practice/subject-carousel';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { EmptyState, LoadState } from '@/components/ui/load-state';
import { Text } from '@/components/ui/text';
import { categoryIcon, shortName } from '@/constants/categories';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import { categoryProgress } from '@/lib/progress';
import { playSound } from '@/lib/sounds';
import { useStore } from '@/lib/store';

type Filter = 'General Tamil' | 'General Studies' | 'Aptitude & Reasoning' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'General Tamil', label: 'Tamil' },
  { key: 'General Studies', label: 'Studies' },
  { key: 'Aptitude & Reasoning', label: 'Aptitude' },
];

export default function PracticeScreen() {
  const { data, error, reload } = useLoad('categories', api.categories);
  const { stars, language } = useStore();
  const [filter, setFilter] = useState<Filter>('all');

  const rows = useMemo(
    () => (data ?? []).map((category) => ({ category, progress: categoryProgress(category, stars) })),
    [data, stars]
  );

  if (!data) return <LoadState error={error} onRetry={reload} />;

  const questions = rows.reduce((sum, r) => sum + r.progress.questions, 0);
  const earned = rows.reduce((sum, r) => sum + r.progress.earned, 0);
  const completedStages = rows.reduce((sum, r) => sum + r.progress.completed, 0);
  const totalStages = rows.reduce((sum, r) => sum + r.progress.total, 0);

  const cards = rows
    .filter((r) => filter === 'all' || r.category.subject === filter)
    .map(({ category, progress }) => ({
      id: category.id,
      name: shortName(category, language),
      icon: categoryIcon(category.id),
      tamil: language === 'ta',
      questionCount: progress.questions,
      completedStages: progress.completed,
      totalStages: progress.total,
      stars: progress.earned,
      progress: progress.percent,
    }));

  const refresh = () => {
    api.forgetLists();
    reload();
  };
  const open = (id: string) => {
    playSound('open');
    router.push({ pathname: '/category/[id]', params: { id } });
  };
  const playNext = (id: string) => {
    const next = rows.find((r) => r.category.id === id)?.progress.next;
    if (!next) return open(id);
    playSound('open');
    router.push({ pathname: '/stage/[topicId]/[stage]', params: { topicId: next.topicId, stage: next.stage } });
  };

  return (
    <View style={styles.screen}>
      {/* Matching soft-navy rounded hero header */}
      <SafeAreaView edges={['top']} style={styles.heroHeader}>
        <View style={styles.heroInner}>
          <View style={styles.topRow}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Practice</Text>
              <Text style={styles.sub} numberOfLines={1}>
                {questions.toLocaleString()} questions · {completedStages}/{totalStages} stages
              </Text>
            </View>
            <LanguageToggle />
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statPill} accessible accessibilityLabel={`${earned} stars earned`}>
              <View style={styles.starIconWrap}>
                <Ionicons name="star" size={12} color="#FFFFFF" />
              </View>
              <Text style={styles.statText}>{earned.toLocaleString()} Stars</Text>
            </View>
            <View style={styles.statPillMuted}>
              <Ionicons name="layers-outline" size={14} color={UI.accent} />
              <Text style={styles.statTextMuted}>{rows.length} Units</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>

      <FilterTabs tabs={FILTERS} value={filter} onChange={setFilter} />
      {cards.length === 0 ? (
        <EmptyState onRetry={refresh}>No questions here yet. Please check back soon.</EmptyState>
      ) : (
        // Remount on filter so the carousel starts at the first match.
        <SubjectCarousel key={filter} subjects={cards} onOpen={open} onContinue={playNext} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  heroHeader: {
    backgroundColor: UI.accentSoft,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 1,
    borderColor: '#DCE6F0',
  },
  heroInner: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleBlock: { flex: 1, minWidth: 0 },
  title: { fontSize: 28, fontWeight: '800', color: UI.text, letterSpacing: -0.5 },
  sub: { fontSize: 13, fontWeight: '500', color: UI.grey, marginTop: 2 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FFF7E0',
    borderWidth: 1,
    borderColor: '#F5C443',
  },
  starIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E59F00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statText: { fontSize: 12.5, fontWeight: '800', color: '#7A5200', fontVariant: ['tabular-nums'] },
  statPillMuted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: UI.bg,
    borderWidth: 1,
    borderColor: UI.border,
  },
  statTextMuted: { fontSize: 12.5, fontWeight: '700', color: UI.accent },
});
