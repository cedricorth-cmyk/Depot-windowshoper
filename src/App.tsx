import { useEffect, useMemo, useState } from 'react';
import { variantColors } from './components/classes';
import { Delta } from './components/Delta';
import { Donut } from './components/Donut';
import { Metrics } from './components/Metrics';
import { Mixer } from './components/Mixer';
import { Positions } from './components/Positions';
import { ValueChart, type ChartLine } from './components/ValueChart';
import { addDays, diffDays, todayBerlin } from './lib/dates';
import { dateDe, euro, percent, percentSigned } from './lib/format';
import { generatePortfolio, variantOfTheDay } from './lib/generate';
import { buildMarket, evaluate, savingDays, type Market, type Result } from './lib/performance';
import type { PriceData } from './lib/types';
import { assetByTicker, universe } from './lib/universe';
import { LIMITS, parseState, serializeState, type AppState } from './lib/urlState';
import { variants, type VariantId } from './lib/variants';

type Load = { market: Market } | { error: string } | null;

function useMarket(): Load {
  const [load, setLoad] = useState<Load>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/prices.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<PriceData>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setLoad({ market: buildMarket(data, universe) }))
      .catch((e: Error) => setLoad({ error: e.message }));
  }, []);
  return load;
}

function NumberField({ label, value, limits, onCommit }: {
  label: string; value: number; limits: readonly [number, number]; onCommit: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Math.round(Number(text));
    if (text && Number.isFinite(n)) {
      const clamped = Math.min(limits[1], Math.max(limits[0], n));
      setText(String(clamped));
      onCommit(clamped);
    } else setText(String(value));
  };
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" inputMode="numeric" value={text} min={limits[0]} max={limits[1]}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
    </label>
  );
}

function ThemeButton() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? '');
  const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  return (
    <button type="button" onClick={() => {
      const next = dark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch { /* ohne Speicher gilt die Wahl nur jetzt */ }
      setTheme(next);
    }}>{dark ? '☀ Hell' : '☾ Dunkel'}</button>
  );
}

const sentence = (r: Result, plan: boolean) =>
  plan
    ? `Aus ${euro(r.totalInvested)} in ${savingDays(r.dates).length} Sparraten wären ${euro(r.endValue)} geworden.`
    : `Aus ${euro(r.totalInvested)} wären ${euro(r.endValue)} geworden.`;

function Dashboard({ market }: { market: Market }) {
  const today = todayBerlin();
  const known = (t: string) => assetByTicker.has(t) && !!market.prices[t];
  const [state, setState] = useState<AppState>(() => parseState(location.search, today, known));
  const [copied, setCopied] = useState('');
  const patch = (change: Partial<AppState>) => setState((old) => ({ ...old, ...change }));

  useEffect(() => {
    history.replaceState(null, '', serializeState(state, today) || location.pathname);
  }, [state, today]);

  const settings = useMemo(() => ({ capital: state.capital, mode: state.mode, rate: state.rate }), [state.capital, state.mode, state.rate]);
  const benchmark = useMemo(() => evaluate([{ ticker: universe.benchmark, weight: 100 }], market, settings), [market, settings]);
  const depots = useMemo(
    () => variants.map((variant) => ({
      variant,
      result: evaluate(generatePortfolio(variant, state.date, state.rolls[variant.id] ?? 0, universe), market, settings),
    })),
    [market, settings, state.date, state.rolls],
  );

  const dayId = variantOfTheDay(state.date);
  const selectedId = state.variant ?? dayId;
  const day = depots.find((d) => d.variant.id === dayId)!;
  const selected = depots.find((d) => d.variant.id === selectedId)!;
  const plan = state.mode === 'plan';
  const roll = state.rolls[selectedId] ?? 0;

  const depotLines = ({ variant, result }: (typeof depots)[number]): ChartLine[] => [
    { id: 'depot', label: variant.name, color: variantColors[variant.id], values: result.values },
    { id: 'benchmark', label: 'MSCI World', color: 'var(--muted)', values: benchmark.values, dashed: true },
    ...(plan ? [{ id: 'paid', label: 'Eingezahlt', color: 'var(--axis)', values: result.invested }] : []),
  ];
  const compareLines = useMemo<ChartLine[]>(
    () => [
      ...depots.map((d) => ({ id: d.variant.id, label: d.variant.name, color: variantColors[d.variant.id], values: d.result.values })),
      { id: 'benchmark', label: 'MSCI World', color: 'var(--muted)', values: benchmark.values, dashed: true },
    ],
    [depots, benchmark],
  );

  const select = (id: VariantId) => {
    patch({ variant: id });
    document.getElementById('detail')?.scrollIntoView({ behavior: 'smooth' });
  };
  const openMixer = () => {
    patch({ mix: selected.result.positions.map(({ ticker, weight }) => ({ ticker, weight })) });
    setTimeout(() => document.getElementById('mixer')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const share = async () => {
    const url = location.origin + location.pathname + serializeState({ ...state, variant: selectedId }, today, true);
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link kopiert ✓');
    } catch {
      window.prompt('Link zum Kopieren:', url);
    }
    setTimeout(() => setCopied(''), 3000);
  };

  const asOf = market.dates.at(-1)!;
  const age = diffDays(today, asOf);

  return (
    <>
      <div className="filters">
        <label className="field">
          <span>Vorschlag vom</span>
          <input type="date" value={state.date} max={today} min={addDays(today, -365)}
            onChange={(e) => e.target.value && patch({ date: e.target.value > today ? today : e.target.value })} />
        </label>
        <fieldset className="segmented">
          <legend>Anlageart</legend>
          <label><input type="radio" name="mode" checked={!plan} onChange={() => patch({ mode: 'lump' })} /><span>Einmalanlage</span></label>
          <label><input type="radio" name="mode" checked={plan} onChange={() => patch({ mode: 'plan' })} /><span>Sparplan</span></label>
        </fieldset>
        {plan
          ? <NumberField key="rate" label="Sparrate pro Monat (€)" value={state.rate} limits={LIMITS.rate} onCommit={(rate) => patch({ rate })} />
          : <NumberField key="capital" label="Startkapital (€)" value={state.capital} limits={LIMITS.capital} onCommit={(capital) => patch({ capital })} />}
      </div>

      <p className="stand">
        Kurse bis <strong>{dateDe(asOf)}</strong> · Zeitraum {dateDe(market.dates[0])} – {dateDe(asOf)} · ohne Steuern und Ordergebühren
        {state.date !== today && ' · früherer Vorschlag, Ergebnis mit heutigem Datenstand'}
      </p>
      {age > 4 && <p className="warning" role="alert">⚠ Der letzte vollständige Kurstag ist {age} Tage her. Entweder liefert die Quelle noch nicht alle Kurse oder der nächtliche Abruf ist ausgefallen.</p>}

      <section className="card hero" aria-labelledby="hero-title">
        <p className="eyebrow">Depot des Tages · {dateDe(state.date)}</p>
        <h2 id="hero-title">{day.variant.name}</h2>
        <p className="muted">{day.variant.summary}</p>
        <p className="big">{sentence(day.result, plan)}</p>
        <p className="bigdelta">
          <Delta value={day.result.gain} text={percentSigned(day.result.totalReturn)} />
          <span className="muted">MSCI World: {percentSigned(benchmark.totalReturn)}</span>
        </p>
        <div className="split">
          <ValueChart dates={market.dates} label={`Verlauf ${day.variant.name} gegen MSCI World`} lines={depotLines(day)} />
          <Donut positions={day.result.positions} />
        </div>
        <button type="button" className="primary" onClick={() => select(dayId)}>Alle Positionen ansehen</button>
      </section>

      <section aria-labelledby="compare-title">
        <h2 id="compare-title">Alle Varianten im Vergleich</h2>
        <div className="cards">
          {depots.map((d) => (
            <button type="button" key={d.variant.id} className="variant" aria-pressed={d.variant.id === selectedId} onClick={() => select(d.variant.id)}>
              <span className="name"><span className="swatch" style={{ background: variantColors[d.variant.id] }} />{d.variant.name}</span>
              <span className="ret"><Delta value={d.result.gain} text={percentSigned(d.result.totalReturn)} /></span>
              <span>{euro(d.result.endValue)}</span>
              <span className="muted">Max Drawdown {percent(d.result.maxDrawdown)}</span>
              <span className="muted small">{d.variant.summary}</span>
            </button>
          ))}
        </div>
        <div className="card">
          <ValueChart dates={market.dates} label="Verlauf aller Varianten" lines={compareLines} toggle />
          <p className="muted small">Tippe auf einen Namen in der Legende, um eine Linie aus- oder einzublenden.</p>
        </div>
      </section>

      <section className="card" id="detail" aria-labelledby="detail-title">
        <header className="head">
          <div>
            <h2 id="detail-title">{selected.variant.name} im Detail</h2>
            <p className="muted">{selected.variant.summary}{roll > 0 && ` · Wurf Nr. ${roll + 1}`}</p>
          </div>
          <div className="actions">
            <button type="button" className="primary" onClick={() => patch({ variant: selectedId, rolls: { ...state.rolls, [selectedId]: roll + 1 } })}>⚄ Nochmal würfeln</button>
            {roll > 0 && <button type="button" onClick={() => patch({ rolls: { ...state.rolls, [selectedId]: 0 } })}>Zurück zum Tagesvorschlag</button>}
            <button type="button" onClick={openMixer}>Selbst mischen</button>
            <button type="button" onClick={share}>{copied || 'Link teilen'}</button>
          </div>
        </header>
        <p className="big" aria-live="polite">{sentence(selected.result, plan)}</p>
        <Metrics result={selected.result} benchmark={benchmark} />
        <div className="split">
          <ValueChart dates={market.dates} label={`Verlauf ${selected.variant.name} gegen MSCI World`} lines={depotLines(selected)} />
          <Donut positions={selected.result.positions} />
        </div>
        <div className="scroll"><Positions result={selected.result} /></div>
      </section>

      {state.mix && (
        <Mixer mix={state.mix} onChange={(mix) => patch({ mix })} onClose={() => patch({ mix: null })}
          market={market} settings={settings} benchmark={benchmark} source={selected.result} sourceName={selected.variant.name} />
      )}
    </>
  );
}

export function App() {
  const load = useMarket();
  return (
    <>
      <header className="top">
        <div>
          <h1>Depot-Windowshopper</h1>
          <p className="muted">Schaufensterbummel für Depots: Was wäre gewesen, wenn …?</p>
        </div>
        <ThemeButton />
      </header>
      <main>
        {load === null && <p>Kurse werden geladen …</p>}
        {load && 'error' in load && <p className="warning" role="alert">⚠ Die Kursdaten konnten nicht geladen werden ({load.error}).</p>}
        {load && 'market' in load && <Dashboard market={load.market} />}
      </main>
      <footer className="disclaimer">
        <strong>Keine Anlageberatung.</strong> Rückblicke sagen nichts über die Zukunft. Die Auswahlliste wurde aus heutiger Sicht zusammengestellt und enthält eher die Gewinner von gestern.
      </footer>
    </>
  );
}
