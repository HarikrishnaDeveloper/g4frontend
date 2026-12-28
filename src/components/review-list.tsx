import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterTabs } from '@/components/practice/filter-tabs';
import { QuestionCard } from '@/components/question-card';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useGutter } from '@/hooks/use-gutter';
import { useStore } from '@/lib/store';
import type { Letter, PaperQuestion, PracticeQuestion } from '@/types/api';

export type ReviewItem = {
  id: string;
  number: number;
  question: PracticeQuestion | PaperQuestion;
  accepted: Letter[];
  selected: Letter | null;
  footer?: ReactNode;
};

type Filter = 'all' | 'wrong' | 'skipped';

function resultOf(item: ReviewItem) {
  if (!item.selected) return 'skipped';
  return item.accepted.includes(item.selected) ? 'right' : 'wrong';
}

const RESULT = {
  right: { label: 'Correct', color: UI.green },
  wrong: { label: 'Wrong', color: UI.red },
  skipped: { label: 'Skipped', color: UI.grey },
} as const;

export function ReviewList({
  title,
  items,
  forceTamil = false,
  onClose,
}: {
  title: string;
  items: ReviewItem[];
  forceTamil?: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const gutter = useGutter(20);
  const { language } = useStore();
  const displayLang = forceTamil ? 'ta' : language;
  const [filter, setFilter] = useState<Filter>('all');
  const shown = useMemo(() => items.filter((i) => filter === 'all' || resultOf(i) === filter), [items, filter]);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={[styles.header, gutter]}>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {!forceTamil && <LanguageToggle />}
      </SafeAreaView>
      <FilterTabs
        tabs={[
          { key: 'all', label: 'All' },
          { key: 'wrong', label: 'Wrong' },
          { key: 'skipped', label: 'Skipped' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      <FlatList
        data={shown}
        keyExtractor={(i) => i.id}
        initialNumToRender={4}
        contentContainerStyle={[gutter, { paddingTop: 20, paddingBottom: 32 + insets.bottom }]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={styles.empty}>Nothing here. Well done!</Text>}
        renderItem={({ item }) => {
          const result = RESULT[resultOf(item)];
          return (
            <View>
              <Text style={styles.number}>
                Question {item.number} · <Text style={{ color: result.color }}>{result.label}</Text>
              </Text>
              <QuestionCard
                question={item.question}
                language={displayLang}
                forceTamil={forceTamil}
                selected={item.selected}
                accepted={item.accepted}
              />
              {item.footer}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  title: { flex: 1, fontSize: 19, fontWeight: '700', color: UI.text },
  number: { fontSize: 13, fontWeight: '700', color: UI.grey, marginBottom: 10 },
  separator: { height: 1, backgroundColor: UI.border, marginVertical: 26 },
  empty: { fontSize: 15, color: UI.grey, textAlign: 'center', marginTop: 40 },
});
