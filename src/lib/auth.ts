import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { SignInResult, Student, Tokens } from '@/types/auth';

import { ApiError, apiFetch } from './api';
import { getFirebaseIdToken } from './google-sign-in';
import { SignInError } from './sign-in-error';

// The backend's session. The refresh token is kept in the phone's encrypted
// storage; the short-lived access token only in memory.

type Session = { refreshToken: string; user: Student };

const KEY = 'session-v1';
let session: Session | null = null;
let access: { token: string; expiresAt: number } | null = null;
let refreshing: Promise<string> | null = null;
let writes: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function setSession(next: Session | null, tokens?: Tokens) {
  session = next;
  access = tokens ? { token: tokens.accessToken, expiresAt: Date.now() + tokens.expiresIn * 1000 } : next && access;
  listeners.forEach((l) => l());
  // One write at a time, so an older session can never replace a newer one.
  if (Platform.OS === 'web') return;
  writes = writes
    .then(() => (next ? SecureStore.setItemAsync(KEY, JSON.stringify(next)) : SecureStore.deleteItemAsync(KEY)))
    .catch((error) => console.warn('Could not save the session', error));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getStudent = () => session?.user ?? null;

export const isSignedIn = () => session !== null;

/** The signed-in student, or null. */
export const useStudent = () => useSyncExternalStore(subscribe, getStudent, getStudent);

/** Restores the saved session. Works offline; the profile is then checked in the background. */
export async function loadSession() {
  // The browser version, for development only, has no encrypted storage.
  if (Platform.OS === 'web' || session) return;
  try {
    const saved = await SecureStore.getItemAsync(KEY);
    if (!saved) return;
    session = JSON.parse(saved) as Session;
    listeners.forEach((l) => l());
  } catch (error) {
    console.warn('Could not read the saved session', error);
    return;
  }
  authFetch<Student>('/auth/me')
    .then((user) => session && setSession({ ...session, user }))
    .catch(() => {}); // Offline, or signed out by a rejected refresh.
}

/** Returns the student, or null if they closed Google's account chooser. Throws SignInError. */
export async function signInWithGoogle(): Promise<Student | null> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) return null;
  return startSession('/auth/firebase', { idToken });
}

export const signInWithEmail = (email: string, password: string) => startSession('/auth/login', { email, password });

// These three succeed whether or not the email has an account, so the app
// cannot tell the student which. Emails contain links to the backend's pages.
export const register = (name: string, email: string, password: string) =>
  post<void>('/auth/register', { name, email, password });
export const resendVerification = (email: string) => post<void>('/auth/resend-verification', { email });
export const requestPasswordReset = (email: string) => post<void>('/auth/forgot-password', { email });

async function startSession(path: string, body: object): Promise<Student> {
  const { user, ...tokens } = await post<SignInResult>(path, body);
  setSession({ refreshToken: tokens.refreshToken, user }, tokens);
  return user;
}

const REASONS: Record<string, ConstructorParameters<typeof SignInError>[0]> = {
  INVALID_LOGIN: 'invalid-login',
  EMAIL_NOT_VERIFIED: 'unverified',
  RATE_LIMITED: 'rate-limited',
};

/** A request made by a form: failures become a SignInError the form can show. */
async function post<T>(path: string, body: object): Promise<T> {
  try {
    return await apiFetch<T>(path, jsonPost(body));
  } catch (error) {
    if (!(error instanceof ApiError)) throw new SignInError('network', error);
    throw new SignInError(REASONS[error.code ?? ''] ?? 'server', error);
  }
}

/** Signs out on this phone at once, even offline, and tells the backend if it can. */
export function signOut() {
  const refreshToken = session?.refreshToken;
  setSession(null);
  if (refreshToken) apiFetch('/auth/logout', jsonPost({ refreshToken })).catch(() => {});
}

/** apiFetch for routes that need a signed-in student. Renews the access token when needed. */
export async function authFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const send = (token: string) =>
    apiFetch<T>(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });

  const usable = access && access.expiresAt - Date.now() > 30_000;
  const token = usable ? access!.token : await refresh();
  try {
    return await send(token);
  } catch (error) {
    if (!usable || !(error instanceof ApiError) || error.status !== 401) throw error;
    return send(await refresh());
  }
}

// Refresh tokens work once, so simultaneous requests must share one refresh.
function refresh(): Promise<string> {
  refreshing ??= renew().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function renew(): Promise<string> {
  const current = session;
  if (!current) throw new ApiError('/auth/refresh', 401);
  try {
    const tokens = await apiFetch<Tokens>('/auth/refresh', jsonPost({ refreshToken: current.refreshToken }));
    // Signed out, or in as someone else, while this was running.
    if (session?.refreshToken !== current.refreshToken) throw new ApiError('/auth/refresh', 401);
    setSession({ ...session, refreshToken: tokens.refreshToken }, tokens);
    return tokens.accessToken;
  } catch (error) {
    const rejected = error instanceof ApiError && error.status === 401;
    if (rejected && session?.refreshToken === current.refreshToken) setSession(null);
    throw error;
  }
}

const jsonPost = (body: object): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
