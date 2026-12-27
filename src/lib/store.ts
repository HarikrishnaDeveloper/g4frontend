import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Letter } from '@/types/api';

import { dayKey, type Days } from './streak';

// Progress lives on the device until the app has accounts.

export type Language = 'ta' | 'en';
export type TestMode = 'exam' | 'practice';
export type Answers = Record<string, Letter>;

export type PaperDraft = {
  mode: TestMode;
  answers: Answers;
  marked: string[];
  index: number;
  startedAt: number;
  /** Exam mode only. The clock keeps running while the app is closed. */
  deadline: number | null;
};

export type PaperBest = { correct: number; total: number; attempts: number };

export type OnboardingDraft = {
  step: string;
  answers: Record<string, string>;
};

type State = {
  language: Language;
  /** Best stars per stage, keyed "TOPIC:stage". A missing key is an unfinished stage. */
  stars: Record<string, number>;
  papers: Record<string, PaperBest>;
  drafts: Record<string, PaperDraft>;
  /** False until the student has been through the first questions, or signed in. */
  onboarded: boolean;
  /** Saved mid-way onboarding progress so closing the app restores where the user left off. */
  onboardingDraft: OnboardingDraft | null;
  /** Saved answers from the completed onboarding questionnaire. */
  onboardingAnswers: Record<string, string> | null;
  /** The daily goal. */
  goalMinutes: number;
  reminders: boolean;
  days: Days;
};

const KEY = 'progress-v1';
let state: State = {
  language: 'ta',
  stars: {},
  papers: {},
  drafts: {},
  onboarded: false,
  onboardingDraft: null,
  onboardingAnswers: null,
  goalMinutes: 10,
  reminders: false,
  days: {},
};
let ready = false;
const listeners = new Set<() => void>();
let writes: Promise<unknown> = Promise.resolve();

const notify = () => listeners.forEach((l) => l());

function update(change: Partial<State>) {
  state = { ...state, ...change };
  notify();
  const json = JSON.stringify(state);
  // One write at a time, so an older save can never land after a newer one.
  writes = writes
    .then(() => AsyncStorage.setItem(KEY, json))
    .catch((error) => console.warn('Could not save progress', error));
}

/** Loads saved progress. Call once before showing any screen. */
export async function loadStore() {
  if (ready) return;
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) {
      state = { ...state, ...(JSON.parse(saved) as Partial<State>) };
      // Students from before the first questions existed go straight to their progress.
      const used = [state.stars, state.papers, state.drafts].some((o) => Object.keys(o).length > 0);
      if (used) state = { ...state, onboarded: true };
    }
  } catch (error) {
    console.warn('Could not read saved progress', error);
  }
  ready = true;
  notify();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getState = () => state;
/** For code outside of screens. */
export const getStore = getState;

export const useStore = () => useSyncExternalStore(subscribe, getState, getState);

export const stageKey = (topicId: string, stage: number) => `${topicId}:${stage}`;

export const setLanguage = (language: Language) => update({ language });
export const setGoal = (goalMinutes: number) => update({ goalMinutes });
export const setReminders = (reminders: boolean) => update({ reminders });
export const saveOnboardingDraft = (onboardingDraft: OnboardingDraft | null) => update({ onboardingDraft });
export const finishOnboarding = (onboardingAnswers?: Record<string, string>) =>
  update({
    onboarded: true,
    onboardingDraft: null,
    ...(onboardingAnswers ? { onboardingAnswers } : {}),
  });

/** Today's log with a change, ready to be saved. */
function today(change: (log: Days[string]) => Days[string]) {
  const key = dayKey(new Date());
  return { ...state.days, [key]: change(state.days[key] ?? { seconds: 0, done: false }) };
}
const practised = () => today((log) => ({ ...log, done: true }));

export function addStudyTime(seconds: number) {
  if (seconds > 0) update({ days: today((log) => ({ ...log, seconds: log.seconds + seconds })) });
}

/** Counts for the streak and keeps the best result; a stage without a star stays unfinished. */
export function saveStage(topicId: string, stage: number, stars: number) {
  const key = stageKey(topicId, stage);
  const best = Math.max(stars, state.stars[key] ?? 0);
  update({ days: practised(), ...(best > 0 ? { stars: { ...state.stars, [key]: best } } : {}) });
}

export const getDraft = (paperId: string): PaperDraft | undefined => state.drafts[paperId];

export const saveDraft = (paperId: string, draft: PaperDraft) =>
  update({ drafts: { ...state.drafts, [paperId]: draft } });

export function clearDraft(paperId: string) {
  const { [paperId]: _removed, ...drafts } = state.drafts;
  update({ drafts });
}

export function finishPaper(paperId: string, correct: number, total: number) {
  const previous = state.papers[paperId];
  const { [paperId]: _removed, ...drafts } = state.drafts;
  update({
    days: practised(),
    drafts,
    papers: {
      ...state.papers,
      [paperId]: { correct: Math.max(correct, previous?.correct ?? 0), total, attempts: (previous?.attempts ?? 0) + 1 },
    },
  });
}
