import type { Position } from './types';

/** Skaliert die Gewichte auf ganze Prozente mit Summe 100 (größte Reste zuerst). */
export function normalizeWeights(positions: Position[]): Position[] {
  const total = positions.reduce((sum, p) => sum + p.weight, 0);
  const exact = positions.map((p) => (total > 0 ? (p.weight / total) * 100 : 100 / positions.length));
  const weights = exact.map(Math.floor);
  const rest = positions.length ? 100 - weights.reduce((a, b) => a + b, 0) : 0;
  exact
    .map((value, i) => ({ i, fraction: value - weights[i] }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i)
    .slice(0, rest)
    .forEach(({ i }) => weights[i]++);
  return positions.map((p, i) => ({ ticker: p.ticker, weight: weights[i] }));
}
