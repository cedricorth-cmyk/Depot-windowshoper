import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dateDe, euro, monthDe, monthShort } from '../lib/format';

export interface ChartLine {
  id: string;
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
  /** tritt zugunsten einer hervorgehobenen Linie zurück */
  faded?: boolean;
}

const compact = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 });
const thousands = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/** Runde Achsenwerte (1, 2, 2,5 oder 5 mal Zehnerpotenz), die alle Werte einschließen. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const raw = (max - min || Math.abs(max) || 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * [1, 2, 2.5, 5, 10].find((m) => m * power >= raw)!;
  const ticks = [Math.floor(min / step) * step];
  while (ticks.at(-1)! < max) ticks.push(ticks.at(-1)! + step);
  return ticks;
}

export function ValueChart({ dates, lines, label, toggle = false }: {
  dates: string[]; lines: ChartLine[]; label: string; toggle?: boolean;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const data = useMemo(
    () => dates.map((date, i) => ({ date, ...Object.fromEntries(lines.map((l) => [l.id, l.values[i]])) })),
    [dates, lines],
  );
  const ticks = useMemo(() => {
    const starts = dates.filter((d, i) => i > 0 && d.slice(0, 7) !== dates[i - 1].slice(0, 7));
    return starts.filter((_, i) => i % 3 === 0);
  }, [dates]);
  const yTicks = useMemo(() => {
    const shown = lines.filter((l) => !hidden.has(l.id)).flatMap((l) => l.values);
    return shown.length ? niceTicks(Math.min(...shown), Math.max(...shown)) : [0, 1];
  }, [lines, hidden]);
  const monthEnds = dates.map((_, i) => i).filter((i) => i === 0 || i === dates.length - 1 || dates[i].slice(0, 7) !== dates[i + 1].slice(0, 7));
  const flip = (id: string) =>
    setHidden((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <figure className="chart">
      <ul className="legend">
        {lines.map((l) => {
          const key = <span className={`key${l.dashed ? ' dashed' : ''}`} style={{ color: l.color }} />;
          return (
            <li key={l.id}>
              {toggle ? (
                <button type="button" aria-pressed={!hidden.has(l.id)} onClick={() => flip(l.id)}>{key}{l.label}</button>
              ) : (
                <span>{key}{l.label}</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="plot" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey="date" ticks={ticks} tickFormatter={monthShort} stroke="var(--axis)" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
            <YAxis
              width={52} ticks={yTicks} domain={[yTicks[0], yTicks.at(-1)!]} interval={0} axisLine={false} tickLine={false}
              tickFormatter={(v: number) => (Math.abs(v) < 10_000 ? thousands.format(v) : compact.format(v))}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: 'var(--axis)' }}
              isAnimationActive={false}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className="tooltip">
                    <p>{dateDe((payload[0].payload as { date: string }).date)}</p>
                    {lines.filter((l) => !hidden.has(l.id)).map((l) => (
                      <div key={l.id}>
                        <span className={`key${l.dashed ? ' dashed' : ''}`} style={{ color: l.color }} />
                        <strong>{euro((payload[0].payload as Record<string, number>)[l.id])}</strong>
                        <span>{l.label}</span>
                      </div>
                    ))}
                  </div>
                ) : null
              }
            />
            {lines.map((l) => (
              <Line
                key={l.id} dataKey={l.id} stroke={l.color} strokeWidth={l.dashed ? 1.5 : 2}
                strokeOpacity={l.faded ? 0.4 : 1} strokeDasharray={l.dashed ? '6 4' : undefined} hide={hidden.has(l.id)}
                dot={false} activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary>Als Tabelle (Monatsende)</summary>
        <div className="scroll">
          <table>
            <thead><tr><th>Stand</th>{lines.map((l) => <th key={l.id}>{l.label}</th>)}</tr></thead>
            <tbody>
              {monthEnds.map((i, n) => (
                <tr key={dates[i]}>
                  <th>{n === 0 ? `Start ${dateDe(dates[i])}` : monthDe(dates[i].slice(0, 7))}</th>
                  {lines.map((l) => <td key={l.id}>{euro(l.values[i])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
