import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { canOpenStage, useAccess } from '@/lib/access';
import { effectiveQuestionLanguage, isTamilSubject, localName } from '@/lib/language';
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
  const { isPremium, freeStageLimit } = useAccess();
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
  const forceTamil =
    isTamilSubject(detail.category?.id) ||
    isTamilSubject(detail.category?.nameEn) ||
    isTamilSubject(detail.id);
  const displayLang = effectiveQuestionLanguage(language, forceTamil);
  const correct = questions.filter((q) => answers[q.id] === q.answer).length;
  const stars = starsFor(correct, questions.length);
  const name = localName(detail, displayLang);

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
        forceTamil={forceTamil}
        items={questions.map((q, i) => ({
          id: q.id,
          number: i + 1,
          question: q,
          accepted: [q.answer],
          selected: answers[q.id] ?? null,
          footer: <Explanation question={q} language={displayLang} forceTamil={forceTamil} />,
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
            ? () => {
                const nextStage = detail.stage + 1;
                if (!canOpenStage(detail.id, nextStage, saved, isPremium, freeStageLimit)) {
                  router.replace('/pricing');
                  return;
                }
                router.replace({
                  pathname: '/stage/[topicId]/[stage]',
                  params: { topicId: detail.id, stage: nextStage },
                });
              }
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
  const segmented = questions.length <= 16;
  const progressPct = ((index + (checked ? 1 : 0)) / questions.length) * 100;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.headerPanel}>
        <SafeAreaView edges={['top']} style={[styles.header, gutter]}>
          <View style={styles.topRow}>
            <Pressable
              onPress={() => setLeaving(true)}
              style={styles.closeBtn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Leave stage"
            >
              <Ionicons name="close" size={20} color={UI.bg} />
            </Pressable>

            <View style={styles.stageIdentity}>
              <Text style={styles.stageEyebrow}>STAGE {detail.stage}</Text>
              <Text style={styles.stageTitle} numberOfLines={1}>
                {name}
              </Text>
            </View>

            <View style={styles.counterPill}>
              <Text style={styles.counterCurrent}>{index + 1}</Text>
              <Text style={styles.counterTotal}>/{questions.length}</Text>
            </View>
          </View>

          {segmented ? (
            <View style={styles.segmentRow}>
              {questions.map((q, i) => {
                const isCurrent = i === index;
                const isPast = i < index || (isCurrent && checked);
                const isRight = isPast && answers[q.id] === q.answer;
                const color = isRight
                  ? '#4ADE80'
                  : isPast
                    ? '#F87171'
                    : isCurrent
                      ? UI.flame
                      : 'rgba(255,255,255,0.22)';
                return (
                  <View
                    key={q.id}
                    style={[
                      styles.segment,
                      { backgroundColor: color },
                      isCurrent && !checked && styles.segmentCurrent,
                    ]}
                  />
                );
              })}
            </View>
          ) : (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progressPct}%` }]} />
            </View>
          )}

          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              <View style={styles.levelBadge}>
                <View style={styles.levelDot} />
                <Text style={styles.levelText}>{LEVEL[question.difficulty]}</Text>
              </View>
              <View style={styles.scoreBadge}>
                <Ionicons name="checkmark-circle" size={13} color="#4ADE80" />
                <Text style={styles.scoreText}>{correct}</Text>
              </View>
            </View>
            {!forceTamil ? <LanguageToggle /> : null}
          </View>
        </SafeAreaView>
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={[styles.body, gutter]} showsVerticalScrollIndicator={false}>
        <QuestionCard
          question={question}
          language={displayLang}
          forceTamil={forceTamil}
          selected={picked}
          accepted={checked ? [question.answer] : null}
          onSelect={checked ? undefined : setPicked}
        />
        {checked && <Explanation question={question} language={displayLang} forceTamil={forceTamil} />}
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
  headerPanel: {
    backgroundColor: UI.accent,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  header: { paddingTop: 10, paddingBottom: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageIdentity: { flex: 1, alignItems: 'center' },
  stageEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: 'rgba(255,255,255,0.72)',
  },
  stageTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: UI.bg,
    marginTop: 1,
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  counterCurrent: { fontSize: 14, fontWeight: '800', color: UI.bg, fontVariant: ['tabular-nums'] },
  counterTotal: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.72)', fontVariant: ['tabular-nums'] },

  segmentRow: { flexDirection: 'row', gap: 4, marginTop: 14 },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  segmentCurrent: { height: 6, marginTop: -0.5 },

  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden', marginTop: 14 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: UI.flame },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  metaLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 8,
  },
  levelDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: UI.flame },
  levelText: { fontSize: 11.5, fontWeight: '700', color: UI.bg },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  scoreText: { fontSize: 11.5, fontWeight: '700', color: UI.bg, fontVariant: ['tabular-nums'] },

  body: { paddingTop: 20, paddingBottom: 24 },
  footer: { paddingTop: 12, gap: 12, borderTopWidth: 1, borderTopColor: UI.border },
  skip: { fontSize: 13.5, fontWeight: '600', color: UI.grey },
  verdict: { fontSize: 15.5, fontWeight: '700' },
});
