import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { LoadState } from '@/components/ui/load-state';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { MARKS_PER_QUESTION, SECONDS_PER_QUESTION, formatMarks } from '@/constants/exam';
import { UI } from '@/constants/ui';
import { useGutter } from '@/hooks/use-gutter';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import { canOpenPaper, useAccess } from '@/lib/access';
import { playSound } from '@/lib/sounds';
import { saveDraft, useStore, type TestMode } from '@/lib/store';

const MODES: { key: TestMode; title: string; icon: keyof typeof Ionicons.glyphMap; points: string[] }[] = [
  { key: 'exam', title: 'Exam mode', icon: 'timer-outline', points: ['Timed like the real paper', 'Answers after you submit'] },
  { key: 'practice', title: 'Practice mode', icon: 'school-outline', points: ['No timer', 'See each answer right away'] },
];

export default function PaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: paper, error, reload } = useLoad(id, () => api.paper(id));
  const { drafts, papers } = useStore();
  const { isPremium } = useAccess();
  const [mode, setMode] = useState<TestMode>('exam');
  const gutter = useGutter(22);
  const [restarting, setRestarting] = useState(false);

  if (!paper) return <LoadState error={error} onRetry={reload} onBack={() => router.back()} />;

  const draft = drafts[paper.id];
  const best = papers[paper.id];
  const minutes = Math.round((paper.questionCount * SECONDS_PER_QUESTION) / 60);
  const topics = [...paper.questions.reduce((m, q) => m.set(q.topic, (m.get(q.topic) ?? 0) + 1), new Map<string, number>())];

  const locked = !canOpenPaper(paper.id, papers, isPremium);

  const open = () => {
    if (locked) {
      playSound('open');
      router.push('/pricing');
      return;
    }
    playSound('open');
    router.push({ pathname: '/test/[id]', params: { id: paper.id } });
  };
  const start = () => {
    if (locked) {
      playSound('open');
      router.push('/pricing');
      return;
    }
    const now = Date.now();
    saveDraft(paper.id, {
      mode,
      answers: {},
      marked: [],
      index: 0,
      startedAt: now,
      deadline: mode === 'exam' ? now + paper.questionCount * SECONDS_PER_QUESTION * 1000 : null,
    });
    open();
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={[styles.hero, gutter]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.eyebrow}>TNPSC Group 4 · {paper.examDate}</Text>
        <Text style={styles.title}>
          {paper.year} {paper.subject}
        </Text>
        <View style={styles.facts}>
          {[`${paper.questionCount} questions`, `${minutes} min`, `${formatMarks(paper.questionCount * MARKS_PER_QUESTION)} marks`].map((f) => (
            <Text key={f} style={styles.fact}>
              {f}
            </Text>
          ))}
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={[styles.body, gutter]} showsVerticalScrollIndicator={false}>
        {!paper.finalKey && (
          <Text style={styles.notice}>
            Answers here come from TNPSC’s first key. The final key for this paper is not available, so a few may differ.
          </Text>
        )}
        {best && (
          <Text style={styles.best}>
            Best score {best.correct}/{best.total} · {best.attempts} {best.attempts === 1 ? 'attempt' : 'attempts'}
          </Text>
        )}

        {draft && (
          <View style={styles.resume}>
            <Text style={styles.resumeTitle}>
              You have {draft.mode === 'exam' ? 'an exam' : 'a practice run'} in progress
            </Text>
            <Text style={styles.resumeSub}>
              {Object.keys(draft.answers).length} of {paper.questionCount} answered
              {draft.mode === 'exam' ? '. The timer is still running.' : ''}
            </Text>
            <Button label="Resume" onPress={open} style={{ marginTop: 12 }} />
          </View>
        )}

        <Text style={styles.section}>{draft ? 'Or start again' : 'Choose how to attempt'}</Text>
        <View style={styles.modes} accessibilityRole="radiogroup">
          {MODES.map((m) => {
            const active = m.key === mode;
            return (
              <Pressable
                key={m.key}
                onPress={() => setMode(m.key)}
                style={[styles.mode, active && styles.modeActive]}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}>
                <Ionicons name={m.icon} size={20} color={active ? UI.accent : UI.grey} />
                <Text style={[styles.modeTitle, active && { color: UI.accent }]}>{m.title}</Text>
                {m.points.map((p) => (
                  <Text key={p} style={styles.modePoint}>
                    {p}
                  </Text>
                ))}
              </Pressable>
            );
          })}
        </View>
        <Button
          label={locked ? 'Unlock with Pro Pass' : draft ? 'Start again' : 'Start paper'}
          variant={draft && !locked ? 'secondary' : 'primary'}
          onPress={() => (locked ? router.push('/pricing') : draft ? setRestarting(true) : start())}
          style={{ marginTop: 14 }}
        />

        <Text style={styles.section}>What this paper covers</Text>
        {topics
          .sort((a, b) => b[1] - a[1])
          .map(([topic, count]) => (
            <View key={topic} style={styles.topic}>
              <Text style={styles.topicName}>{topic}</Text>
              <Text style={styles.topicCount}>{count}</Text>
            </View>
          ))}
      </ScrollView>

      <Confirm
        visible={restarting}
        title="Start again?"
        cancelLabel="Cancel"
        confirmLabel="Start again"
        confirmVariant="danger"
        onCancel={() => setRestarting(false)}
        onConfirm={() => {
          setRestarting(false);
          start();
        }}>
        The answers in your unfinished attempt will be lost.
      </Confirm>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  hero: { paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: UI.border },
  back: { width: 36, height: 36, marginLeft: -8, marginTop: 6, marginBottom: 8, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 13, color: UI.grey },
  title: { fontSize: 25, fontWeight: '700', color: UI.text, letterSpacing: -0.4, marginTop: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  fact: { fontSize: 13, color: UI.grey, borderWidth: 1, borderColor: UI.border, borderRadius: UI.radius, paddingVertical: 6, paddingHorizontal: 10 },
  body: { paddingTop: 22, paddingBottom: 40 },
  notice: { fontSize: 13.5, lineHeight: 20, color: UI.text, backgroundColor: UI.subtle, borderRadius: UI.radius, padding: 12, marginBottom: 14, overflow: 'hidden' },
  best: { fontSize: 14, fontWeight: '700', color: UI.accent },
  resume: { backgroundColor: UI.accentSoft, borderRadius: UI.radius, padding: 16, marginTop: 14 },
  resumeTitle: { fontSize: 15, fontWeight: '700', color: UI.text },
  resumeSub: { fontSize: 13, color: UI.grey, marginTop: 3 },
  section: { fontSize: 14, fontWeight: '700', color: UI.text, marginTop: 22, marginBottom: 10 },
  modes: { flexDirection: 'row', gap: 10 },
  mode: { flex: 1, borderWidth: 2, borderColor: UI.border, borderRadius: UI.radius, padding: 13, gap: 4 },
  modeActive: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  modeTitle: { fontSize: 14.5, fontWeight: '700', color: UI.text, marginTop: 4 },
  modePoint: { fontSize: 12.5, lineHeight: 17, color: UI.grey },
  topic: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: UI.border },
  topicName: { flex: 1, fontSize: 14, lineHeight: 20, color: UI.text },
  topicCount: { fontSize: 14, fontWeight: '700', color: UI.accent, fontVariant: ['tabular-nums'] },
});
