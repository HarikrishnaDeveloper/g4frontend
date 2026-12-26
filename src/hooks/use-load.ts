import { useCallback, useEffect, useState } from 'react';

type State<T> = { key: string; data: T | null; error: boolean };

/** Runs `load` whenever `key` changes. `load` must depend only on `key`. */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<T>>({ key, data: null, error: false });

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ key, data, error: false }),
      () => active && setState({ key, data: null, error: true })
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, error: false }));
    setAttempt((n) => n + 1);
  }, []);

  const current = state.key === key;
  return { data: current ? state.data : null, error: current && state.error, reload };
}
