import { useEffect, useState } from 'react';

/** Betrag: wird erst beim Verlassen oder mit Enter übernommen und auf die Grenzen gesetzt. */
export function AmountField({ label, value, limits, onCommit }: {
  label: string; value: number; limits: readonly [number, number]; onCommit: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Math.round(Number(text));
    if (text && Number.isFinite(n)) {
      const clamped = Math.min(limits[1], Math.max(limits[0], n));
      setText(String(clamped));
      onCommit(clamped);
    } else setText(String(value));
  };
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" inputMode="numeric" value={text} min={limits[0]} max={limits[1]}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
    </label>
  );
}

/** Gewicht in Prozent: wirkt sofort, das Feld darf beim Tippen aber leer sein. */
export function WeightInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText((old) => (Number(old) === value ? old : String(value))), [value]);
  return (
    <input type="number" inputMode="decimal" min={0} max={100} value={text} aria-label={label}
      onFocus={(e) => e.target.select()}
      onBlur={() => setText(String(value))}
      onChange={(e) => {
        const n = Math.min(100, Math.max(0, Number(e.target.value) || 0));
        setText(e.target.value === '' ? '' : String(n));
        onChange(n);
      }} />
  );
}
