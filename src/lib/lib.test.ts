import { describe, expect, it } from 'vitest';
import priceFile from '../../public/data/prices.json';
import { addDays, addMonths, todayBerlin } from './dates';
import { generatePortfolio, variantOfTheDay } from './generate';
import { buildMarket, evaluate, forwardFill, maxDrawdown, monthReturns, savingDays, toEur, volatility, type Market } from './performance';
import type { PriceData, Universe } from './types';
import { assetByTicker, universe } from './universe';
import { parseState, serializeState } from './urlState';
import { normalizeWeights } from './weights';
import { STOCK_WEIGHT, variantById, variants } from './variants';

const dates = Array.from({ length: 1000 }, (_, i) => addDays('2025-01-01', i));

describe('Depot-Erzeugung', () => {
  it('hält alle Regeln über 1000 Tage und mehrere Würfe ein', () => {
    for (const date of dates) for (const variant of variants) for (const roll of [0, 1, 7]) {
      const positions = generatePortfolio(variant, date, roll, universe);
      const assets = positions.map((p) => assetByTicker.get(p.ticker)!);
      const sum = (groups: string[]) =>
        positions.reduce((s, p, i) => s + (groups.includes(assets[i].group) ? p.weight : 0), 0);
      const where = `${date} ${variant.id} ${roll}`;

      expect(sum(['world', 'etf', 'bond', 'money', 'gold', 'stock', 'crypto']), where).toBe(100);
      expect(new Set(positions.map((p) => p.ticker)).size, where).toBe(positions.length);
      expect(positions.every((p) => p.weight >= 5), where).toBe(true);
      expect(sum(['world', 'etf']), where).toBe(variant.equityEtf);
      expect(sum(['world']), where).toBeGreaterThanOrEqual(variant.equityEtf / 2);
      expect(assets.filter((a) => a.group === 'world').length, where).toBe(1);
      expect(sum(['bond']), where).toBe(variant.bond);
      expect(sum(['money']), where).toBe(variant.money);
      expect(sum(['gold']), where).toBe(variant.gold);
      expect(sum(['crypto']), where).toBe(variant.crypto);
      const stocks = positions.filter((_, i) => assets[i].group === 'stock');
      expect(stocks.length, where).toBe(variant.stocks);
      expect(stocks.every((p) => p.weight === STOCK_WEIGHT), where).toBe(true);
      expect(assets.every((a) => a.group !== 'etf' || variant.satelliteStyles.includes(a.style!)), where).toBe(true);
    }
  });

  it('liefert für dasselbe Datum dasselbe Depot und sonst ein anderes', () => {
    const v = variantById('zocker')!;
    expect(generatePortfolio(v, '2026-12-22', 0, universe)).toEqual(generatePortfolio(v, '2026-12-22', 0, universe));
    expect(generatePortfolio(v, '2026-12-22', 0, universe)).not.toEqual(generatePortfolio(v, '2026-12-23', 0, universe));
    expect(generatePortfolio(v, '2026-12-22', 0, universe)).not.toEqual(generatePortfolio(v, '2026-12-22', 1, universe));
  });

  it('wechselt die Variante des Tages reihum', () => {
    const five = Array.from({ length: 5 }, (_, i) => variantOfTheDay(addDays('2026-12-22', i)));
    expect(new Set(five).size).toBe(5);
  });

  it('nimmt das Datum nach deutscher Zeit', () => {
    expect(todayBerlin(new Date('2026-12-22T23:30:00Z'))).toBe('2026-12-23');
  });
});

const market: Market = {
  dates: ['2025-01-02', '2025-01-31', '2025-02-03', '2025-02-28'],
  latest: '2025-02-28',
  behind: [],
  dead: [],
  prices: { A: [100, 110, 99, 120], B: [50, 50, 50, 25] },
};
const half = [{ ticker: 'A', weight: 50 }, { ticker: 'B', weight: 50 }];

describe('Berechnung', () => {
  it('Einmalanlage: Endwert, Rendite und Beiträge', () => {
    const r = evaluate(half, market, { capital: 1000, mode: 'lump', rate: 0 });
    // 5 Stück A zu 120 + 10 Stück B zu 25 = 850
    expect(r.endValue).toBeCloseTo(850);
    expect(r.totalReturn).toBeCloseTo(-0.15);
    expect(r.positions.map((p) => p.contribution)).toEqual([expect.closeTo(100), expect.closeTo(-250)]);
    expect(r.positions[0].ownReturn).toBeCloseTo(0.2);
    // Werte: 1000, 1050, 995, 850 -> Hoch 1050, Tief 850
    expect(r.maxDrawdown).toBeCloseTo(850 / 1050 - 1);
    expect(r.best).toEqual({ month: '2025-01', value: expect.closeTo(0.05), partial: true });
    expect(r.worst).toEqual({ month: '2025-02', value: expect.closeTo(850 / 1050 - 1), partial: false });
  });

  it('Sparplan: Rendite auf das eingezahlte Geld, Einzahlungen ohne Einfluss auf den Drawdown', () => {
    const plan: Market = { dates: ['2025-01-02', '2025-02-03', '2025-03-03'], prices: { A: [100, 50, 100] }, latest: '2025-03-03', behind: [], dead: [] };
    const r = evaluate([{ ticker: 'A', weight: 100 }], plan, { capital: 0, mode: 'plan', rate: 100 });
    // Raten am 1. und 2. Tag (Monat 2 ab 02.03. am 03.03.): 1 + 2 + 1 = 4 Stück
    expect(r.totalInvested).toBe(300);
    expect(r.endValue).toBeCloseTo(400);
    expect(r.totalReturn).toBeCloseTo(1 / 3);
    expect(r.maxDrawdown).toBeCloseTo(-0.5);
  });

  it('zahlt genau 12 Sparraten in 12 Monaten', () => {
    const year = Array.from({ length: 366 }, (_, i) => addDays('2025-12-22', i));
    expect(savingDays(year)).toHaveLength(12);
  });

  it('lehnt Gewichte ungleich 100 % ab', () => {
    expect(() => evaluate([{ ticker: 'A', weight: 90 }], market, { capital: 1, mode: 'lump', rate: 0 })).toThrow(/100/);
  });

  it('Drawdown, Volatilität und Monatsrenditen an Beispielen', () => {
    expect(maxDrawdown([1, 2, 1, 1.5, 0.5])).toBeCloseTo(-0.75);
    // Tagesrenditen +10 %, -10 %: Mittel 0, Stichprobenvarianz 0,02
    expect(volatility([100, 110, 99])).toBeCloseTo(Math.sqrt(0.02 * 252));
    expect(monthReturns(['2025-01-30', '2025-01-31', '2025-02-03'], [1, 1.1, 1.21]).map((m) => m.value))
      .toEqual([expect.closeTo(0.1), expect.closeTo(0.1)]);
  });

  it('rechnet Währungen um und füllt Feiertage auf', () => {
    expect(toEur(110, 1.1)).toBeCloseTo(100);
    const s = { currency: 'EUR', dates: ['2025-01-02', '2025-01-06'], close: [1, 2] };
    expect(forwardFill(s, ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-06'])).toEqual([undefined, 1, 1, 2]);

    const u: Universe = { benchmark: 'B', fx: { USD: 'EURUSD=X' }, assets: [] };
    const data: PriceData = {
      generatedAt: '',
      series: {
        B: { currency: 'EUR', dates: ['2025-01-02', '2026-01-02', '2026-01-05'], close: [10, 11, 12] },
        U: { currency: 'USD', dates: ['2025-01-02', '2026-01-05'], close: [110, 120] },
      },
      fx: { USD: { currency: 'USD', dates: ['2025-01-02', '2026-01-05'], close: [1.1, 1.5] } },
    };
    const m = buildMarket(data, u);
    expect(m.dates).toEqual(['2025-01-02', '2026-01-02', '2026-01-05']);
    expect(m.prices.U).toEqual([expect.closeTo(100), expect.closeTo(100), expect.closeTo(80)]);
  });

  it('füllt Lücken im Vergleichsmaßstab, statt den Tag zu verschlucken', () => {
    const u: Universe = { benchmark: 'B', fx: {}, assets: [] };
    const data: PriceData = {
      generatedAt: '',
      series: {
        B: { currency: 'EUR', dates: ['2025-01-02', '2026-01-05'], close: [10, 12] }, // 02.01.2026 fehlt
        S: { currency: 'EUR', dates: ['2025-01-02', '2026-01-02', '2026-01-05'], close: [1, 2, 3] },
      },
      fx: {},
    };
    const m = buildMarket(data, u);
    expect(m.dates).toEqual(['2025-01-02', '2026-01-02', '2026-01-05']);
    expect(m.prices.B).toEqual([10, 10, 12]);
  });

  it('nennt die Reihen, die den Zeitraum begrenzen', () => {
    const u: Universe = { benchmark: 'B', fx: {}, assets: [] };
    const m = buildMarket({
      generatedAt: '',
      series: {
        B: { currency: 'EUR', dates: ['2025-01-02', '2026-01-02'], close: [1, 1] },
        S: { currency: 'EUR', dates: ['2025-01-02', '2026-01-05'], close: [1, 1] },
      },
      fx: {},
    }, u);
    expect(m.dates.at(-1)).toBe('2026-01-02');
    expect(m.latest).toBe('2026-01-05');
    expect(m.behind).toEqual(['B']);
  });

  it('bringt Gewichte proportional auf genau 100 %', () => {
    const w = (...weights: number[]) => normalizeWeights(weights.map((weight, i) => ({ ticker: `${i}`, weight }))).map((p) => p.weight);
    expect(w(60, 60)).toEqual([50, 50]);
    expect(w(1, 1, 1)).toEqual([34, 33, 33]);
    expect(w(0, 0)).toEqual([50, 50]);
    expect(w(33.5, 10).reduce((a, b) => a + b, 0)).toBe(100);
    expect(w()).toEqual([]);
  });

  it('lässt eine tote Reihe aus, statt den Zeitraum einzufrieren', () => {
    const u: Universe = { benchmark: 'B', fx: {}, assets: [] };
    const m = buildMarket({
      generatedAt: '',
      series: {
        B: { currency: 'EUR', dates: ['2025-01-02', '2026-01-05', '2026-06-01'], close: [1, 1, 1] },
        TOT: { currency: 'EUR', dates: ['2025-01-02', '2026-01-05'], close: [1, 1] },
      },
      fx: {},
    }, u);
    expect(m.dates.at(-1)).toBe('2026-06-01');
    expect(m.dead).toEqual(['TOT']);
    expect(m.prices.TOT).toBeUndefined();
  });

  it('addiert Monate ohne Überlauf', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonths('2024-02-29', -12)).toBe('2023-02-28');
  });
});

describe('Mitgelieferte Kurse', () => {
  // Schützt das Deployment: ein neuer Ticker ohne Kurse darf nicht online gehen.
  it('decken jeden Eintrag im Universum ab', () => {
    const data = priceFile as unknown as PriceData;
    const market = buildMarket(data, universe);
    expect(universe.assets.map((a) => a.ticker).filter((t) => !data.series[t])).toEqual([]);
    // Tote Ticker sind erlaubt (die App lässt sie aus), unvollständige neue nicht.
    expect(universe.assets.map((a) => a.ticker).filter((t) => !market.prices[t] && !market.dead.includes(t))).toEqual([]);
  });
});

describe('Zustand in der URL', () => {
  const known = (t: string) => assetByTicker.has(t);

  it('übersteht Hin- und Rückweg', () => {
    const state = parseState('?d=2026-10-01&v=zocker&r=zocker:2&m=EUNL.DE:60,BRK-B:40&k=5000&s=plan&sp=250', '2026-12-22', known);
    expect(parseState(serializeState(state), '2026-12-22', known)).toEqual(state);
    expect(state.mix).toEqual([{ ticker: 'EUNL.DE', weight: 60 }, { ticker: 'BRK-B', weight: 40 }]);
  });

  it('verwirft Unsinn', () => {
    const state = parseState('?d=2099-01-01&v=x&r=zocker:-1&m=FOO:100&k=abc&sp=-5', '2026-12-22', known);
    expect(state).toMatchObject({ date: null, variant: null, rolls: {}, mix: [], capital: 10000, rate: 10 });
  });
});
