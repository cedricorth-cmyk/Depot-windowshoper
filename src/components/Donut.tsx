import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Position } from '../lib/types';
import { assetByTicker } from '../lib/universe';
import { assetClasses } from './classes';

const de = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function Donut({ positions }: { positions: Position[] }) {
  const parts = assetClasses
    .map((c) => ({
      ...c,
      value: positions.reduce((s, p) => s + (c.groups.includes(assetByTicker.get(p.ticker)!.group) ? p.weight : 0), 0),
    }))
    .filter((c) => c.value > 0);
  return (
    <div className="donut">
      <div className="ring" role="img" aria-label={`Aufteilung: ${parts.map((p) => `${p.label} ${de.format(p.value)} %`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={parts} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="100%" startAngle={90} endAngle={-270}
              stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}>
              {parts.map((p) => <Cell key={p.label} fill={p.color} />)}
            </Pie>
            <Tooltip
              isAnimationActive={false}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className="tooltip">
                    <div><strong>{de.format(Number(payload[0].value))} %</strong><span>{String(payload[0].name)}</span></div>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul>
        {parts.map((p) => (
          <li key={p.label}><span className="swatch" style={{ background: p.color }} />{p.label}<strong>{de.format(p.value)} %</strong></li>
        ))}
      </ul>
    </div>
  );
}
