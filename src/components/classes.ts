import type { Group } from '../lib/types';
import type { VariantId } from '../lib/variants';

/** Anlageklassen im Donut. Farbe hängt an der Klasse, nie an der Reihenfolge. */
export const assetClasses: { label: string; color: string; groups: Group[] }[] = [
  { label: 'Aktien-ETF', color: 'var(--blue)', groups: ['world', 'etf'] },
  { label: 'Einzelaktien', color: 'var(--orange)', groups: ['stock'] },
  { label: 'Anleihen & Geldmarkt', color: 'var(--violet)', groups: ['bond', 'money'] },
  { label: 'Gold', color: 'var(--yellow)', groups: ['gold'] },
  { label: 'Krypto', color: 'var(--aqua)', groups: ['crypto'] },
];

export const variantColors: Record<VariantId, string> = {
  vorsichtig: 'var(--blue)',
  ausgewogen: 'var(--orange)',
  klassiker: 'var(--aqua)',
  offensiv: 'var(--yellow)',
  zocker: 'var(--magenta)',
};
