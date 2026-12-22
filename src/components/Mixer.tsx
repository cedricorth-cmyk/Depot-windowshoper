import { useMemo } from 'react';
import { evaluate, type Market, type Result, type Settings } from '../lib/performance';
import type { Position } from '../lib/types';
import { assetByTicker, universe } from '../lib/universe';
import { normalizeWeights } from '../lib/weights';
import { Donut, ValueChart } from './Charts';
import { Metrics } from './Metrics';
import { WeightInput } from './NumberField';
import { Positions } from './Positions';

export function Mixer({ mix, onChange, onClose, market, settings, benchmark, source, sourceName }: {
  mix: Position[]; onChange: (mix: Position[]) => void; onClose: () => void;
  market: Market; settings: Settings; benchmark: Result; source: Result; sourceName: string;
}) {
  const sum = Math.round(mix.reduce((s, p) => s + p.weight, 0) * 100) / 100;
  const valid = sum === 100;
  const result = useMemo(
    () => (valid ? evaluate(mix.filter((p) => p.weight > 0), market, settings) : null),
    [valid, mix, market, settings],
  );
  const free = universe.assets.filter((a) => market.prices[a.ticker] && !mix.some((p) => p.ticker === a.ticker));
  const set = (ticker: string, weight: number) =>
    onChange(mix.map((p) => (p.ticker === ticker ? { ticker, weight: Math.min(100, Math.max(0, weight || 0)) } : p)));

  return (
    <section className="card" id="mixer" aria-labelledby="mixer-title">
      <header className="head">
        <h2 id="mixer-title">Selbst mischen</h2>
        <button type="button" onClick={onClose}>Schließen</button>
      </header>
      <ul className="mix">
        {mix.map((p) => {
          const name = assetByTicker.get(p.ticker)!.name;
          return (
            <li key={p.ticker}>
              <span>{name}</span>
              <input type="range" min={0} max={100} step={1} value={p.weight} aria-label={`Gewicht ${name}`}
                onChange={(e) => set(p.ticker, Number(e.target.value))} />
              <label><WeightInput label={`Gewicht ${name} in Prozent`} value={p.weight} onChange={(n) => set(p.ticker, n)} /> %</label>
              <button type="button" aria-label={`${name} entfernen`} onClick={() => onChange(mix.filter((x) => x.ticker !== p.ticker))}>✕</button>
            </li>
          );
        })}
      </ul>
      <div className="mixfoot">
        <select aria-label="Position hinzufügen" value="" onChange={(e) => onChange([...mix, { ticker: e.target.value, weight: 0 }])}>
          <option value="">+ Position hinzufügen …</option>
          {free.map((a) => <option key={a.ticker} value={a.ticker}>{a.name} ({a.ticker})</option>)}
        </select>
        {!valid && mix.length > 0 && (
          <button type="button" onClick={() => onChange(normalizeWeights(mix))}>Auf 100 % anpassen</button>
        )}
        <p className={valid ? 'sum ok' : 'sum'} role="status">
          {valid ? '✓ Summe 100 %' : `⚠ Summe ${sum.toLocaleString('de-DE')} % – es müssen 100 % sein (${sum < 100 ? `${(100 - sum).toLocaleString('de-DE')} % fehlen` : `${(sum - 100).toLocaleString('de-DE')} % zu viel`})`}
        </p>
      </div>
      {result && (
        <>
          <Metrics result={result} benchmark={benchmark} />
          <ValueChart dates={result.dates} label="Verlauf deines Mixes" lines={[
            { id: 'mix', label: 'Dein Mix', color: 'var(--blue)', values: result.values },
            { id: 'source', label: sourceName, color: 'var(--orange)', values: source.values },
            { id: 'benchmark', label: 'MSCI World', color: 'var(--muted)', values: benchmark.values, dashed: true },
          ]} />
          <Donut positions={result.positions} />
          <div className="scroll"><Positions result={result} /></div>
        </>
      )}
    </section>
  );
}
