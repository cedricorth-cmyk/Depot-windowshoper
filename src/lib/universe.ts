import json from '../config/universe.json';
import type { Asset, Universe } from './types';

export const universe = json as Universe;
export const assetByTicker = new Map<string, Asset>(universe.assets.map((a) => [a.ticker, a]));
