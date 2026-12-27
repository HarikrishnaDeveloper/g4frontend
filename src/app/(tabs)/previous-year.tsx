import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PaperArcCarousel } from '@/components/papers/paper-arc-carousel';
import { FilterTabs } from '@/components/practice/filter-tabs';
import { EmptyState, LoadState } from '@/components/ui/load-state';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';

type Filter = 'all' | 'General Tamil' | 'General Studies' | 'General English';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'General Tamil', label: 'Tamil' },
  { key: 'General Studies', label: 'Studies' },
  { key: 'General English', label: 'English' },
];

export default function PreviousYearScreen() {
  const { data, error, reload } = useLoad('papers', api.papers);
  const { papers: best, drafts } = useStore();
  const [filter, setFilter] = useState<Filter>('all');

  if (!data) return <LoadState error={error} onRetry={reload} />;

  const refresh = () => {
    api.forgetLists();
    reload();
  };
  const shown = data
    .filter((p) => filter === 'all' || p.subject === filter)
    .map((p) => ({ ...p, best: best[p.id]?.correct ?? null, inProgress: !!drafts[p.id] }));

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <Text style={styles.title}>Previous Year</Text>
        <Text style={styles.sub}>
          {data.length} real TNPSC Group 4 papers · {data.reduce((n, p) => n + p.questionCount, 0).toLocaleString()} questions
        </Text>
      </SafeAreaView>
      <FilterTabs tabs={FILTERS} value={filter} onChange={setFilter} />
      {shown.length === 0 ? (
        <EmptyState onRetry={refresh}>No papers here yet. Please check back soon.</EmptyState>
      ) : (
        <PaperArcCarousel key={filter} papers={shown} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  header: { paddingHorizontal: 22, paddingTop: 12 },
  title: { fontSize: 28, fontWeight: '700', color: UI.text, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: UI.grey, marginTop: 3 },
});
