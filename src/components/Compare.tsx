import { useMemo } from 'react';
import { euro, percent, percentSigned } from '../lib/format';
import type { Result } from '../lib/performance';
import type { VariantId } from '../lib/variants';
import { ValueChart } from './Charts';
import { variantColors } from './classes';
import { Delta } from './Delta';
import { benchmarkLine, type Depot } from './depot';

export function Compare({ depots, benchmark, dates, selectedId, onSelect, onDetails }: {
  depots: Depot[]; benchmark: Result; dates: string[]; selectedId: VariantId;
  onSelect: (id: VariantId) => void; onDetails: () => void;
}) {
  const lines = useMemo(
    () => [
      ...depots.map((d) => ({
        id: d.variant.id, label: d.variant.name, color: variantColors[d.variant.id],
        values: d.result.values, faded: d.variant.id !== selectedId,
      })),
      benchmarkLine(benchmark),
    ],
    [depots, benchmark, selectedId],
  );
  return (
    <section aria-labelledby="compare-title">
      <h2 id="compare-title">Alle Varianten im Vergleich</h2>
      <div className="cards">
        {depots.map(({ variant, result, roll }) => (
          <button type="button" key={variant.id} className="variant" aria-pressed={variant.id === selectedId} onClick={() => onSelect(variant.id)}>
            <span className="name">
              <span className="swatch" style={{ background: variantColors[variant.id] }} />{variant.name}
              {roll > 0 && <span className="badge">gewürfelt</span>}
            </span>
            <span className="ret"><Delta value={result.gain} text={percentSigned(result.totalReturn)} /></span>
            <span className="end">{euro(result.endValue)}</span>
            <span className="muted drawdown">Max Drawdown {percent(result.maxDrawdown)}</span>
            <span className="muted small summary">{variant.summary}</span>
          </button>
        ))}
      </div>
      <div className="card">
        <ValueChart dates={dates} label="Verlauf aller Varianten" lines={lines} toggle />
        <p className="muted small">Die gewählte Variante ist hervorgehoben. Tippe auf einen Namen in der Legende, um eine Linie auszublenden.</p>
        <button type="button" onClick={onDetails}>{depots.find((d) => d.variant.id === selectedId)!.variant.name} im Detail ↓</button>
      </div>
    </section>
  );
}
