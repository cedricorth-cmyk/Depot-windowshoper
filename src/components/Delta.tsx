/** Gewinn und Verlust: Pfeil und Vorzeichen, Farbe nur zusätzlich. */
export function Delta({ value, text }: { value: number; text: string }) {
  const kind = value > 0.00001 ? 'up' : value < -0.00001 ? 'down' : 'flat';
  return (
    <span className={`delta ${kind}`}>
      <span aria-hidden="true">{kind === 'up' ? '▲' : kind === 'down' ? '▼' : '■'}</span> {text}
    </span>
  );
}
