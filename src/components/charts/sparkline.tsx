/** Pass rate over recent runs, oldest to newest. Values are 0–100; null runs are skipped. */
export function Sparkline({ values, width = 120, height = 32 }: { values: (number | null)[]; width?: number; height?: number }) {
  const points = values.map((value, index) => ({ value, index })).filter((point): point is { value: number; index: number } => point.value != null);
  if (points.length < 2) return <div style={{ width, height }} aria-hidden />;
  const pad = 3;
  const x = (index: number) => pad + (index / Math.max(values.length - 1, 1)) * (width - pad * 2);
  const y = (value: number) => pad + (1 - value / 100) * (height - pad * 2);
  const path = points.map((point, i) => `${i ? "L" : "M"}${x(point.index).toFixed(1)},${y(point.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Pass rate trend, latest ${last.value}%`}>
      <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(last.index)} cy={y(last.value)} r={3} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />
    </svg>
  );
}
