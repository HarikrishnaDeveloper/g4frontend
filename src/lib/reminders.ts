import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

import { getStore, setReminders } from './store';
import { addDays, currentStreak, dayKey } from './streak';

const CHANNEL = 'daily-reminder';
const HOUR = 19;
/** After a week away the reminders stop, until the app is opened again. */
const DAYS_AHEAD = 7;

// Expo Go on Android fails as soon as this package is loaded, so it is loaded only where it works.
const available = Platform.OS !== 'web' && !(Platform.OS === 'android' && isRunningInExpoGo());
const load = () => import('expo-notifications');

/** Asks the phone for permission and turns the daily reminder on. Resolves false if it was refused. */
export async function allowReminders(): Promise<boolean> {
  if (!available) return false;
  try {
    const Notifications = await load();
    if (Platform.OS === 'android') {
      // Android 13 and later only ask once a channel exists.
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Daily reminder',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    setReminders(granted); // The root layout then plans them.
    return granted;
  } catch (error) {
    console.warn('Could not turn on reminders', error);
    return false;
  }
}

export function stopReminders() {
  setReminders(false);
  planReminders();
}

let planning: Promise<unknown> = Promise.resolve();

/** Replaces the planned reminders. Called whenever the streak changes, so a day already practised gets none. */
export function planReminders() {
  if (!available) return;
  // One at a time, or two runs could each add a full set.
  planning = planning.then(plan).catch((error) => console.warn('Could not plan reminders', error));
}

async function plan() {
  const Notifications = await load();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const { reminders, days } = getStore();
  if (!reminders) return;

  const now = new Date();
  const today = dayKey(now);
  const streak = currentStreak(days, today);
  const first = days[today]?.done || now.getHours() >= HOUR ? 1 : 0;
  for (let i = first; i < first + DAYS_AHEAD; i++) {
    const [year, month, date] = addDays(today, i).split('-').map(Number);
    // Only the next reminder can still save the streak. If today was missed, tomorrow's cannot.
    const alive = streak > 0 && i === first && (i === 0 || days[today]?.done);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: alive ? `Keep your ${streak}-day streak!` : 'Time for today’s practice',
        body: alive ? 'Finish one stage today to keep it going.' : 'Di has a few questions ready for you.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(year, month - 1, date, HOUR),
        channelId: CHANNEL,
      },
    });
  }
}
