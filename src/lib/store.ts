import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Letter } from '@/types/api';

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

type State = {
  language: Language;
  /** Best stars per stage, keyed "TOPIC:stage". A missing key is an unfinished stage. */
  stars: Record<string, number>;
  papers: Record<string, PaperBest>;
  drafts: Record<string, PaperDraft>;
};

const KEY = 'progress-v1';
let state: State = { language: 'ta', stars: {}, papers: {}, drafts: {} };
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
    if (saved) state = { ...state, ...(JSON.parse(saved) as Partial<State>) };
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

export const useStore = () => useSyncExternalStore(subscribe, getState, getState);

export const stageKey = (topicId: string, stage: number) => `${topicId}:${stage}`;

export const setLanguage = (language: Language) => update({ language });

/** Keeps the best result; a stage without a star stays unfinished. */
export function saveStage(topicId: string, stage: number, stars: number) {
  const key = stageKey(topicId, stage);
  if (stars > (state.stars[key] ?? 0)) update({ stars: { ...state.stars, [key]: stars } });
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
    drafts,
    papers: {
      ...state.papers,
      [paperId]: { correct: Math.max(correct, previous?.correct ?? 0), total, attempts: (previous?.attempts ?? 0) + 1 },
    },
  });
}
