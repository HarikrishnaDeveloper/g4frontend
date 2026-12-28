import { useEffect, useState } from 'react';

import { authFetch, isSignedIn } from './auth';
import { stageKey, type PaperBest } from './store';
import type { PaymentStatus } from '@/types/features';

export const DEFAULT_FREE_STAGES = 1;
export const DEFAULT_FREE_PAPERS = 1;

let cached: { isPremium: boolean; freeStageLimit: number; loadedAt: number } = {
  isPremium: false,
  freeStageLimit: DEFAULT_FREE_STAGES,
  loadedAt: 0,
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function setPremiumCache(isPremium: boolean, freeStageLimit = DEFAULT_FREE_STAGES) {
  cached = { isPremium, freeStageLimit: Math.max(1, freeStageLimit), loadedAt: Date.now() };
  notify();
}

export async function refreshAccess(force = false): Promise<typeof cached> {
  if (!isSignedIn()) {
    if (cached.isPremium) {
      cached = { isPremium: false, freeStageLimit: DEFAULT_FREE_STAGES, loadedAt: Date.now() };
      notify();
    }
    return cached;
  }
  if (!force && Date.now() - cached.loadedAt < 30_000) return cached;
  try {
    const status = await authFetch<PaymentStatus>('/payments/status');
    setPremiumCache(Boolean(status.isPremium), status.freeStageLimit ?? DEFAULT_FREE_STAGES);
  } catch {
    // Keep last known status when offline.
  }
  return cached;
}

export function useAccess() {
  const [state, setState] = useState(cached);

  useEffect(() => {
    const listener = () => setState(cached);
    listeners.add(listener);
    refreshAccess();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return state;
}

/**
 * Free rule: 1 practice session (stage) free total for non-Pro users.
 * A student can always replay the stage they already completed for free.
 */
export function canOpenStage(
  topicId: string,
  stage: number,
  stars: Record<string, number>,
  isPremium: boolean,
  freeStageLimit = DEFAULT_FREE_STAGES,
): boolean {
  if (isPremium) return true;
  const key = stageKey(topicId, stage);
  // Allow replaying the stage already earned/completed.
  if ((stars[key] ?? 0) > 0) return true;
  // Block any stage beyond the free limit (e.g. stage 2+).
  if (stage > freeStageLimit) return false;
  // Only allow freeStageLimit unique practice stages total.
  const completedCount = Object.values(stars).filter((s) => s > 0).length;
  return completedCount < freeStageLimit;
}

/**
 * Free rule: 1 previous-year question paper free total for non-Pro users.
 * A student can always retry/review the paper they already used their free slot on.
 */
export function canOpenPaper(
  paperId: string,
  papers: Record<string, PaperBest>,
  isPremium: boolean,
  freePaperLimit = DEFAULT_FREE_PAPERS,
): boolean {
  if (isPremium) return true;
  if (papers[paperId]) return true;
  return Object.keys(papers).length < freePaperLimit;
}
