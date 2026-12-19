import { useState } from 'react';
import { computeLearningTrend } from '../analytics/diagnostics';
import type { RunHistoryEntry } from '../types/cortex';

interface ProgressTrendChartProps {
  history: RunHistoryEntry[];
}

/**
 * Pure-SVG multi-session progression chart tracking real WPM and accuracy
 * across completed runs so learners can verify measurable improvement.
 */
export function ProgressTrendChart({ history }: ProgressTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const trend = computeLearningTrend(history, 20);
  const { points, wpmDelta, accDelta } = trend;

  if (points.length < 2) {
    return (
      <p className="py-6 text-center text-sm text-slate-400">
        Complete at least 2 full runs to chart your WPM and accuracy progression.
      </p>
    );
  }

  const W = 720;
  const H = 175;
  const padL = 38;
  const padR = 38;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxWpm = Math.max(30, ...points.map((p) => p.wpm));
  const wpmCeil = Math.ceil(maxWpm / 10) * 10;

  const xAt = (i: number) => padL + (i / Math.max(1, points.length - 1)) * plotW;
  const yWpm = (v: number) => padT + plotH - (Math.max(0, v) / wpmCeil) * plotH;
  const yAcc = (v: number) => padT + plotH - (Math.max(50, Math.min(100, v)) - 50) / 50 * plotH;

  const wpmPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yWpm(p.wpm).toFixed(1)}`)
    .join(' ');

  const accPoints = points.filter((p): p is typeof p & { acc: number } => p.acc != null);
  const accPath = accPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(p.index).toFixed(1)} ${yAcc(p.acc).toFixed(1)}`)
    .join(' ');

  const active = hoveredIdx != null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-400">
          <span>
            <span className="font-bold text-cyan-400">—</span> WPM
          </span>
          <span>
            <span className="font-bold text-emerald-400">┄</span> Accuracy (50–100%)
          </span>
          {wpmDelta !== null && (
            <span className={wpmDelta >= 0 ? 'font-semibold text-cyan-300' : 'text-slate-300'}>
              {wpmDelta >= 0 ? `+${wpmDelta}` : wpmDelta} WPM trend
            </span>
          )}
          {accDelta !== null && (
            <span className={accDelta >= 0 ? 'font-semibold text-emerald-300' : 'text-rose-300'}>
              {accDelta >= 0 ? `+${accDelta}` : accDelta}% acc trend
            </span>
          )}
        </div>

        <div className="font-mono text-slate-300">
          Run #{active.index + 1}: <span className="text-cyan-300">{active.wpm} WPM</span>
          {active.acc != null && (
            <>
              {' · '}
              <span className="text-emerald-300">{active.acc}% acc</span>
            </>
          )}
          {' · '}
          <span className="text-slate-400">Wave {active.wave}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full"
        role="img"
        aria-label="Multi-session WPM and accuracy progression chart"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padT + plotH * (1 - frac);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(148,163,184,0.14)" strokeWidth={1} />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#64748b"
                fontSize={10}
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(wpmCeil * frac)}
              </text>
              <text
                x={W - padR + 8}
                y={y + 3.5}
                textAnchor="start"
                fill="#64748b"
                fontSize={10}
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(50 + 50 * frac)}%
              </text>
            </g>
          );
        })}

        {accPoints.length >= 2 && (
          <path
            d={accPath}
            fill="none"
            stroke="#34d399"
            strokeWidth={2}
            strokeDasharray="4 3"
            opacity={0.85}
          />
        )}

        <path d={wpmPath} fill="none" stroke="#22d3ee" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => {
          const cx = xAt(i);
          const cy = yWpm(p.wpm);
          const isActive = active.index === i;
          return (
            <g key={`${p.ts}-${i}`} onMouseEnter={() => setHoveredIdx(i)} className="cursor-pointer">
              <rect x={cx - 10} y={padT} width={20} height={plotH} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isActive ? 4.5 : 2.8}
                fill={isActive ? '#f8fafc' : '#22d3ee'}
                stroke="#070b14"
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        <text
          x={padL}
          y={H - 6}
          textAnchor="start"
          fill="#64748b"
          fontSize={10}
          fontFamily="JetBrains Mono, monospace"
        >
          Earlier ({new Date(points[0].ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})
        </text>
        <text
          x={W - padR}
          y={H - 6}
          textAnchor="end"
          fill="#64748b"
          fontSize={10}
          fontFamily="JetBrains Mono, monospace"
        >
          Latest ({new Date(points[points.length - 1].ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})
        </text>
      </svg>
    </div>
  );
}
