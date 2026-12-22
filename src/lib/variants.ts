export type VariantId = 'vorsichtig' | 'ausgewogen' | 'klassiker' | 'offensiv' | 'zocker';

export interface Variant {
  id: VariantId;
  name: string;
  summary: string;
  /** Anteil Aktien-ETF in Prozent (Welt-ETF plus Beimischungen) */
  equityEtf: number;
  satelliteStyles: ('ruhig' | 'mutig')[];
  satellites: [min: number, max: number];
  bond: number;
  money: number;
  gold: number;
  /** Anzahl Einzelaktien zu je STOCK_WEIGHT Prozent */
  stocks: number;
  crypto: number;
}

export const STOCK_WEIGHT = 5;

export const variants: Variant[] = [
  { id: 'vorsichtig', name: 'Vorsichtig', summary: '40 % Aktien-ETF · 35 % Anleihen · 15 % Geldmarkt · 10 % Gold',
    equityEtf: 40, satelliteStyles: ['ruhig'], satellites: [0, 1], bond: 35, money: 15, gold: 10, stocks: 0, crypto: 0 },
  { id: 'ausgewogen', name: 'Ausgewogen', summary: '60 % Aktien-ETF · 20 % Anleihen · 10 % Gold · 2 Aktien',
    equityEtf: 60, satelliteStyles: ['ruhig'], satellites: [1, 2], bond: 20, money: 0, gold: 10, stocks: 2, crypto: 0 },
  { id: 'klassiker', name: 'Klassiker 80/20', summary: '80 % ETF · 4 Einzelaktien',
    equityEtf: 80, satelliteStyles: ['ruhig'], satellites: [1, 2], bond: 0, money: 0, gold: 0, stocks: 4, crypto: 0 },
  { id: 'offensiv', name: 'Offensiv', summary: '60 % ETF · 8 Einzelaktien',
    equityEtf: 60, satelliteStyles: ['ruhig', 'mutig'], satellites: [2, 3], bond: 0, money: 0, gold: 0, stocks: 8, crypto: 0 },
  { id: 'zocker', name: 'Zocker', summary: '40 % ETF · 10 Einzelaktien · 10 % Krypto',
    equityEtf: 40, satelliteStyles: ['ruhig', 'mutig'], satellites: [1, 2], bond: 0, money: 0, gold: 0, stocks: 10, crypto: 10 },
];

export const variantById = (id: string) => variants.find((v) => v.id === id);
