import { useEffect, useState } from 'react';

import { apiFetch } from './api';
import { authFetch, isSignedIn } from './auth';
import { stageKey, type PaperBest } from './store';
import type { PaymentStatus, PricingConfig } from '@/types/features';

export const DEFAULT_FREE_STAGES = 1;
export const DEFAULT_FREE_PAPERS = 1;

export type AccessState = {
  isPremium: boolean;
  premiumUntil: string | null;
  plan: 'MONTHLY' | 'ANNUAL' | null;
  isAutopay: boolean;
  freeStageLimit: number;
  loadedAt: number;
};

const EMPTY_ACCESS: AccessState = {
  isPremium: false,
  premiumUntil: null,
  plan: null,
  isAutopay: false,
  freeStageLimit: DEFAULT_FREE_STAGES,
  loadedAt: 0,
};

let cached: AccessState = { ...EMPTY_ACCESS };
let cachedPricing: PricingConfig | null = null;
let pricingLoadedAt = 0;

const listeners = new Set<() => void>();
const pricingListeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const notifyPricing = () => pricingListeners.forEach((l) => l());

export function setPricingCache(cfg: PricingConfig) {
  cachedPricing = cfg;
  pricingLoadedAt = Date.now();
  notifyPricing();
}

export async function refreshPricing(force = false): Promise<PricingConfig | null> {
  if (!force && cachedPricing && Date.now() - pricingLoadedAt < 60_000) return cachedPricing;
  try {
    const cfg = await apiFetch<PricingConfig>('/payments/pricing');
    setPricingCache(cfg);
    return cfg;
  } catch {
    return cachedPricing;
  }
}

export function usePricing() {
  const [cfg, setCfg] = useState<PricingConfig | null>(cachedPricing);

  useEffect(() => {
    const listener = () => setCfg(cachedPricing);
    pricingListeners.add(listener);
    refreshPricing();
    return () => {
      pricingListeners.delete(listener);
    };
  }, []);

  return cfg;
}

export const formatRupees = (paise: number) =>
  `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;

export function setPremiumCache(
  isPremium: boolean,
  freeStageLimit = DEFAULT_FREE_STAGES,
  extra?: { premiumUntil?: string | null; plan?: 'MONTHLY' | 'ANNUAL' | null; isAutopay?: boolean },
) {
  cached = {
    isPremium,
    premiumUntil: extra?.premiumUntil ?? (isPremium ? cached.premiumUntil : null),
    plan: extra?.plan ?? (isPremium ? cached.plan : null),
    isAutopay: extra?.isAutopay ?? (isPremium ? cached.isAutopay : false),
    freeStageLimit: Math.max(1, freeStageLimit),
    loadedAt: Date.now(),
  };
  notify();
}

export function formatExpiry(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function daysUntil(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

export async function refreshAccess(force = false): Promise<AccessState> {
  if (!isSignedIn()) {
    if (cached.isPremium || cached.premiumUntil) {
      cached = { ...EMPTY_ACCESS };
      notify();
    }
    return cached;
  }
  if (!force && Date.now() - cached.loadedAt < 30_000) return cached;
  try {
    const status = await authFetch<PaymentStatus>('/payments/status');
    setPremiumCache(Boolean(status.isPremium), status.freeStageLimit ?? DEFAULT_FREE_STAGES, {
      premiumUntil: status.premiumUntil ?? null,
      plan: status.subscription?.plan ?? null,
      isAutopay: Boolean(status.subscription?.isAutopay && status.subscription?.status === 'ACTIVE'),
    });
  } catch {
    // Keep last known status when offline.
  }
  return cached;
}

export function useAccess(): AccessState {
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
  if ((stars[key] ?? 0) > 0) return true;
  if (stage > freeStageLimit) return false;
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
