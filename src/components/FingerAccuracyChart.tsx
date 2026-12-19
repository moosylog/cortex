import { Target } from 'lucide-react';
import { buildWeakFingerDrills, computeFingerStats } from '../analytics/diagnostics';
import type { CompiledBoard, DrillTarget, KeyStats } from '../types/cortex';

interface FingerAccuracyChartProps {
  board: CompiledBoard;
  charBySlot: Record<number, string>;
  keyStats: Record<number, KeyStats> | undefined;
  colorBlind?: boolean;
  onStartDrill: (targets: DrillTarget[]) => void;
}

/**
 * Eight-finger accuracy strip (L Pinky -> R Pinky) derived from real board column
 * geometry. Pinpoints weak ring/pinky fingers and launches a targeted drill in one click.
 */
export function FingerAccuracyChart({
  board,
  charBySlot,
  keyStats,
  colorBlind = false,
  onStartDrill,
}: FingerAccuracyChartProps) {
  const stats = computeFingerStats(keyStats, board);
  const active = stats.filter((s) => s.attempts >= 2 && s.accuracy !== null);
  const weakest = active.length
    ? active.slice().sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || b.misses - a.misses)[0]
    : null;
  const weakDrills = weakest && (weakest.accuracy ?? 100) < 98
    ? buildWeakFingerDrills(weakest.finger, board, charBySlot, 6)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-200">Per-Finger Accuracy</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Mapped from physical columns on {board.label} (L5 pinky to R5 pinky).
          </p>
        </div>

        {weakest && weakDrills.length > 0 && (
          <button
            type="button"
            onClick={() => onStartDrill(weakDrills)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#070b14] transition-colors hover:bg-amber-300"
          >
            <Target className="h-3.5 w-3.5" />
            Drill {weakest.label}
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {stats.map((s) => {
          const isWeak = weakest !== null && s.finger === weakest.finger && (s.accuracy ?? 100) < 96;
          const pct = s.accuracy ?? 0;
          const barColor =
            s.accuracy === null
              ? '#334155'
              : isWeak
                ? '#fb7185'
                : s.hand === 0
                  ? colorBlind
                    ? '#3fa9ff'
                    : '#22d3ee'
                  : colorBlind
                    ? '#ffb000'
                    : '#f43f5e';
          return (
            <div
              key={s.finger}
              className="flex flex-col items-center rounded-lg bg-[#070b14]/80 px-2 py-2.5"
              title={`${s.label}: ${s.hits} hits / ${s.misses} misses`}
            >
              <span className="font-mono text-[10px] font-semibold text-slate-400">{s.shortLabel}</span>
              <div className="mt-2 flex h-16 w-4 items-end overflow-hidden rounded-sm bg-slate-900">
                <div
                  className="w-full transition-all duration-300"
                  style={{
                    height: s.accuracy === null ? '4%' : `${Math.max(8, pct)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
              <span
                className={`mt-2 font-mono text-xs font-bold tabular-nums ${
                  s.accuracy === null ? 'text-slate-600' : isWeak ? 'text-rose-400' : 'text-slate-100'
                }`}
              >
                {s.accuracy === null ? '--' : `${s.accuracy}%`}
              </span>
              <span className="text-[10px] text-slate-500 tabular-nums">{s.attempts > 0 ? `${s.attempts} keys` : 'idle'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
