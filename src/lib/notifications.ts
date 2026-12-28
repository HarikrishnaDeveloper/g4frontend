import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';

import type { PaperBest, PaperDraft } from './store';
import { currentStreak, dayKey, type Days } from './streak';

export type NotificationKind = 'reminder' | 'update' | 'activity';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  timeLabel: string;
  route: Href;
};

const READ_KEY = 'notifications-read-v1';
let readIds = new Set<string>();
let loaded = false;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

export async function loadReadNotifications() {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(READ_KEY);
    if (raw) readIds = new Set(JSON.parse(raw) as string[]);
  } catch {
    // Ignore storage errors.
  }
  loaded = true;
  notify();
}

function persistRead() {
  AsyncStorage.setItem(READ_KEY, JSON.stringify(Array.from(readIds))).catch(() => {});
  notify();
}

export function markNotificationRead(id: string) {
  if (readIds.has(id)) return;
  readIds = new Set(readIds);
  readIds.add(id);
  persistRead();
}

export function markAllNotificationsRead(ids: string[]) {
  readIds = new Set([...readIds, ...ids]);
  persistRead();
}

export function useReadNotifications() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => readIds,
    () => readIds,
  );
}

export function buildNotifications(params: {
  days: Days;
  goalMinutes: number;
  reminders: boolean;
  stars: Record<string, number>;
  papers: Record<string, PaperBest>;
  drafts: Record<string, PaperDraft>;
  today?: string;
}): AppNotification[] {
  const today = params.today ?? dayKey(new Date());
  const streak = currentStreak(params.days, today);
  const todayLog = params.days[today] ?? { seconds: 0, done: false };
  const todayMinutes = Math.floor(todayLog.seconds / 60);
  const totalStars = Object.values(params.stars).reduce((a, b) => a + b, 0);
  const papersDone = Object.keys(params.papers).length;
  const items: AppNotification[] = [];

  // 1. Reminders
  if (streak > 0 && !todayLog.done) {
    items.push({
      id: `streak-risk-${today}`,
      kind: 'reminder',
      title: `Keep your ${streak}-day streak alive`,
      body: 'Complete one short practice stage today to keep your streak going.',
      timeLabel: 'Today',
      route: '/(tabs)',
    });
  }

  if (todayMinutes < params.goalMinutes) {
    const left = Math.max(1, params.goalMinutes - todayMinutes);
    items.push({
      id: `daily-goal-${today}`,
      kind: 'reminder',
      title: `${left} min left for today’s goal`,
      body: `You’ve completed ${todayMinutes} of ${params.goalMinutes} minutes today.`,
      timeLabel: 'Today',
      route: '/streak',
    });
  } else {
    items.push({
      id: `goal-done-${today}`,
      kind: 'activity',
      title: 'Daily goal completed',
      body: `Great job finishing your ${params.goalMinutes}-minute study target today.`,
      timeLabel: 'Today',
      route: '/streak',
    });
  }

  if (!params.reminders) {
    items.push({
      id: 'enable-reminders',
      kind: 'reminder',
      title: 'Turn on daily reminders',
      body: 'Enable evening study nudges from Profile so you never miss a day.',
      timeLabel: 'Tip',
      route: '/(tabs)/profile',
    });
  }

  // 2. Activity from unfinished drafts & milestones
  const draftEntries = Object.entries(params.drafts);
  for (const [paperId, draft] of draftEntries) {
    const answered = Object.keys(draft.answers).length;
    items.push({
      id: `draft-${paperId}`,
      kind: 'activity',
      title: 'Unfinished question paper',
      body: `Resume your ${draft.mode === 'exam' ? 'Exam' : 'Practice'} attempt (${answered} answered so far).`,
      timeLabel: 'In progress',
      route: { pathname: '/test/[id]', params: { id: paperId } },
    });
  }

  if (papersDone > 0) {
    items.push({
      id: `papers-done-${papersDone}`,
      kind: 'activity',
      title: `${papersDone} ${papersDone === 1 ? 'paper' : 'papers'} completed`,
      body: 'Check your statewide ranking on the Leaderboard.',
      timeLabel: 'Milestone',
      route: '/(tabs)/leaderboard',
    });
  }

  if (totalStars > 0) {
    items.push({
      id: `stars-milestone-${Math.floor(totalStars / 10)}`,
      kind: 'activity',
      title: `You’ve earned ${totalStars} stars`,
      body: 'Keep completing stages to strengthen every syllabus unit.',
      timeLabel: 'Milestone',
      route: '/(tabs)',
    });
  }

  // 3. Updates & Announcements
  items.push({
    id: 'update-free-tier',
    kind: 'update',
    title: 'Free access included',
    body: '1 practice session and 1 previous-year question paper are free for every student.',
    timeLabel: 'Plan',
    route: '/pricing',
  });

  items.push({
    id: 'update-tamil-rule',
    kind: 'update',
    title: 'General Tamil stays 100% Tamil',
    body: 'Tamil subject questions and options are always displayed in Tamil for every user.',
    timeLabel: 'Update',
    route: '/(tabs)',
  });

  items.push({
    id: 'update-welcome',
    kind: 'update',
    title: 'Welcome to Radience Group 4',
    body: 'Your TNPSC Group 4 preparation hub with practice stages, papers, and rankings.',
    timeLabel: 'Announcement',
    route: '/(tabs)',
  });

  return items;
}
