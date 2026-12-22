import { euro, euroSigned, monthDe, percent, percentSigned } from '../lib/format';
import type { Result } from '../lib/performance';
import { Delta } from './Delta';

export function Metrics({ result, benchmark }: { result: Result; benchmark: Result }) {
  const month = (m: Result['best']) =>
    m ? <><Delta value={m.value} text={percentSigned(m.value)} /><small>{monthDe(m.month)}{m.partial && ' (angebrochen)'}</small></> : '–';
  const gap = result.endValue - benchmark.endValue;
  return (
    <dl className="metrics">
      <div><dt>Endwert</dt><dd>{euro(result.endValue)}<small>eingezahlt {euro(result.totalInvested)}</small></dd></div>
      <div><dt>Gewinn / Verlust</dt><dd><Delta value={result.gain} text={percentSigned(result.totalReturn)} /><small>{euroSigned(result.gain)}</small></dd></div>
      <div><dt>Größter Verlust zwischendurch</dt><dd>{percent(result.maxDrawdown)}<small>Max Drawdown</small></dd></div>
      <div><dt>Schwankung</dt><dd>{percent(result.volatility)}<small>Volatilität pro Jahr</small></dd></div>
      <div><dt>Bester Monat</dt><dd>{month(result.best)}</dd></div>
      <div><dt>Schlechtester Monat</dt><dd>{month(result.worst)}</dd></div>
      <div><dt>Gegen MSCI World</dt><dd><Delta value={gap} text={euroSigned(gap)} /><small>MSCI World: {percentSigned(benchmark.totalReturn)}</small></dd></div>
    </dl>
  );
}
