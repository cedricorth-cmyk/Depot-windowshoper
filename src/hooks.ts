import { useEffect, useRef, useState } from 'react';
import { todayBerlin } from './lib/dates';
import { buildMarket, type Market } from './lib/performance';
import type { PriceData } from './lib/types';
import { assetByTicker, universe } from './lib/universe';
import { parseState, serializeState, type AppState } from './lib/urlState';

/** Das heutige Datum; springt auch in einem über Nacht offenen Tab weiter. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayBerlin());
  useEffect(() => {
    const check = () => setToday(todayBerlin());
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** Lädt die Kurse, bei jedem Tageswechsel neu. Ein alter Stand bleibt bei Fehlern sichtbar. */
export function useMarket(today: string) {
  const [market, setMarket] = useState<Market | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    fetch(`${import.meta.env.BASE_URL}data/prices.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<PriceData>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => current && setMarket(buildMarket(data, universe)))
      .catch((e: Error) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [today, attempt]);
  return { market, error, retry: () => setAttempt((n) => n + 1) };
}

/** Zustand der App, gespiegelt in der Adresszeile. */
export function useAppState(today: string, market: Market) {
  const [state, setState] = useState<AppState>(() =>
    parseState(location.search, today, (t) => assetByTicker.has(t) && !!market.prices[t]),
  );
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    // Verzögert: Browser begrenzen, wie oft die Adresse geändert werden darf (Schieberegler!).
    timer.current = setTimeout(() => history.replaceState(null, '', serializeState(state) || location.pathname), 300);
    return () => clearTimeout(timer.current);
  }, [state]);
  const patch = (change: Partial<AppState>) => setState((old) => ({ ...old, ...change }));
  return [state, patch] as const;
}

/** true, sobald das Element in die Nähe des sichtbaren Bereichs kommt. */
export function useNearViewport<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return [ref, near] as const;
}
