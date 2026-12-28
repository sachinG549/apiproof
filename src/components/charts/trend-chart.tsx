"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type TrendPoint = { id: string; href: string; passRate: number | null; label: string; date: string };

const W = 1040;
const H = 240;
const M = { top: 12, right: 16, bottom: 24, left: 40 };

/** Pass rate per run (oldest → newest) with the project's CI threshold. One series, so no legend. */
export function TrendChart({ points, threshold }: { points: TrendPoint[]; threshold: number }) {
  const router = useRouter();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const x = (index: number) => M.left + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
  const y = (value: number) => M.top + (1 - value / 100) * innerH;
  const scored = points.map((point, index) => ({ ...point, index })).filter((point): point is TrendPoint & { index: number; passRate: number } => point.passRate != null);
  const path = scored.map((point, i) => `${i ? "L" : "M"}${x(point.index).toFixed(1)},${y(point.passRate).toFixed(1)}`).join(" ");
  const active = hover != null ? points[hover] : null;
  const step = points.length > 1 ? innerW / (points.length - 1) : innerW;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Pass rate by run, with the CI threshold">
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line x1={M.left} x2={W - M.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeWidth={1} />
            <text x={M.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--fg-subtle)">
              {tick}%
            </text>
          </g>
        ))}
        <line x1={M.left} x2={W - M.right} y1={y(threshold)} y2={y(threshold)} stroke="var(--fg-subtle)" strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={W - M.right} y={y(threshold) - 6} textAnchor="end" fontSize={11} fill="var(--fg-muted)">
          CI threshold {threshold}%
        </text>
        {hover != null ? <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} stroke="var(--border-strong)" strokeWidth={1} /> : null}
        {path ? <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {scored.map((point) => (
          <circle
            key={point.id}
            cx={x(point.index)}
            cy={y(point.passRate)}
            r={hover === point.index ? 5 : 4}
            fill={point.passRate < threshold ? "var(--fail)" : "var(--brand)"}
            stroke="var(--surface)"
            strokeWidth={2}
          />
        ))}
        {points.map((point, index) => (
          <rect
            key={point.id}
            x={x(index) - step / 2}
            y={M.top}
            width={Math.max(step, 16)}
            height={innerH}
            fill="transparent"
            className="cursor-pointer"
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
            onClick={() => router.push(point.href)}
          >
            <title>{`${point.label}: ${point.passRate == null ? "not scored" : `${point.passRate}%`}`}</title>
          </rect>
        ))}
      </svg>
      {active ? (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line bg-raised px-3 py-2 text-[12px] shadow-pop"
          style={{ left: `${(x(hover!) / W) * 100}%` }}
        >
          <p className="font-medium text-fg">{active.passRate == null ? "Not scored" : `${active.passRate}% pass`}</p>
          <p className="text-muted">{active.label}</p>
          <p className="text-faint">{active.date}</p>
        </div>
      ) : null}
    </div>
  );
}
