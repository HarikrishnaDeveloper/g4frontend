import { useEffect } from 'react';
import { AppState } from 'react-native';

import { addStudyTime } from '@/lib/store';

/** Counts the time a screen is open towards the daily goal, but not while the app is in the background. */
export function useStudyTime() {
  useEffect(() => {
    let since: number | null = Date.now();
    const stop = () => {
      if (since !== null) addStudyTime(Math.round((Date.now() - since) / 1000));
      since = null;
    };
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') since ??= Date.now();
      else stop();
    });
    return () => {
      state.remove();
      stop();
    };
  }, []);
}
