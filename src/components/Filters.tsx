import { addDays } from '../lib/dates';
import { LIMITS, type AppState } from '../lib/urlState';
import { AmountField } from './NumberField';

export function Filters({ state, today, date, patch }: {
  state: AppState; today: string; date: string; patch: (change: Partial<AppState>) => void;
}) {
  const plan = state.mode === 'plan';
  const earliest = addDays(today, -365);
  // Ein anderer Tag bringt neue Depots, alte Würfe gehören nicht dazu.
  const go = (next: string) => patch({ date: next >= today ? null : next, rolls: {} });
  return (
    <div className="filters">
      <div className="field datefield">
        <label htmlFor="date">Vorschlag vom</label>
        <div className="stepper">
          <button type="button" aria-label="Einen Tag zurück" disabled={date <= earliest} onClick={() => go(addDays(date, -1))}>‹</button>
          <input id="date" type="date" value={date} max={today} min={earliest} onChange={(e) => e.target.value && go(e.target.value)} />
          <button type="button" aria-label="Einen Tag vor" disabled={date >= today} onClick={() => go(addDays(date, 1))}>›</button>
        </div>
      </div>
      <fieldset className="segmented">
        <legend>Anlageart</legend>
        <label><input type="radio" name="mode" checked={!plan} onChange={() => patch({ mode: 'lump' })} /><span>Einmalanlage</span></label>
        <label><input type="radio" name="mode" checked={plan} onChange={() => patch({ mode: 'plan' })} /><span>Sparplan</span></label>
      </fieldset>
      {plan
        ? <AmountField key="rate" label="Sparrate pro Monat (€)" value={state.rate} limits={LIMITS.rate} onCommit={(rate) => patch({ rate })} />
        : <AmountField key="capital" label="Startkapital (€)" value={state.capital} limits={LIMITS.capital} onCommit={(capital) => patch({ capital })} />}
    </div>
  );
}
