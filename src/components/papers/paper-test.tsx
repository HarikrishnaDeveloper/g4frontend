import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { PaperNote } from '@/components/explanation';
import { ProgressRing } from '@/components/progress-ring';
import { QuestionCard } from '@/components/question-card';
import { ReviewList } from '@/components/review-list';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { MARKS_PER_QUESTION, formatClock, formatMarks } from '@/constants/exam';
import { UI } from '@/constants/ui';
import { useGutter } from '@/hooks/use-gutter';
import { useStudyTime } from '@/hooks/use-study-time';
import { authFetch, isSignedIn } from '@/lib/auth';
import { effectiveQuestionLanguage, isTamilSubject } from '@/lib/language';
import { playSound } from '@/lib/sounds';
import { finishPaper, saveDraft, useStore, type PaperDraft } from '@/lib/store';
import { currentStreak } from '@/lib/streak';
import { useToday } from '@/hooks/use-today';
import type { Letter, PaperDetail } from '@/types/api';

export function PaperTest({ paper, initial }: { paper: PaperDetail; initial: PaperDraft }) {
  const insets = useSafeAreaInsets();
  const gutter = useGutter(20);
  useStudyTime();
  const { language, stars, days } = useStore();
  const today = useToday();
  const { questions } = paper;
  const forceTamil = isTamilSubject(paper.subject) || isTamilSubject(paper.id);
  const displayLang = effectiveQuestionLanguage(language, forceTamil);
  const [draft, setDraft] = useState(initial);
  const [phase, setPhase] = useState<'test' | 'result' | 'review'>('test');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const finished = useRef(false);

  const { mode, answers, marked, index, deadline } = draft;
  const exam = mode === 'exam';
  const question = questions[index];
  const answered = Object.keys(answers).length;
  const correct = questions.filter((q) => answers[q.id] && q.accepted.includes(answers[q.id])).length;

  // Every change is saved, so a closed app can resume where it stopped.
  function change(patch: Partial<PaperDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    saveDraft(paper.id, next);
  }

  const submit = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    playSound('fanfare');
    finishPaper(paper.id, correct, questions.length);
    if (isSignedIn()) {
      const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);
      const streakDays = currentStreak(days, today);
      authFetch('/leaderboard/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paperId: paper.id,
          correct,
          total: questions.length,
          mode,
          totalStars,
          streakDays,
        }),
      }).catch(() => {});
    }
    setSubmitOpen(false);
    setPaletteOpen(false);
    setPhase('result');
  }, [paper.id, correct, questions.length, mode, stars, days, today]);

  useEffect(() => {
    if (phase !== 'test' || deadline === null) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= deadline) submit();
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [phase, deadline, submit]);

  // Leaving is safe: the attempt is saved and can be resumed.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase !== 'review') return false;
      setPhase('result');
      return true;
    });
    return () => subscription.remove();
  }, [phase]);

  function goTo(i: number) {
    change({ index: i });
    setPaletteOpen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function select(letter: Letter) {
    if (!exam) playSound(question.accepted.includes(letter) ? 'correct' : 'wrong');
    change({ answers: { ...answers, [question.id]: letter } });
  }

  function clearAnswer() {
    const { [question.id]: _removed, ...rest } = answers;
    change({ answers: rest });
  }

  if (phase === 'review') {
    return (
      <ReviewList
        title={`${paper.year} ${paper.subject}`}
        forceTamil={forceTamil}
        items={questions.map((q) => ({
          id: q.id,
          number: q.number,
          question: q,
          accepted: q.accepted,
          selected: answers[q.id] ?? null,
          footer: <PaperNote question={q} year={paper.year} />,
        }))}
        onClose={() => setPhase('result')}
      />
    );
  }

  if (phase === 'result') {
    const percent = Math.round((correct / questions.length) * 100);
    return (
      <SafeAreaView style={styles.result}>
        <Text style={styles.resultTitle}>
          {paper.year} {paper.subject}
        </Text>
        <ProgressRing percent={percent} size={168} strokeWidth={16} color={UI.accent} trackColor={UI.accentSoft} style={{ marginVertical: 28 }}>
          <Text style={styles.score}>{formatMarks(correct * MARKS_PER_QUESTION)}</Text>
          <Text style={styles.scoreMax}>of {formatMarks(questions.length * MARKS_PER_QUESTION)} marks</Text>
        </ProgressRing>
        <View style={styles.counts}>
          <Count value={correct} label="Correct" color={UI.green} />
          <Count value={answered - correct} label="Wrong" color={UI.red} />
          <Count value={questions.length - answered} label="Skipped" color={UI.grey} />
        </View>
        <View style={styles.resultActions}>
          <Button label="Review answers" onPress={() => setPhase('review')} />
          <Button label="Back to paper" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const selected = answers[question.id] ?? null;
  const revealed = !exam && selected !== null;
  const remaining = deadline === null ? null : (deadline - now) / 1000;
  const low = remaining !== null && remaining < 300;
  const isMarked = marked.includes(question.id);
  const last = index === questions.length - 1;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={[styles.header, gutter]}>
        <View style={styles.row}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Leave and resume later">
            <Ionicons name="close" size={24} color={UI.grey} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {paper.year} {paper.subject}
          </Text>
          {remaining !== null && (
            <Text style={[styles.clock, low && { color: UI.red, backgroundColor: UI.redSoft }]} accessibilityLabel={`${formatClock(remaining)} left`}>
              {formatClock(remaining)}
            </Text>
          )}
          <Pressable onPress={() => setSubmitOpen(true)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.submit}>Submit</Text>
          </Pressable>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(answered / questions.length) * 100}%` }]} />
        </View>
        <View style={[styles.row, { marginTop: 12 }]}>
          <Text style={styles.topic} numberOfLines={1}>
            {question.topic}
          </Text>
          {!forceTamil && question.textTa && question.textEn && <LanguageToggle />}
          <Pressable onPress={() => setPaletteOpen(true)} style={styles.palette} hitSlop={6} accessibilityRole="button" accessibilityLabel="All questions">
            <Ionicons name="grid-outline" size={14} color={UI.accent} />
            <Text style={styles.paletteText}>
              {index + 1}/{questions.length}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={[styles.body, gutter]} showsVerticalScrollIndicator={false}>
        <QuestionCard
          question={question}
          language={displayLang}
          forceTamil={forceTamil}
          selected={selected}
          accepted={revealed ? question.accepted : null}
          onSelect={revealed ? undefined : select}
        />
        {revealed && <PaperNote question={question} year={paper.year} />}
      </ScrollView>

      <View style={[styles.footer, gutter, { paddingBottom: 14 + insets.bottom }]}>
        {exam && (
          <View style={styles.tools}>
            <Pressable
              onPress={() => change({ marked: isMarked ? marked.filter((m) => m !== question.id) : [...marked, question.id] })}
              style={styles.tool}
              hitSlop={8}
              accessibilityRole="button">
              <Ionicons name={isMarked ? 'flag' : 'flag-outline'} size={16} color={UI.accent} />
              <Text style={styles.toolText}>{isMarked ? 'Marked for review' : 'Mark for review'}</Text>
            </Pressable>
            {selected && (
              <Pressable onPress={clearAnswer} style={styles.tool} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.toolText, { color: UI.grey }]}>Clear answer</Text>
              </Pressable>
            )}
          </View>
        )}
        <View style={styles.row}>
          <Button label="Previous" variant="secondary" disabled={index === 0} onPress={() => goTo(index - 1)} style={{ flex: 1 }} />
          <Button label={last ? 'Finish' : 'Next'} onPress={() => (last ? setSubmitOpen(true) : goTo(index + 1))} style={{ flex: 1 }} />
        </View>
      </View>

      <Modal visible={paletteOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setPaletteOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPaletteOpen(false)} accessibilityLabel="Close question list" />
        <View style={[styles.sheet, gutter, { paddingBottom: 20 + insets.bottom }]}>
          <Text style={styles.sheetTitle}>
            {answered} of {questions.length} answered
          </Text>
          <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={styles.grid}>
            {questions.map((q, i) => {
              const done = !!answers[q.id];
              const flagged = marked.includes(q.id);
              return (
                <Pressable
                  key={q.id}
                  onPress={() => goTo(i)}
                  style={[styles.cell, done && styles.cellDone, i === index && styles.cellCurrent]}
                  accessibilityRole="button"
                  accessibilityLabel={`Question ${i + 1}${done ? ', answered' : ''}${flagged ? ', marked for review' : ''}`}>
                  <Text style={[styles.cellText, done && { color: UI.bg }]}>{i + 1}</Text>
                  {flagged && <Ionicons name="flag" size={11} color={done ? UI.bg : UI.accent} style={styles.cellFlag} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      <Confirm
        visible={submitOpen}
        title="Submit this paper?"
        cancelLabel="Keep going"
        confirmLabel="Submit"
        onCancel={() => setSubmitOpen(false)}
        onConfirm={submit}>
        {answered === questions.length
          ? 'You answered every question.'
          : `${questions.length - answered} questions are unanswered. There is no negative marking, so a guess costs nothing.`}
      </Confirm>
    </View>
  );
}

function Count({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={[styles.countValue, { color }]}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  header: { paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 15.5, fontWeight: '700', color: UI.text },
  clock: { fontSize: 13.5, fontWeight: '700', color: UI.text, backgroundColor: UI.subtle, borderRadius: UI.radius, paddingVertical: 6, paddingHorizontal: 10, fontVariant: ['tabular-nums'], overflow: 'hidden' },
  submit: { fontSize: 14, fontWeight: '700', color: UI.accent },
  track: { height: 5, borderRadius: 3, backgroundColor: UI.border, marginTop: 12, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: UI.accent },
  topic: { flex: 1, fontSize: 12.5, color: UI.grey },
  palette: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: UI.radius, paddingVertical: 7, paddingHorizontal: 10, backgroundColor: UI.accentSoft },
  paletteText: { fontSize: 12.5, fontWeight: '700', color: UI.accent, fontVariant: ['tabular-nums'] },
  body: { paddingTop: 20, paddingBottom: 24 },
  footer: { paddingTop: 12, gap: 12, borderTopWidth: 1, borderTopColor: UI.border },
  tools: { flexDirection: 'row', justifyContent: 'space-between' },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toolText: { fontSize: 13.5, fontWeight: '600', color: UI.accent },

  backdrop: { flex: 1, backgroundColor: 'rgba(17,17,17,0.45)' },
  sheet: { paddingTop: 20, backgroundColor: UI.bg },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: UI.text, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 44, height: 44, borderRadius: UI.radius, borderWidth: 1.5, borderColor: UI.border, alignItems: 'center', justifyContent: 'center' },
  cellDone: { backgroundColor: UI.accent, borderColor: UI.accent },
  cellCurrent: { borderColor: UI.text, borderWidth: 2.5 },
  cellText: { fontSize: 13.5, fontWeight: '600', color: UI.text },
  cellFlag: { position: 'absolute', top: 3, right: 3 },

  result: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: UI.bg },
  resultTitle: { fontSize: 21, fontWeight: '700', color: UI.text, textAlign: 'center' },
  score: { fontSize: 38, fontWeight: '800', color: UI.text, letterSpacing: -1 },
  scoreMax: { fontSize: 13, color: UI.grey },
  counts: { flexDirection: 'row', gap: 38 },
  countValue: { fontSize: 24, fontWeight: '800' },
  countLabel: { fontSize: 13, color: UI.grey, marginTop: 2 },
  resultActions: { width: '100%', maxWidth: 440, gap: 10, marginTop: 36 },
});
