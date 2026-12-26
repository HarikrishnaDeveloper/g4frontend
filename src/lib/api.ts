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
    readonly status: number
  ) {
    super(`API ${path} responded with ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal, ...init });
    if (!res.ok) throw new ApiError(path, res.status);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// Question content rarely changes, so each response is kept for the session.
const cache = new Map<string, Promise<unknown>>();

function cached<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit) return hit as Promise<T>;
  const request = apiFetch<T>(path);
  cache.set(path, request);
  request.catch(() => cache.delete(path));
  return request;
}

export const api = {
  categories: () => cached<Category[]>('/categories'),
  stage: (topicId: string, stage: number) =>
    cached<StageDetail>(`/topics/${encodeURIComponent(topicId)}/stages/${stage}`),
  papers: () => cached<Paper[]>('/papers'),
  paper: (id: string) => cached<PaperDetail>(`/papers/${encodeURIComponent(id)}`),
};
