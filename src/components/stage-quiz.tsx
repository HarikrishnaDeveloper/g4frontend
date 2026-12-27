import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Explanation } from '@/components/explanation';
import { QuestionCard } from '@/components/question-card';
import { ReviewList } from '@/components/review-list';
import { StageComplete } from '@/components/stage-complete';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useGutter } from '@/hooks/use-gutter';
import { useStudyTime } from '@/hooks/use-study-time';
import { localName } from '@/lib/language';
import { starsFor } from '@/lib/progress';
import { playSound } from '@/lib/sounds';
import { saveStage, stageKey, useStore, type Answers } from '@/lib/store';
import type { Letter, StageDetail } from '@/types/api';

const LEVEL = { EASY: 'Easy', MEDIUM: 'Medium', HARD: 'Hard' } as const;

export function StageQuiz({ detail }: { detail: StageDetail }) {
  const insets = useSafeAreaInsets();
  const gutter = useGutter(20);
  useStudyTime();
  const { language, stars: saved } = useStore();
  const { questions } = detail;

  const [phase, setPhase] = useState<'quiz' | 'done' | 'review'>('quiz');
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Letter | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Android's back button asks before throwing the stage away.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'review') setPhase('done');
      else if (phase === 'quiz') setLeaving(true);
      else return false;
      return true;
    });
    return () => subscription.remove();
  }, [phase]);

  const question = questions[index];
  const correct = questions.filter((q) => answers[q.id] === q.answer).length;
  const stars = starsFor(correct, questions.length);
  const name = localName(detail, language);

  function check(letter: Letter | null) {
    if (checked) return;
    if (letter) {
      setAnswers((a) => ({ ...a, [question.id]: letter }));
      playSound(letter === question.answer ? 'correct' : 'wrong');
    }
    setPicked(letter);
    setChecked(true);
  }

  function next() {
    if (index < questions.length - 1) {
      setIndex(index + 1);
      setPicked(null);
      setChecked(false);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    playSound('submit');
    saveStage(detail.id, detail.stage, stars);
    setElapsed(Math.round((Date.now() - startedAt) / 1000));
    setPhase('done');
  }

  function retry() {
    setAnswers({});
    setIndex(0);
    setPicked(null);
    setChecked(false);
    setStartedAt(Date.now());
    setPhase('quiz');
  }

  if (phase === 'review') {
    return (
      <ReviewList
        title={`Stage ${detail.stage} answers`}
        items={questions.map((q, i) => ({
          id: q.id,
          number: i + 1,
          question: q,
          accepted: [q.answer],
          selected: answers[q.id] ?? null,
          footer: <Explanation question={q} language={language} />,
        }))}
        onClose={() => setPhase('done')}
      />
    );
  }

  if (phase === 'done') {
    const cleared = stars > 0 || (saved[stageKey(detail.id, detail.stage)] ?? 0) > 0;
    const hasNext = cleared && detail.stage < detail.stageCount;
    return (
      <StageComplete
        stars={stars}
        correct={correct}
        total={questions.length}
        stageNumber={detail.stage}
        topicName={name}
        elapsedSeconds={elapsed}
        onNext={
          hasNext
            ? () =>
                router.replace({
                  pathname: '/stage/[topicId]/[stage]',
                  params: { topicId: detail.id, stage: detail.stage + 1 },
                })
            : null
        }
        onRetry={retry}
        onBack={() => router.back()}
        onReview={() => setPhase('review')}
        bottomInset={insets.bottom}
      />
    );
  }

  const right = picked === question.answer;
  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={[styles.header, gutter]}>
        <View style={styles.topRow}>
          <Pressable onPress={() => setLeaving(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Leave stage">
            <Ionicons name="close" size={24} color={UI.grey} />
          </Pressable>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }]} />
          </View>
          <LanguageToggle />
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.tag} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta}>
            Stage {detail.stage} · {LEVEL[question.difficulty]} · {index + 1}/{questions.length}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={[styles.body, gutter]} showsVerticalScrollIndicator={false}>
        <QuestionCard
          question={question}
          language={language}
          selected={picked}
          accepted={checked ? [question.answer] : null}
          onSelect={checked ? undefined : setPicked}
        />
        {checked && <Explanation question={question} language={language} />}
      </ScrollView>

      {checked ? (
        <View style={[styles.footer, gutter, { paddingBottom: 16 + insets.bottom, backgroundColor: right ? UI.greenSoft : UI.redSoft }]}>
          <Text style={[styles.verdict, { color: right ? UI.green : UI.red }]} accessibilityLiveRegion="polite">
            {right ? 'Correct!' : picked ? `Not quite. The answer is ${question.answer}.` : `Skipped. The answer is ${question.answer}.`}
          </Text>
          <Button label={index === questions.length - 1 ? 'Finish' : 'Continue'} onPress={next} />
        </View>
      ) : (
        <View style={[styles.footer, gutter, { paddingBottom: 16 + insets.bottom }]}>
          <Pressable onPress={() => check(null)} hitSlop={8} style={{ alignSelf: 'center' }} accessibilityRole="button">
            <Text style={styles.skip}>Skip this question</Text>
          </Pressable>
          <Button label="Check answer" onPress={() => check(picked)} disabled={!picked} />
        </View>
      )}

      <Confirm
        visible={leaving}
        title="Leave this stage?"
        cancelLabel="Keep going"
        confirmLabel="Leave"
        confirmVariant="danger"
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          router.back();
        }}>
        Your answers in this stage will be lost. Stars you already earned are safe.
      </Confirm>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  header: { paddingTop: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { flex: 1, height: 9, borderRadius: 5, backgroundColor: UI.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: UI.accent },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14 },
  tag: { flexShrink: 1, fontSize: 12, fontWeight: '700', color: UI.accent, backgroundColor: UI.accentSoft, paddingVertical: 5, paddingHorizontal: 10, borderRadius: UI.radius, overflow: 'hidden' },
  meta: { flexShrink: 0, fontSize: 12, fontWeight: '600', color: UI.grey },
  body: { paddingTop: 20, paddingBottom: 24 },
  footer: { paddingTop: 12, gap: 12, borderTopWidth: 1, borderTopColor: UI.border },
  skip: { fontSize: 13.5, fontWeight: '600', color: UI.grey },
  verdict: { fontSize: 15.5, fontWeight: '700' },
});
