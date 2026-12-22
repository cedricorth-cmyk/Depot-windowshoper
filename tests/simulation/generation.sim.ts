import { test } from 'vitest';
import { addDays } from '../../src/lib/dates';
import { generatePortfolio, variantOfTheDay } from '../../src/lib/generate';
import { assetByTicker, universe } from '../../src/lib/universe';
import { variants } from '../../src/lib/variants';
import { result } from './report';

test('A: Massensimulation der Depot-Erzeugung', () => {
  const days = 3653;
  const rolls = 20;
  let total = 0;
  let notDeterministic = 0;
  const broken: string[] = [];
  const picks = new Map<string, Map<string, number>>(); // Variante -> Aktie -> Häufigkeit
  const dayCount = new Map<string, number>();

  for (let day = 0; day < days; day++) {
    const date = addDays('2026-01-01', day);
    dayCount.set(variantOfTheDay(date), (dayCount.get(variantOfTheDay(date)) ?? 0) + 1);
    for (const v of variants) {
      for (let roll = 0; roll < rolls; roll++) {
        const positions = generatePortfolio(v, date, roll, universe);
        total++;
        if (roll === 0 && JSON.stringify(positions) !== JSON.stringify(generatePortfolio(v, date, roll, universe))) notDeterministic++;
        const sums: Record<string, number> = {};
        let ok = true;
        for (const p of positions) {
          const a = assetByTicker.get(p.ticker)!;
          sums[a.group] = (sums[a.group] ?? 0) + p.weight;
          if (p.weight < 5) ok = false;
          if (a.group === 'stock') {
            if (p.weight !== 5) ok = false;
            const m = picks.get(v.id) ?? picks.set(v.id, new Map()).get(v.id)!;
            m.set(p.ticker, (m.get(p.ticker) ?? 0) + 1);
          }
          if (a.group === 'etf' && !v.satelliteStyles.includes(a.style!)) ok = false;
        }
        const equity = (sums.world ?? 0) + (sums.etf ?? 0);
        const sum = Object.values(sums).reduce((x, y) => x + y, 0);
        const groups = positions.map((p) => assetByTicker.get(p.ticker)!.group);
        ok &&= sum === 100 && equity === v.equityEtf && (sums.world ?? 0) >= v.equityEtf / 2
          && groups.filter((g) => g === 'world').length === 1
          && new Set(positions.map((p) => p.ticker)).size === positions.length
          && (sums.bond ?? 0) === v.bond && (sums.money ?? 0) === v.money && (sums.gold ?? 0) === v.gold
          && (sums.crypto ?? 0) === v.crypto && groups.filter((g) => g === 'stock').length === v.stocks;
        if (!ok && broken.length < 5) broken.push(`${date} ${v.id} ${roll}`);
      }
    }
  }

  const stocks = universe.assets.filter((a) => a.group === 'stock').map((a) => a.ticker);
  let worst = 0;
  for (const m of picks.values()) {
    const mean = [...m.values()].reduce((a, b) => a + b, 0) / stocks.length;
    for (const ticker of stocks) worst = Math.max(worst, Math.abs((m.get(ticker) ?? 0) / mean - 1));
  }
  const spread = Math.max(...dayCount.values()) - Math.min(...dayCount.values());

  result('A', 'Alle Depot-Regeln', broken.length === 0, `${total.toLocaleString('de-DE')} Depots, ${broken.length ? `Verstöße z. B. ${broken.join('; ')}` : '0 Verstöße'}`);
  result('A', 'Gleiches Datum, gleiches Depot', notDeterministic === 0, `${notDeterministic} Abweichungen`);
  result('A', 'Keine Aktie bevorzugt', worst <= 0.05, `größte Abweichung von der Gleichverteilung ${(worst * 100).toFixed(1)} % (Grenze 5 %)`);
  result('A', 'Variante des Tages gleich verteilt', spread <= 1, `Unterschied ${spread} Tage über 10 Jahre`);
});
