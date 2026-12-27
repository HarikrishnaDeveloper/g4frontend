import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/account-button';
import { FilterTabs } from '@/components/practice/filter-tabs';
import { SubjectCarousel } from '@/components/practice/subject-carousel';
import { StreakStrip } from '@/components/streak-strip';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { EmptyState, LoadState } from '@/components/ui/load-state';
import { Text } from '@/components/ui/text';
import { categoryIcon, shortName } from '@/constants/categories';
import { UI } from '@/constants/ui';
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
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Practice</Text>
          <Text style={styles.sub}>
            {questions.toLocaleString()} questions · {earned} ★
          </Text>
        </View>
        <LanguageToggle />
        <AccountButton />
      </SafeAreaView>
      <StreakStrip />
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingTop: 12 },
  title: { fontSize: 28, fontWeight: '700', color: UI.text, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: UI.grey, marginTop: 3 },
});
