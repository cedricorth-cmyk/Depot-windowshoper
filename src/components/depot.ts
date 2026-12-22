import { euro } from '../lib/format';
import { savingDays, type Result } from '../lib/performance';
import type { Variant } from '../lib/variants';
import type { ChartLine } from './Charts';
import { variantColors } from './classes';

export interface Depot {
  variant: Variant;
  result: Result;
  /** 0 = Tagesvorschlag, sonst neu gewürfelt */
  roll: number;
}

export const sentence = (r: Result, plan: boolean) =>
  plan
    ? `Aus ${euro(r.totalInvested)} in ${savingDays(r.dates).length} Sparraten wären ${euro(r.endValue)} geworden.`
    : `Aus ${euro(r.totalInvested)} wären ${euro(r.endValue)} geworden.`;

export const benchmarkLine = (benchmark: Result): ChartLine =>
  ({ id: 'benchmark', label: 'MSCI World', color: 'var(--muted)', values: benchmark.values, dashed: true });

export const depotLines = ({ variant, result }: Depot, benchmark: Result, plan: boolean): ChartLine[] => [
  { id: 'depot', label: variant.name, color: variantColors[variant.id], values: result.values },
  benchmarkLine(benchmark),
  ...(plan ? [{ id: 'paid', label: 'Eingezahlt', color: 'var(--axis)', values: result.invested }] : []),
];
