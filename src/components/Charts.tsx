import { lazy, Suspense, type ComponentProps } from 'react';
import { useNearViewport } from '../hooks';

// Die Diagramm-Bibliothek ist der größte Brocken: erst laden und zeichnen, wenn sie gebraucht wird.
const RealValueChart = lazy(() => import('./ValueChart').then((m) => ({ default: m.ValueChart })));
const RealDonut = lazy(() => import('./Donut').then((m) => ({ default: m.Donut })));

export type { ChartLine } from './ValueChart';

export function ValueChart(props: ComponentProps<typeof RealValueChart>) {
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const placeholder = <div className="placeholder chart-size">Diagramm wird geladen …</div>;
  return (
    <div ref={ref} className="chartbox">
      {near ? <Suspense fallback={placeholder}><RealValueChart {...props} /></Suspense> : placeholder}
    </div>
  );
}

export function Donut(props: ComponentProps<typeof RealDonut>) {
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const placeholder = <div className="placeholder donut-size" />;
  return (
    <div ref={ref}>
      {near ? <Suspense fallback={placeholder}><RealDonut {...props} /></Suspense> : placeholder}
    </div>
  );
}
