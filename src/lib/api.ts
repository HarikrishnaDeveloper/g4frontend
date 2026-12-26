import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { Category, Paper, PaperDetail, StageDetail } from '@/types/api';

// The Android emulator reaches the host machine through 10.0.2.2.
// On a physical phone, set EXPO_PUBLIC_API_URL to your computer's LAN address.
const DEFAULT_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000/api' : 'http://localhost:4000/api';

const API_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_URL;

/** The API answered, but with an error status. */
export class ApiError extends Error {
  constructor(
    path: string,
    readonly status: number,
    /** Tells apart errors that share a status, e.g. EMAIL_NOT_VERIFIED. */
    readonly code?: string
  ) {
    super(`API ${path} responded with ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal, ...init });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { code?: string } | null;
      throw new ApiError(path, res.status, body?.code);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// Question content rarely changes, so each response is kept for the session.
const cache = new Map<string, Promise<unknown>>();

function cached<T>(path: string, load: (path: string) => Promise<T> = apiFetch): Promise<T> {
  const hit = cache.get(path);
  if (hit) return hit as Promise<T>;
  const request = load(path);
  cache.set(path, request);
  request.catch(() => cache.delete(path));
  return request;
}

const SAVED = 'content-v1:';
const FRESH_MS = 700;

/**
 * For the lists the app opens on. The last copy is kept on the phone and used
 * when the network is slow or missing, so they appear at once. A newer copy that
 * arrives later is used the next time the list is opened.
 */
async function savedList<T>(path: string): Promise<T> {
  const fresh = apiFetch<T>(path);
  fresh.then(
    (data) => {
      cache.set(path, fresh);
      AsyncStorage.setItem(SAVED + path, JSON.stringify(data)).catch(() => {});
    },
    () => {} // Handled below, or hidden by the saved copy.
  );
  const saved = await AsyncStorage.getItem(SAVED + path)
    .then((json) => (json ? (JSON.parse(json) as T) : null))
    .catch(() => null);
  if (!saved) return fresh;
  const slow = new Promise<T>((resolve) => setTimeout(() => resolve(saved), FRESH_MS));
  return Promise.race([fresh.catch(() => saved), slow]);
}

export const api = {
  categories: () => cached<Category[]>('/categories', savedList),
  stage: (topicId: string, stage: number) =>
    cached<StageDetail>(`/topics/${encodeURIComponent(topicId)}/stages/${stage}`),
  papers: () => cached<Paper[]>('/papers', savedList),
  paper: (id: string) => cached<PaperDetail>(`/papers/${encodeURIComponent(id)}`),
};
