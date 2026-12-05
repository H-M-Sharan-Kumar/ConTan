import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type DependencyList } from 'react';

// Loads on focus (so screens pick up changes made elsewhere) and supports pull-to-refresh.
export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);
  useFocusEffect(useCallback(() => { load().then(setData); }, [load]));
  const reload = useCallback(async () => {
    setRefreshing(true);
    setData(await load());
    setRefreshing(false);
  }, [load]);
  return { data, setData, loading: data === null, refreshing, reload };
}
