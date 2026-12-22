import json from '../config/universe.json';
import type { Asset, Universe } from './types';

export const universe = json as Universe;
export const assetByTicker = new Map<string, Asset>(universe.assets.map((a) => [a.ticker, a]));

/** Nur Anlagen mit Kursen. Das ist eine Frage der Verfügbarkeit, nicht der Wertentwicklung. */
export const availableUniverse = (prices: Record<string, unknown>): Universe => ({
  ...universe,
  assets: universe.assets.filter((a) => prices[a.ticker]),
});
