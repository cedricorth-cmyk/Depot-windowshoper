import { toMs } from './dates';
import { createRandom, randomInt, sample } from './random';
import type { Asset, Position, Universe } from './types';
import { STOCK_WEIGHT, variants, type Variant, type VariantId } from './variants';

const STEP = 5;

/** Teilt `total` zufällig in `parts` Stücke zu je mindestens 5 % (5er-Schritte). */
function split(random: () => number, total: number, parts: number): number[] {
  const result = Array<number>(parts).fill(STEP);
  for (let rest = total / STEP - parts; rest > 0; rest--) result[randomInt(random, 0, parts - 1)] += STEP;
  return result;
}

/**
 * Stellt ein Depot zusammen. Die Funktion bekommt bewusst keine Kursdaten:
 * die Auswahl kann so nie auf die vergangene Performance schauen.
 */
export function generatePortfolio(variant: Variant, date: string, roll: number, universe: Universe): Position[] {
  const random = createRandom(`${date}|${variant.id}|${roll}`);
  const inGroup = (group: Asset['group']) => universe.assets.filter((a) => a.group === group);
  const positions: Position[] = [];
  const add = (asset: Asset, weight: number) => {
    if (weight > 0) positions.push({ ticker: asset.ticker, weight });
  };

  const pool = inGroup('etf').filter((a) => a.style && variant.satelliteStyles.includes(a.style));
  const [min, max] = variant.satellites;
  const satelliteCount = Math.min(randomInt(random, min, max), pool.length);
  const minWorld = Math.ceil(variant.equityEtf / 2 / STEP) * STEP;
  const worldWeight = satelliteCount === 0
    ? variant.equityEtf
    : STEP * randomInt(random, minWorld / STEP, (variant.equityEtf - satelliteCount * STEP) / STEP);
  // Genau ein Welt-ETF: MSCI World und FTSE All-World landen nie zusammen im Depot.
  add(sample(random, inGroup('world'), 1)[0], worldWeight);
  if (satelliteCount > 0) {
    const weights = split(random, variant.equityEtf - worldWeight, satelliteCount);
    sample(random, pool, satelliteCount).forEach((asset, i) => add(asset, weights[i]));
  }

  if (variant.bond) add(inGroup('bond')[0], variant.bond);
  if (variant.money) add(inGroup('money')[0], variant.money);
  if (variant.gold) add(inGroup('gold')[0], variant.gold);
  for (const stock of sample(random, inGroup('stock'), variant.stocks)) add(stock, STOCK_WEIGHT);

  if (variant.crypto) {
    const coins = sample(random, inGroup('crypto'), random() < 0.5 ? 1 : 2);
    for (const coin of coins) add(coin, variant.crypto / coins.length);
  }
  return positions;
}

/** Jeden Tag steht die nächste Variante im Rampenlicht. */
export function variantOfTheDay(date: string): VariantId {
  const day = Math.floor(toMs(date) / 86_400_000);
  return variants[day % variants.length].id;
}
