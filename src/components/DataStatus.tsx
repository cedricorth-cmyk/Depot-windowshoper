import { diffDays } from '../lib/dates';
import { dateDe } from '../lib/format';
import type { Market } from '../lib/performance';
import { assetByTicker } from '../lib/universe';

export function DataStatus({ market, today, past }: { market: Market; today: string; past: boolean }) {
  const asOf = market.dates.at(-1)!;
  const age = diffDays(today, asOf);
  const behind = market.behind.map((t) => assetByTicker.get(t)?.name ?? `Wechselkurs ${t}`);
  const dead = market.dead.map((t) => assetByTicker.get(t)?.name).filter(Boolean);
  return (
    <>
      <p className="stand">
        Kurse bis <strong>{dateDe(asOf)}</strong> · Zeitraum {dateDe(market.dates[0])} – {dateDe(asOf)} · ohne Steuern und Ordergebühren
        {past && ' · früherer Vorschlag, Ergebnis mit heutigem Datenstand'}
      </p>
      {age > 4 && (
        <p className="warning" role="alert">
          ⚠ Der letzte vollständige Kurstag ist {age} Tage her. Entweder liefert die Quelle noch nicht alle Kurse oder der nächtliche Abruf ist ausgefallen.
        </p>
      )}
      {dead.length > 0 && <p className="stand">Ohne aktuelle Kurse und deshalb zurzeit nicht dabei: {dead.join(', ')}.</p>}
      {behind.length > 0 && (
        <details className="behind">
          <summary>Teils gibt es schon Kurse bis {dateDe(market.latest)}. Warum nicht überall?</summary>
          <p>Damit alle Depots denselben Zeitraum haben, zählt der letzte Tag, den alle abdecken. Noch nicht weiter sind: {behind.join(', ')}.</p>
        </details>
      )}
    </>
  );
}
