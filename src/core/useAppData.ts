import { useCallback, useEffect, useState } from 'react';
import { loadData, onDataChanged, saveData } from './storage';
import type { AppData } from './types';

export type Update = <K extends keyof AppData>(key: K, change: AppData[K] | ((current: AppData[K]) => AppData[K])) => void;

export function useAppData() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadData().then(setData, (e) => setError(String(e)));
    return onDataChanged((patch) => setData((current) => current && { ...current, ...patch }));
  }, []);

  const update = useCallback<Update>((key, change) => {
    setData((current) => {
      if (!current) return current;
      const value = typeof change === 'function' ? change(current[key]) : change;
      saveData(key, value).then(() => setError(''), (e) => setError(`Your last change was not saved: ${e}`));
      return { ...current, [key]: value };
    });
  }, []);

  return { data, update, error };
}
