import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';
import { addDays } from '../../src/lib/dates';
import { generatePortfolio } from '../../src/lib/generate';
import { buildMarket, evaluate, type Settings } from '../../src/lib/performance';
import { createRandom, randomInt } from '../../src/lib/random';
import type { PriceData } from '../../src/lib/types';
import { universe } from '../../src/lib/universe';
import { variants } from '../../src/lib/variants';
import { result } from './report';

test('B: unabhängige Nachrechnung in Python', () => {
  const data = JSON.parse(readFileSync('public/data/prices.json', 'utf8')) as PriceData;
  const market = buildMarket(data, universe);
  const random = createRandom('nachrechnung');
  const cases = Array.from({ length: 2000 }, (_, i) => {
    const variant = variants[randomInt(random, 0, variants.length - 1)];
    const positions = generatePortfolio(variant, addDays('2026-01-01', randomInt(random, 0, 364)), randomInt(random, 0, 50), universe);
    const settings: Settings = { capital: randomInt(random, 100, 1_000_000), mode: i % 2 ? 'plan' : 'lump', rate: randomInt(random, 10, 5000) };
    const r = evaluate(positions, market, settings);
    return {
      positions, settings,
      got: {
        start: r.dates[0], end: r.dates.at(-1), invested: r.totalInvested, endValue: r.endValue,
        totalReturn: r.totalReturn, maxDrawdown: r.maxDrawdown, volatility: r.volatility,
        best: r.best!.value, worst: r.worst!.value, contributions: r.positions.reduce((s, p) => s + p.contribution, 0),
      },
    };
  });
  const file = join(mkdtempSync(join(tmpdir(), 'sim-')), 'cases.json');
  writeFileSync(file, JSON.stringify(cases));
  const out = execFileSync('python3', ['tests/simulation/oracle.py', file], { encoding: 'utf8' });
  process.stdout.write(out);
  if (!out.includes('RESULT|')) result('B', 'Nachrechnung', false, 'keine Ausgabe');
});
