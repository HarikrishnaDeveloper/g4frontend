import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '@/lib/streak';

function subscribe(onChange: () => void) {
  const state = AppState.addEventListener('change', onChange);
  const timer = setInterval(onChange, 60_000);
  return () => {
    state.remove();
    clearInterval(timer);
  };
}
const today = () => dayKey(new Date());

/** Today's date, which moves on at midnight even while the app stays open. */
export const useToday = () => useSyncExternalStore(subscribe, today, today);
