import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { Category, Paper, PaperDetail, StageDetail } from '@/types/api';

/** While developing, the backend runs on the computer that serves the app, so a phone finds it by itself. */
function developmentUrl() {
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? '';
  if (/^\d+(\.\d+){3}$/.test(host) && host !== '127.0.0.1') return `http://${host}:4000/api`;
  // The Android emulator reaches this computer through 10.0.2.2.
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000/api' : 'http://localhost:4000/api';
}

// eas.json sets the address for real builds.
const API_URL = process.env.EXPO_PUBLIC_API_URL || developmentUrl();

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
  /** Makes the next request ask the server again. */
  forgetLists: () => ['/categories', '/papers'].forEach((path) => cache.delete(path)),
  papers: () => cached<Paper[]>('/papers', savedList),
  paper: (id: string) => cached<PaperDetail>(`/papers/${encodeURIComponent(id)}`),
};
