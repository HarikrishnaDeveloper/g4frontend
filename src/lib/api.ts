import { Platform } from 'react-native';

// The Android emulator reaches the host machine through 10.0.2.2.
// On a physical phone, set EXPO_PUBLIC_API_URL to your computer's LAN address.
const DEFAULT_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000/api' : 'http://localhost:4000/api';

const API_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_URL;

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal, ...init });
    if (!res.ok) throw new Error(`API ${path} responded with ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
