import { euroSigned, percentSigned } from '../lib/format';
import type { Result } from '../lib/performance';
import { assetByTicker } from '../lib/universe';
import { Delta } from './Delta';

export function Positions({ result }: { result: Result }) {
  const rows = [...result.positions].sort((a, b) => b.weight - a.weight || b.ownReturn - a.ownReturn);
  const returns = rows.map((r) => r.ownReturn);
  const top = rows.length > 1 ? Math.max(...returns) : NaN;
  const flop = rows.length > 1 ? Math.min(...returns) : NaN;
  return (
    <table className="positions">
      <thead><tr><th>Position</th><th>Gewicht</th><th>Eigene Rendite</th><th>Beitrag</th></tr></thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.ticker}>
            <th>
              {assetByTicker.get(p.ticker)!.name}
              <small>{p.ticker}</small>
              {p.ownReturn === top && <span className="badge">★ Top</span>}
              {p.ownReturn === flop && <span className="badge">⚑ Flop</span>}
            </th>
            <td>{p.weight.toLocaleString('de-DE')} %</td>
            <td><Delta value={p.ownReturn} text={percentSigned(p.ownReturn)} /></td>
            <td><Delta value={p.contribution} text={euroSigned(p.contribution)} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr><th>Zusammen</th><td>100 %</td><td /><td><Delta value={result.gain} text={euroSigned(result.gain)} /></td></tr></tfoot>
    </table>
  );
}
