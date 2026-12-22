import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';
import { addDays, addMonths, todayBerlin, toMs } from '../../src/lib/dates';
import { generatePortfolio } from '../../src/lib/generate';
import { buildMarket, evaluate, savingDays } from '../../src/lib/performance';
import type { PriceData, Series } from '../../src/lib/types';
import { availableUniverse, universe } from '../../src/lib/universe';
import { variants } from '../../src/lib/variants';
import { result } from './report';

/** Öffnet einen Datenstand so wie die App: Markt bauen, alle Varianten rechnen. */
function open(data: PriceData, date: string) {
  const market = buildMarket(data, universe);
  const available = availableUniverse(market.prices);
  for (const v of variants) {
    const r = evaluate(generatePortfolio(v, date, 0, available), market, { capital: 10_000, mode: 'plan', rate: 500 });
    if (!Number.isFinite(r.endValue) || !Number.isFinite(r.volatility)) throw new Error(`keine Zahl bei ${v.id}`);
  }
  return market;
}

test('C: die App öffnet jeden Stand aus dem simulierten Abruf', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pipeline-'));
  process.stdout.write(execFileSync('python3', ['tests/simulation/pipeline.py', dir], { encoding: 'utf8' }));
  const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'waehrung-alt.json');
  const failed: string[] = [];
  for (const file of files) {
    try {
      open(JSON.parse(readFileSync(join(dir, file), 'utf8')), '2027-06-01');
    } catch (e) {
      failed.push(`${file}: ${(e as Error).message}`);
    }
  }
  result('C', 'App öffnet jeden erzeugten Stand', failed.length === 0, `${files.length} Stände, ${failed.length} Fehler ${failed.slice(0, 3).join('; ')}`);
});

test('D: jeder Tag als heute, mit Feiertagen und Schaltjahr', () => {
  // Erfundene Werktagskurse 2026-2029, Feiertage fehlen wie an der Börse.
  const holidays = /-(01-01|05-01|12-24|12-25|12-26|12-31)$/;
  const all: string[] = [];
  for (let d = '2026-01-01'; d <= '2029-03-05'; d = addDays(d, 1)) all.push(d);
  const trading = all.filter((d) => ![0, 6].includes(new Date(toMs(d)).getUTCDay()) && !holidays.test(d));
  const series = (dates: string[], currency: string, base: number): Series =>
    ({ currency, dates, close: dates.map((_, i) => base * (1 + Math.sin(i / 30) / 10 + i / 5000)) });

  let checked = 0;
  const problems: string[] = [];
  for (let end = '2027-02-01'; end <= '2028-03-05'; end = addDays(end, 1)) {
    const cut = (dates: string[]) => dates.filter((d) => d <= end && d >= addDays(end, -430));
    const data: PriceData = {
      generatedAt: '',
      series: Object.fromEntries(universe.assets.map((a, i) => [a.ticker, series(cut(a.group === 'crypto' ? all : trading), a.currency, 50 + i)])),
      fx: Object.fromEntries(Object.keys(universe.fx).map((c) => [c, series(cut(trading), c, 1.1)])),
    };
    const market = open(data, end);
    checked++;
    const last = market.dates.at(-1)!;
    const span = (toMs(last) - toMs(market.dates[0])) / 86_400_000;
    if (span < 364 || span > 371) problems.push(`${end}: ${span} Tage`);
    if (market.dates[0] > addMonths(last, -12)) problems.push(`${end}: Start zu spät`);
    if (savingDays(market.dates).length !== 12) problems.push(`${end}: ${savingDays(market.dates).length} Raten`);
  }
  result('D', 'Zeitraum immer 12 Monate, 12 Sparraten', problems.length === 0, `${checked} Stichtage inkl. 29.02.2028, ${problems.length} Abweichungen ${problems.slice(0, 3).join('; ')}`);

  // Tageswechsel in Deutschland, auch bei Zeitumstellung
  const cases: [string, string][] = [
    ['2027-03-27T22:59:00Z', '2027-03-27'], ['2027-03-27T23:00:00Z', '2027-03-28'], ['2027-03-28T21:59:00Z', '2027-03-28'],
    ['2027-03-28T22:00:00Z', '2027-03-29'], ['2027-10-30T22:00:00Z', '2027-10-31'], ['2027-10-31T23:00:00Z', '2027-11-01'],
    ['2027-12-31T22:59:00Z', '2027-12-31'], ['2027-12-31T23:00:00Z', '2028-01-01'], ['2028-02-28T23:00:00Z', '2028-02-29'],
  ];
  const wrong = cases.filter(([at, expected]) => todayBerlin(new Date(at)) !== expected);
  result('D', 'Tageswechsel in deutscher Zeit', wrong.length === 0, `${cases.length} Grenzfälle, ${wrong.length} falsch`);
});
