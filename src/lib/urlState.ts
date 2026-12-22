import { isIsoDate } from './dates';
import type { Settings } from './performance';
import type { Position } from './types';
import { variantById, type VariantId } from './variants';

export interface AppState extends Settings {
  date: string;
  /** null = Variante des Tages */
  variant: VariantId | null;
  rolls: Partial<Record<VariantId, number>>;
  /** null = „Selbst mischen“ ist geschlossen */
  mix: Position[] | null;
}

export const LIMITS = { capital: [100, 10_000_000], rate: [10, 100_000] } as const;
export const DEFAULTS: Settings = { capital: 10_000, mode: 'lump', rate: 500 };

const number = (value: string | null, fallback: number, [min, max]: readonly [number, number]) => {
  const n = Number(value);
  return value && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

export function parseState(search: string, today: string, known: (ticker: string) => boolean): AppState {
  const q = new URLSearchParams(search);
  const date = q.get('d') ?? '';
  const rolls: AppState['rolls'] = {};
  for (const part of (q.get('r') ?? '').split(',')) {
    const [id, n] = part.split(':');
    const roll = Number(n);
    if (variantById(id) && Number.isInteger(roll) && roll > 0) rolls[id as VariantId] = roll;
  }
  let mix: Position[] | null = null;
  if (q.has('m')) {
    const seen = new Set<string>();
    mix = [];
    for (const part of q.get('m')!.split(',')) {
      const split = part.lastIndexOf(':');
      const ticker = part.slice(0, split);
      const weight = Number(part.slice(split + 1));
      if (split > 0 && known(ticker) && !seen.has(ticker) && weight >= 0 && weight <= 100) {
        seen.add(ticker);
        mix.push({ ticker, weight });
      }
    }
  }
  return {
    date: isIsoDate(date) && date <= today ? date : today,
    variant: variantById(q.get('v') ?? '')?.id ?? null,
    rolls,
    mix,
    capital: number(q.get('k'), DEFAULTS.capital, LIMITS.capital),
    mode: q.get('s') === 'plan' ? 'plan' : 'lump',
    rate: number(q.get('sp'), DEFAULTS.rate, LIMITS.rate),
  };
}

/** `pinDate` hält beim Teilen auch das heutige Datum fest. */
export function serializeState(state: AppState, today: string, pinDate = false): string {
  const q = new URLSearchParams();
  if (pinDate || state.date !== today) q.set('d', state.date);
  if (state.variant) q.set('v', state.variant);
  const rolls = Object.entries(state.rolls).filter(([, n]) => n);
  if (rolls.length) q.set('r', rolls.map(([id, n]) => `${id}:${n}`).join(','));
  if (state.mix) q.set('m', state.mix.map((p) => `${p.ticker}:${p.weight}`).join(','));
  if (state.capital !== DEFAULTS.capital) q.set('k', String(state.capital));
  if (state.mode === 'plan') q.set('s', 'plan');
  if (state.rate !== DEFAULTS.rate) q.set('sp', String(state.rate));
  const text = q.toString().replace(/%3A/g, ':').replace(/%2C/g, ',');
  return text ? `?${text}` : '';
}
