import { useMemo } from 'react';
import { Compare } from './components/Compare';
import { DataStatus } from './components/DataStatus';
import type { Depot } from './components/depot';
import { Detail } from './components/Detail';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Filters } from './components/Filters';
import { Hero } from './components/Hero';
import { Mixer } from './components/Mixer';
import { ThemeButton } from './components/ThemeButton';
import { useAppState, useMarket, useToday } from './hooks';
import { generatePortfolio, variantOfTheDay } from './lib/generate';
import { evaluate, type Market } from './lib/performance';
import { availableUniverse, universe } from './lib/universe';
import { variants } from './lib/variants';

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

function Dashboard({ market, today }: { market: Market; today: string }) {
  const [state, patch] = useAppState(today, market);
  const date = state.date ?? today;
  const settings = useMemo(() => ({ capital: state.capital, mode: state.mode, rate: state.rate }), [state.capital, state.mode, state.rate]);
  const benchmark = useMemo(() => evaluate([{ ticker: universe.benchmark, weight: 100 }], market, settings), [market, settings]);

  const available = useMemo(() => availableUniverse(market.prices), [market]);

  const build = (variant: (typeof variants)[number], roll: number): Depot => ({
    variant, roll, result: evaluate(generatePortfolio(variant, date, roll, available), market, settings),
  });
  const daily = useMemo(() => variants.map((v) => build(v, 0)), [market, settings, date]);
  const depots = useMemo(
    () => daily.map((d) => (state.rolls[d.variant.id] ? build(d.variant, state.rolls[d.variant.id]!) : d)),
    [daily, state.rolls],
  );

  const dayId = variantOfTheDay(date);
  const selectedId = state.variant ?? dayId;
  const day = daily.find((d) => d.variant.id === dayId)!; // nie gewürfelt
  const selected = depots.find((d) => d.variant.id === selectedId)!;
  const plan = state.mode === 'plan';

  return (
    <>
      <Filters state={state} today={today} date={date} patch={patch} />
      <DataStatus market={market} today={today} past={date !== today} />
      <Hero depot={day} benchmark={benchmark} date={date} dates={market.dates} plan={plan}
        onDetails={() => { patch({ variant: dayId }); scrollTo('detail'); }} />
      <Compare depots={depots} benchmark={benchmark} dates={market.dates} selectedId={selectedId}
        onSelect={(variant) => patch({ variant })} onDetails={() => scrollTo('detail')} />
      <Detail depot={selected} benchmark={benchmark} dates={market.dates} plan={plan} state={state} date={date}
        shownAbove={selectedId === dayId && selected.roll === 0}
        onRoll={(roll) => patch({ variant: selectedId, rolls: { ...state.rolls, [selectedId]: roll } })}
        onMix={() => {
          patch({ mix: selected.result.positions.map(({ ticker, weight }) => ({ ticker, weight })) });
          setTimeout(() => scrollTo('mixer'), 100);
        }} />
      {state.mix && (
        <Mixer mix={state.mix} onChange={(mix) => patch({ mix })} onClose={() => patch({ mix: null })}
          market={market} settings={settings} benchmark={benchmark} source={selected.result} sourceName={selected.variant.name} />
      )}
    </>
  );
}

export function App() {
  const today = useToday();
  const { market, error, retry } = useMarket(today);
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
        {!market && !error && <p>Kurse werden geladen …</p>}
        {!market && error && (
          <div className="warning" role="alert">
            <p>⚠ Die Kursdaten konnten nicht geladen werden ({error}).</p>
            <button type="button" onClick={retry}>Erneut versuchen</button>
          </div>
        )}
        {market && <ErrorBoundary><Dashboard market={market} today={today} /></ErrorBoundary>}
      </main>
      <footer className="disclaimer">
        <strong>Keine Anlageberatung.</strong> Rückblicke sagen nichts über die Zukunft. Die Auswahlliste wurde aus heutiger Sicht zusammengestellt und enthält eher die Gewinner von gestern.
      </footer>
    </>
  );
}
