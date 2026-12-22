export type Group = 'world' | 'etf' | 'bond' | 'money' | 'gold' | 'stock' | 'crypto';

export interface Asset {
  ticker: string;
  name: string;
  group: Group;
  currency: string;
  style?: 'ruhig' | 'mutig';
}

export interface Universe {
  benchmark: string;
  fx: Record<string, string>;
  assets: Asset[];
}

export interface Series {
  currency: string;
  dates: string[];
  close: number[];
}

export interface PriceData {
  generatedAt: string;
  series: Record<string, Series>;
  fx: Record<string, Series>;
}

export interface Position {
  ticker: string;
  /** Gewicht in Prozent */
  weight: number;
}
