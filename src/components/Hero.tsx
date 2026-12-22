import { dateDe, percentSigned } from '../lib/format';
import type { Result } from '../lib/performance';
import { assetByTicker } from '../lib/universe';
import { Donut, ValueChart } from './Charts';
import { Delta } from './Delta';
import { depotLines, sentence, type Depot } from './depot';

export function Hero({ depot, benchmark, date, dates, plan, onDetails }: {
  depot: Depot; benchmark: Result; date: string; dates: string[]; plan: boolean; onDetails: () => void;
}) {
  const { variant, result } = depot;
  const holdings = [...result.positions].sort((a, b) => b.weight - a.weight);
  return (
    <section className="card hero" aria-labelledby="hero-title">
      <p className="eyebrow">Depot des Tages · {dateDe(date)}</p>
      <h2 id="hero-title">{variant.name}</h2>
      <p className="big">{sentence(result, plan)}</p>
      <p className="bigdelta">
        <Delta value={result.gain} text={percentSigned(result.totalReturn)} />
        <span className="muted">MSCI World: {percentSigned(benchmark.totalReturn)}</span>
      </p>
      <h3>Das steckt drin</h3>
      <ul className="holdings">
        {holdings.map((p) => (
          <li key={p.ticker}>{assetByTicker.get(p.ticker)!.name} <strong>{p.weight.toLocaleString('de-DE')} %</strong></li>
        ))}
      </ul>
      <div className="split">
        <ValueChart dates={dates} label={`Verlauf ${variant.name} gegen MSCI World`} lines={depotLines(depot, benchmark, plan)} />
        <Donut positions={result.positions} />
      </div>
      <button type="button" className="primary" onClick={onDetails}>Ergebnis je Position ansehen</button>
    </section>
  );
}
