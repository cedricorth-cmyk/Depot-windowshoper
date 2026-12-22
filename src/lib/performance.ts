import { addDays, addMonths, toMs } from './dates';
import type { Position, PriceData, Series, Universe } from './types';

export interface Settings {
  capital: number;
  mode: 'lump' | 'plan';
  rate: number;
}

export interface Market {
  /** Börsentage im Betrachtungszeitraum */
  dates: string[];
  /** Kurse in Euro je Ticker, auf `dates` ausgerichtet */
  prices: Record<string, number[]>;
  /** jüngster Kurs irgendeiner Reihe */
  latest: string;
  /** Ticker und Währungen, die den Zeitraum begrenzen, weil ihre Kurse älter sind */
  behind: string[];
  /** Ticker ohne aktuelle Kurse (z. B. von der Börse genommen); sie werden ausgelassen */
  dead: string[];
}

/** Ab so vielen Tagen Rückstand gilt eine Reihe als tot und hält die übrigen nicht mehr auf. */
export const DEAD_AFTER_DAYS = 14;

export interface PositionResult extends Position {
  ownReturn: number;
  invested: number;
  value: number;
  contribution: number;
}

export interface MonthReturn {
  month: string;
  value: number;
  /** nur ein Teil des Kalendermonats liegt im Zeitraum */
  partial: boolean;
}

export interface Result {
  dates: string[];
  values: number[];
  invested: number[];
  totalInvested: number;
  endValue: number;
  gain: number;
  totalReturn: number;
  maxDrawdown: number;
  volatility: number;
  months: MonthReturn[];
  best: MonthReturn | null;
  worst: MonthReturn | null;
  positions: PositionResult[];
}

/** Legt eine Kursreihe auf die Tage `grid`; fehlende Tage erhalten den letzten bekannten Kurs. */
export function forwardFill(series: Series, grid: string[]): (number | undefined)[] {
  let i = 0;
  let last: number | undefined;
  return grid.map((date) => {
    while (i < series.dates.length && series.dates[i] <= date) last = series.close[i++];
    return last;
  });
}

/** Fremdwährungskurs in Euro. `rate` = Einheiten Fremdwährung je 1 Euro (z. B. EURUSD). */
export function toEur(native: number, rate: number): number {
  return native / rate;
}

export function buildMarket(data: PriceData, universe: Universe): Market {
  const lastOf = (s: Series) => s.dates.at(-1) ?? '';
  const latest = [...Object.values(data.series), ...Object.values(data.fx)]
    .map(lastOf)
    .reduce((a, b) => (a > b ? a : b), '');
  const alive = (s: Series | undefined) => !!s && lastOf(s) >= addDays(latest || '1970-01-01', -DEAD_AFTER_DAYS);
  if (!alive(data.series[universe.benchmark])) throw new Error('Keine aktuellen Kurse für den Vergleichsmaßstab.');
  const series = Object.entries(data.series).filter(([, s]) => alive(s));
  const fxRates = Object.entries(data.fx).filter(([, s]) => alive(s));

  // Gemeinsames Ende: der letzte Tag, für den alle Börsenwerte Kurse haben.
  // Krypto handelt rund um die Uhr und zählt erst am Folgetag, deshalb ausgenommen.
  const crypto = new Set(universe.assets.filter((a) => a.group === 'crypto').map((a) => a.ticker));
  const lastDates: [string, string][] = [
    ...series.filter(([t]) => !crypto.has(t)).map(([t, s]): [string, string] => [t, lastOf(s)]),
    ...fxRates.map(([code, s]): [string, string] => [code, lastOf(s)]),
  ];
  const end = lastDates.map(([, d]) => d).reduce((a, b) => (a < b ? a : b));
  const newest = lastDates.map(([, d]) => d).reduce((a, b) => (a > b ? a : b));
  const behind = newest > end ? lastDates.filter(([, d]) => d === end).map(([t]) => t) : [];
  const startTarget = addMonths(end, -12);
  // Alle Tage, an denen irgendeine Börse einen Kurs hat: Feiertage oder Lücken
  // einer einzelnen Reihe füllt forwardFill mit dem letzten bekannten Kurs.
  const tradingDays = new Set(series.filter(([t]) => !crypto.has(t)).flatMap(([, s]) => s.dates));
  const all = [...tradingDays].filter((d) => d <= end).sort();
  let first = 0;
  while (first + 1 < all.length && all[first + 1] <= startTarget) first++;
  const dates = all.slice(first);

  const prices: Market['prices'] = {};
  for (const [ticker, entry] of series) {
    const native = forwardFill(entry, dates);
    let rates: (number | undefined)[] | null = null;
    if (entry.currency !== 'EUR') {
      const fx = fxRates.find(([code]) => code === entry.currency)?.[1];
      if (!fx) continue;
      rates = forwardFill(fx, dates);
    }
    const eur = native.map((v, i) => {
      if (v === undefined) return undefined;
      if (!rates) return v;
      return rates[i] === undefined ? undefined : toEur(v, rates[i]!);
    });
    if (eur.every((v) => v !== undefined)) prices[ticker] = eur as number[];
  }
  const dead = Object.keys(data.series).filter((t) => !prices[t]);
  return { dates, prices, latest: newest, behind, dead };
}

/** Tag-Indizes, an denen beim Sparplan eingezahlt wird: 12 Raten im Monatsabstand. */
export function savingDays(dates: string[]): number[] {
  const days: number[] = [];
  for (let month = 0; month < 12; month++) {
    const target = addMonths(dates[0], month);
    const index = dates.findIndex((d) => d >= target);
    if (index >= 0) days.push(index);
  }
  return days;
}

export function maxDrawdown(index: number[]): number {
  let peak = index[0];
  let worst = 0;
  for (const value of index) {
    peak = Math.max(peak, value);
    worst = Math.min(worst, value / peak - 1);
  }
  return worst;
}

export function volatility(index: number[]): number {
  const returns = index.slice(1).map((v, i) => v / index[i] - 1);
  if (returns.length < 2) return 0;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance * 252);
}

function hasLaterWeekdayInMonth(date: string): boolean {
  for (let next = addDays(date, 1); next.slice(0, 7) === date.slice(0, 7); next = addDays(next, 1)) {
    const weekday = new Date(toMs(next)).getUTCDay();
    if (weekday !== 0 && weekday !== 6) return true;
  }
  return false;
}

export function monthReturns(dates: string[], index: number[]): MonthReturn[] {
  const result: MonthReturn[] = [];
  let base = index[0];
  for (let i = 1; i < dates.length; i++) {
    const month = dates[i].slice(0, 7);
    if (i === dates.length - 1 || dates[i + 1].slice(0, 7) !== month) {
      const startsLate = result.length === 0 && dates[0].slice(0, 7) === month;
      const endsEarly = i === dates.length - 1 && hasLaterWeekdayInMonth(dates[i]);
      result.push({ month, value: index[i] / base - 1, partial: startsLate || endsEarly });
      base = index[i];
    }
  }
  return result;
}

export function evaluate(positions: Position[], market: Market, settings: Settings): Result {
  const { dates } = market;
  const total = positions.reduce((sum, p) => sum + p.weight, 0);
  if (Math.abs(total - 100) > 1e-6) throw new Error('Die Gewichte müssen zusammen 100 % ergeben.');
  const series = positions.map((p) => {
    const prices = market.prices[p.ticker];
    if (!prices) throw new Error(`Für ${p.ticker} liegen keine vollständigen Kurse vor.`);
    return prices;
  });

  const contributions = new Map<number, number>();
  if (settings.mode === 'lump') contributions.set(0, settings.capital);
  else for (const day of savingDays(dates)) contributions.set(day, (contributions.get(day) ?? 0) + settings.rate);

  const units = positions.map(() => 0);
  const values: number[] = [];
  const invested: number[] = [];
  const index: number[] = []; // zeitgewichtet: Einzahlungen verfälschen Verlust und Schwankung nicht
  let paid = 0;

  dates.forEach((_, day) => {
    const before = units.reduce((sum, u, p) => sum + u * series[p][day], 0);
    index.push(day === 0 ? 1 : index[day - 1] * (values[day - 1] > 0 ? before / values[day - 1] : 1));
    const amount = contributions.get(day) ?? 0;
    if (amount) positions.forEach((p, i) => (units[i] += (amount * p.weight) / 100 / series[i][day]));
    paid += amount;
    values.push(before + amount);
    invested.push(paid);
  });

  const endValue = values.at(-1)!;
  const months = monthReturns(dates, index);
  const byValue = [...months].sort((a, b) => a.value - b.value);

  return {
    dates, values, invested,
    totalInvested: paid,
    endValue,
    gain: endValue - paid,
    totalReturn: endValue / paid - 1,
    maxDrawdown: maxDrawdown(index),
    volatility: volatility(index),
    months,
    best: byValue.at(-1) ?? null,
    worst: byValue[0] ?? null,
    positions: positions.map((p, i) => {
      const value = units[i] * series[i].at(-1)!;
      const own = (paid * p.weight) / 100;
      return { ...p, ownReturn: series[i].at(-1)! / series[i][0] - 1, invested: own, value, contribution: value - own };
    }),
  };
}
