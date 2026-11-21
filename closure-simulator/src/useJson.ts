import { useEffect, useState } from 'react';

export function useJson<T>(name: string, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || data) return;
    setError(null); // a new name retries
    fetch(`${import.meta.env.BASE_URL}data/${name}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [name, enabled, data]);
  return [data, error] as const;
}
