import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInRight,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Confetti } from '@/components/confetti';
import { BlinkingMascot, MASCOT_ASPECT } from '@/components/mascot/blinking-mascot';
import { OptionCard } from '@/components/onboarding/option-card';
import { SpeechBubble } from '@/components/onboarding/speech-bubble';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { EXPERIENCE, GOALS, LANGUAGES, SOURCES, type Choice } from '@/constants/onboarding';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { api } from '@/lib/api';
import { allowReminders } from '@/lib/reminders';
import { playSound } from '@/lib/sounds';
import {
  finishOnboarding,
  getStore,
  saveOnboardingDraft,
  setGoal,
  setLanguage,
} from '@/lib/store';
import { trackOnboarding } from '@/lib/track';

const QUESTIONS = {
  language: { ask: 'Which language would you prefer to use in the app?', choices: LANGUAGES },
  source: { ask: 'How did you hear about Radiance Group 4?', choices: SOURCES },
  experience: { ask: 'How long have you been preparing?', choices: EXPERIENCE },
  goal: { ask: 'What is your daily learning goal?', choices: GOALS },
} as const satisfies Record<string, { ask: string; choices: readonly Choice[] }>;
type Question = keyof typeof QUESTIONS;

const STEPS = ['intro', 'language', 'source', 'experience', 'goal', 'reminder', 'ready'] as const;
type Step = (typeof STEPS)[number];
const FIRST_QUESTION = STEPS.indexOf('language');
const TOTAL_QUESTIONS = 5; // 4 multiple-choice questions + notifications prompt

const SAYS: Record<Exclude<Step, Question>, string> = {
  intro: "Hi! I'm DI, your learning companion. I'll help you get started and guide you through your learning journey.",
  reminder: 'Would you like DI to remind you about your daily learning goals?',
  ready: "Amazing! You're all set. Let's see what you already know. It's time for your first practice test!",
};
const isQuestion = (step: Step): step is Question => step in QUESTIONS;
/** Where DI stands prominently in the middle. On the 5 questions DI moves to the top-left corner. */
const isCentred = (step: Step) => step === 'intro' || step === 'ready';

const MOVE_MS = 650;
const CONFETTI = [UI.accent, '#B26BFF', '#D9B8FF', '#FFC83D', '#E05000'];

function restoreAnswers(raw?: Record<string, string>): Partial<Record<Question, Choice>> {
  if (!raw) return {};
  const result: Partial<Record<Question, Choice>> = {};
  (Object.keys(QUESTIONS) as Question[]).forEach((q) => {
    const found = QUESTIONS[q].choices.find((c) => c.id === raw[q]);
    if (found) result[q] = found;
  });
  return result;
}

function serializeAnswers(answers: Partial<Record<Question, Choice>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(answers).map(([question, choice]) => [question, choice.id]),
  );
}

/** DI introduces itself, asks 5 setup questions, celebrates, and launches the first practice test. */
export default function OnboardingScreen() {
  const [index, setIndex] = useState(() => {
    const draftStep = getStore().onboardingDraft?.step;
    const savedIndex = draftStep ? STEPS.indexOf(draftStep as Step) : -1;
    return savedIndex >= 0 && savedIndex < STEPS.length ? savedIndex : 0;
  });
  const [answers, setAnswers] = useState<Partial<Record<Question, Choice>>>(() =>
    restoreAnswers(getStore().onboardingDraft?.answers),
  );
  const [spoken, setSpoken] = useState('');
  const [cheers, setCheers] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const window = useWindowDimensions();

  const step = STEPS[index];
  // On the first question, keep DI centred until the user picks an answer so the
  // robot animates smoothly to the top-left corner right after they answer Q1.
  const waitingForFirstAnswer = step === 'language' && !answers.language;
  const centred = isCentred(step) || waitingForFirstAnswer;
  const answer = isQuestion(step) ? answers[step] : undefined;
  const line = answer?.reply ?? (isQuestion(step) ? QUESTIONS[step].ask : SAYS[step]);
  const lineKey = `${step}:${answer?.id ?? ''}`;

  const questionNumber = Math.min(Math.max(index - FIRST_QUESTION + 1, 1), TOTAL_QUESTIONS);
  const showProgress = index >= FIRST_QUESTION && step !== 'ready';

  const small = Math.min(Math.max(window.width * 0.2, 62), 92);
  const big = Math.min(window.width * 0.46, window.height * 0.24, 210);

  // Persist progress whenever step or answers change so closing the app restores it.
  useEffect(() => {
    if (getStore().onboarded) return;
    saveOnboardingDraft({ step, answers: serializeAnswers(answers) });
  }, [step, answers]);

  // Celebrate with confetti when reaching the final ready screen.
  useEffect(() => {
    if (step !== 'ready') return;
    playSound('success');
    setCheers((c) => c + 1);
    setCelebrating(true);
    const timer = setTimeout(() => setCelebrating(false), 2200);
    return () => clearTimeout(timer);
  }, [step]);

  function go(to: number) {
    if (busy) return;
    setError(null);
    if (to < 0) return router.back();
    setIndex(Math.min(to, STEPS.length - 1));
  }

  // Android's back button goes to the question before, like the arrow.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      go(index - 1);
      return true;
    });
    return () => subscription.remove();
  });

  function choose(question: Question, choice: Choice) {
    setError(null);
    if (question === 'language') setLanguage(choice.id === 'en' ? 'en' : 'ta');
    if (question === 'goal') setGoal(Number(choice.id));
    setAnswers((prev) => ({ ...prev, [question]: choice }));
    setCheers((c) => c + 1);
  }

  function next() {
    if (step === 'intro') {
      playSound('open');
      setCheers((c) => c + 1);
    }
    go(index + 1);
  }

  async function remind() {
    setBusy(true);
    setError(null);
    const granted = await allowReminders();
    setBusy(false);
    if (granted) setCheers((c) => c + 1);
    setIndex(index + 1);
  }

  async function finish(withTest: boolean) {
    setBusy(true);
    setError(null);
    const picked = serializeAnswers(answers);

    if (withTest) {
      try {
        const categories = await api.categories();
        const first = categories.flatMap((c) => c.topics).find((t) => t.stageCount > 0);
        trackOnboarding(picked);
        finishOnboarding(picked);
        if (router.canDismiss()) router.dismissAll();
        router.replace('/');
        if (first) {
          router.push({ pathname: '/stage/[topicId]/[stage]', params: { topicId: first.id, stage: 1 } });
        }
        return;
      } catch {
        setBusy(false);
        setError('Could not load your first practice test. Check your connection and try again, or look around first.');
        return;
      }
    }

    trackOnboarding(picked);
    finishOnboarding(picked);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={() => go(index - 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        {showProgress && (
          <>
            <Progress value={questionNumber / TOTAL_QUESTIONS} />
            <Text style={styles.stepLabel} accessibilityLabel={`Question ${questionNumber} of ${TOTAL_QUESTIONS}`}>
              {questionNumber} of {TOTAL_QUESTIONS}
            </Text>
          </>
        )}
      </View>

      <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
        {area.height > 0 && (
          <Di
            area={area}
            small={small}
            big={big}
            centred={centred}
            raised={waitingForFirstAnswer}
            talking={spoken !== lineKey}
            cheers={cheers}
          />
        )}
        {celebrating && <Confetti top={area.height * 0.35} colors={CONFETTI} />}

        {isCentred(step) ? (
          <Animated.View
            key={step}
            entering={FadeIn.delay(index === 0 ? 450 : 120).duration(280)}
            style={[styles.above, { bottom: (area.height + big / MASCOT_ASPECT) / 2 - LOWER * area.height }]}
          >
            <SpeechBubble key={lineKey} text={line} tail="down" onDone={() => setSpoken(lineKey)} />
          </Animated.View>
        ) : waitingForFirstAnswer ? (
          <>
            <Animated.View
              key="q1-bubble"
              entering={FadeIn.duration(260)}
              style={[styles.aboveSmall, { top: 6 }]}
            >
              <SpeechBubble key={lineKey} text={line} tail="down" onDone={() => setSpoken(lineKey)} />
            </Animated.View>
            <ScrollView
              key={step}
              style={[styles.fill, { marginTop: Math.min(big / MASCOT_ASPECT + 96, area.height * 0.46) }]}
              contentContainerStyle={styles.options}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={QUESTIONS.language.ask}>
                {QUESTIONS.language.choices.map((choice, i) => (
                  <Animated.View key={choice.id} entering={FadeInRight.delay(i * 55).duration(260)}>
                    <OptionCard
                      choice={choice}
                      selected={answers.language?.id === choice.id}
                      onPress={() => choose('language', choice)}
                    />
                  </Animated.View>
                ))}
                <Text style={styles.languageNote}>More supported languages will be added soon.</Text>
              </View>
            </ScrollView>
          </>
        ) : (
          <>
            <View style={[styles.beside, { marginLeft: small + 6, minHeight: small / MASCOT_ASPECT }]}>
              <SpeechBubble key={lineKey} text={line} tail="left" onDone={() => setSpoken(lineKey)} />
            </View>
            <ScrollView key={step} style={styles.fill} contentContainerStyle={styles.options} showsVerticalScrollIndicator={false}>
              {isQuestion(step) ? (
                <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={QUESTIONS[step].ask}>
                  {QUESTIONS[step].choices.map((choice, i) => (
                    <Animated.View key={choice.id} entering={FadeInRight.delay(i * 50).duration(260)}>
                      <OptionCard choice={choice} selected={answer?.id === choice.id} onPress={() => choose(step, choice)} />
                    </Animated.View>
                  ))}
                  {step === 'language' && (
                    <Text style={styles.languageNote}>More supported languages will be added soon.</Text>
                  )}
                </View>
              ) : (
                <ReminderPreview />
              )}
            </ScrollView>
          </>
        )}
      </View>

      <View style={styles.footer}>
        {error && (
          <Animated.View entering={FadeInDown.duration(220)} style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={UI.red} />
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        )}

        {step === 'reminder' ? (
          <>
            <Button size="large" label="Enable Notifications" onPress={remind} loading={busy} />
            <Button size="large" label="Maybe Later" variant="secondary" onPress={next} disabled={busy} />
          </>
        ) : step === 'ready' ? (
          <>
            <Button size="large" label="Start Practice Test" onPress={() => finish(true)} loading={busy} />
            <Button size="large" label="Look Around First" variant="secondary" onPress={() => finish(false)} disabled={busy} />
          </>
        ) : (
          <Button size="large" label="Continue" onPress={next} disabled={isQuestion(step) && !answer} />
        )}
      </View>
    </SafeAreaView>
  );
}

/** How far below the middle DI stands on intro / ready, to leave room for the speech bubble. */
const LOWER = 0.08;

type DiProps = {
  area: { width: number; height: number };
  small: number;
  big: number;
  centred: boolean;
  raised: boolean;
  talking: boolean;
  cheers: number;
};

/** One DI for every step, so it smoothly travels between the middle and the top-left corner. */
function Di({ area, small, big, centred, raised, talking, cheers }: DiProps) {
  const reduceMotion = useReducedMotion();
  const rise = useSharedValue(reduceMotion ? 1 : 0);
  const corner = useSharedValue(centred ? 0 : 1);
  const raisedVal = useSharedValue(raised ? 1 : 0);

  useEffect(() => {
    if (!reduceMotion) rise.set(withDelay(100, withSpring(1, { damping: 13, stiffness: 110 })));
  }, [reduceMotion, rise]);

  useEffect(() => {
    corner.set(withTiming(centred ? 0 : 1, { duration: reduceMotion ? 0 : MOVE_MS, easing: Easing.inOut(Easing.cubic) }));
  }, [centred, corner, reduceMotion]);

  useEffect(() => {
    raisedVal.set(withTiming(raised ? 1 : 0, { duration: reduceMotion ? 0 : 380, easing: Easing.out(Easing.cubic) }));
  }, [raised, raisedVal, reduceMotion]);

  const middleX = (area.width - big) / 2;
  const middleY = (area.height - big / MASCOT_ASPECT) / 2 + LOWER * area.height;
  const raisedY = Math.min(82, Math.max(64, area.height * 0.14));

  const style = useAnimatedStyle(() => {
    const t = corner.value;
    const baseY = interpolate(raisedVal.value, [0, 1], [middleY, raisedY]);
    const scaleVal = interpolate(t, [0, 1], [interpolate(raisedVal.value, [0, 1], [1, 0.72]), small / big]);
    return {
      transform: [
        { translateX: middleX * (1 - t) + (raisedVal.value * (1 - t) * big * 0.14) },
        { translateY: baseY * (1 - t) + (1 - rise.value) * area.height - Math.sin(t * Math.PI) * 24 },
        { scale: scaleVal },
      ],
    };
  });

  return (
    <Animated.View style={[styles.di, style]}>
      <BlinkingMascot size={big} talking={talking} cheers={cheers} />
    </Animated.View>
  );
}

function Progress({ value }: { value: number }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.set(withTiming(value, { duration: 350 }));
  }, [value, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[styles.bar, style]} />
    </View>
  );
}

function ReminderPreview() {
  return (
    <Animated.View entering={FadeInRight.duration(300)} style={styles.preview}>
      <View style={styles.previewIcon}>
        <Ionicons name="notifications" size={20} color={UI.bg} />
      </View>
      <View style={styles.fill}>
        <Text style={styles.previewTitle}>Daily goal reminder</Text>
        <Text style={styles.previewText}>
          One gentle reminder each evening, only if you haven’t practised yet. You can change this anytime.
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, paddingHorizontal: 16 },
  track: { flex: 1, height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: UI.border },
  bar: { height: '100%', borderRadius: 5, backgroundColor: UI.accent },
  stepLabel: { fontSize: 12.5, fontWeight: '700', color: UI.grey, minWidth: 44, textAlign: 'right' },
  area: { flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  di: { position: 'absolute', left: 14, top: 6, zIndex: 1, transformOrigin: 'left top' },
  above: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  aboveSmall: { position: 'absolute', left: 24, right: 24, alignItems: 'center', zIndex: 2 },
  beside: { justifyContent: 'center', alignItems: 'flex-start', marginTop: 6, paddingLeft: 14, paddingRight: 20 },
  options: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  list: { gap: 10 },
  languageNote: { fontSize: 12.5, color: UI.greyLight, textAlign: 'center', marginTop: 4 },
  footer: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  preview: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg },
  previewIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: UI.accent },
  previewTitle: { fontSize: 15.5, fontWeight: '700', color: UI.text },
  previewText: { fontSize: 14, lineHeight: 20, color: UI.grey, marginTop: 3 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: UI.redSoft },
  errorText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: UI.red, fontWeight: '500' },
});
