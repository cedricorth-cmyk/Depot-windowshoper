import { useState } from 'react';
import type { Result } from '../lib/performance';
import { serializeState, type AppState } from '../lib/urlState';
import { Donut, ValueChart } from './Charts';
import { depotLines, sentence, type Depot } from './depot';
import { Metrics } from './Metrics';
import { Positions } from './Positions';

export function Detail({ depot, benchmark, dates, plan, state, date, shownAbove, onRoll, onMix }: {
  depot: Depot; benchmark: Result; dates: string[]; plan: boolean; state: AppState; date: string;
  /** Diagramme stehen schon beim Depot des Tages */
  shownAbove: boolean; onRoll: (roll: number) => void; onMix: () => void;
}) {
  const { variant, result, roll } = depot;
  const [copied, setCopied] = useState(false);
  const share = async () => {
    // Beim Teilen wird auch das heutige Datum festgehalten.
    const url = location.origin + location.pathname + serializeState({ ...state, date, variant: variant.id });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      window.prompt('Link zum Kopieren:', url);
    }
  };
  return (
    <section className="card" id="detail" aria-labelledby="detail-title">
      <header className="head">
        <div>
          <h2 id="detail-title">{variant.name} im Detail</h2>
          <p className="muted">{variant.summary}{roll > 0 && ` · Wurf Nr. ${roll + 1}`}</p>
        </div>
        <div className="actions">
          <button type="button" className="primary" onClick={() => onRoll(roll + 1)}>⚄ Nochmal würfeln</button>
          {roll > 0 && <button type="button" onClick={() => onRoll(0)}>Zurück zum Tagesvorschlag</button>}
          <button type="button" onClick={onMix}>Selbst mischen</button>
          <button type="button" onClick={share}>{copied ? 'Link kopiert ✓' : 'Link teilen'}</button>
        </div>
      </header>
      <p className="big" aria-live="polite">{sentence(result, plan)}</p>
      <Metrics result={result} benchmark={benchmark} />
      {!shownAbove && (
        <div className="split">
          <ValueChart dates={dates} label={`Verlauf ${variant.name} gegen MSCI World`} lines={depotLines(depot, benchmark, plan)} />
          <Donut positions={result.positions} />
        </div>
      )}
      <div className="scroll"><Positions result={result} /></div>
    </section>
  );
}
