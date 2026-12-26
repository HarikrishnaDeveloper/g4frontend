import type { Category, Topic } from '@/types/api';

import { stageKey } from './store';

type Stars = Record<string, number>;

export type StageStatus = 'COMPLETED' | 'UNLOCKED' | 'LOCKED';
export type StageSummary = { stage: number; status: StageStatus; stars: number };

export const MAX_STARS = 3;

/** 40% earns the first star, which clears the stage and unlocks the next. */
export function starsFor(correct: number, total: number) {
  const percent = total === 0 ? 0 : (correct / total) * 100;
  return percent >= 90 ? 3 : percent >= 60 ? 2 : percent >= 40 ? 1 : 0;
}

/** Stages open one after another within a topic; every topic starts open. */
export function topicStages(topic: Topic, stars: Stars): StageSummary[] {
  let open = true;
  return Array.from({ length: topic.stageCount }, (_, i) => {
    const stage = i + 1;
    const earned = stars[stageKey(topic.id, stage)] ?? 0;
    const status: StageStatus = earned > 0 ? 'COMPLETED' : open ? 'UNLOCKED' : 'LOCKED';
    if (earned === 0) open = false;
    return { stage, status, stars: earned };
  });
}

export function categoryProgress(category: Category, stars: Stars) {
  let total = 0;
  let completed = 0;
  let earned = 0;
  let questions = 0;
  let next: { topicId: string; stage: number } | null = null;
  for (const topic of category.topics) {
    questions += topic.questionCount;
    for (const s of topicStages(topic, stars)) {
      total++;
      earned += s.stars;
      if (s.status === 'COMPLETED') completed++;
      else next ??= { topicId: topic.id, stage: s.stage };
    }
  }
  return { total, completed, earned, questions, next, percent: total ? Math.floor((completed / total) * 100) : 0 };
}
