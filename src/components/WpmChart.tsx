import type { DifficultyId, RunSample } from '../types/cortex';

function niceStep(v: number): number {
  const safe = v || 1;
  const order = Math.pow(10, Math.floor(Math.log10(safe)));
  const norm = safe / order;
  return (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * order;
}

function fmtTime(t: number): string {
  if (t < 120) return `${Math.round(t)}s`;
  const m = Math.floor(t / 60);
  const s = Math.round(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface WpmChartProps {
  samples: RunSample[];
  difficulty: DifficultyId;
}

export function WpmChart({ samples, difficulty }: WpmChartProps) {
  if (samples.length < 2) {
    return (
      <div className="py-6 text-center text-sm text-slate-400">
        Play a few seconds longer to generate the speed curve.
      </div>
    );
  }

  const rolling = samples.map((_, i) => {
    const slice = samples.slice(Math.max(0, i - 9), i + 1);
    return slice.reduce((sum, x) => sum + x.i, 0) / slice.length;
  });

  const maxT = Math.max(samples[samples.length - 1].t, 1);
  const peak = Math.max(...rolling, ...samples.map((x) => x.cw), 12);
  const stepY = niceStep(peak / 4);
  const maxY = Math.ceil(peak / stepY) * stepY;

  const X = (t: number) => 44 + (t / maxT) * 624;
  const Y = (v: number) => 214 - (v / maxY) * 190;
  const Z = (m: number) => 214 - (m - 0.55) * 190;

  const rollPath = rolling.map((v, i) => `${i ? 'L' : 'M'}${X(samples[i].t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const avgPath = samples.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.cw).toFixed(1)}`).join(' ');
  const speedPath = samples.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Z(p.m).toFixed(1)}`).join(' ');

  const yTicks: number[] = [];
  for (let v = 0; v <= maxY; v += stepY) yTicks.push(v);

  const stepT = niceStep(maxT / 6);
  const xTicks: number[] = [];
  for (let t = 0; t <= maxT; t += stepT) xTicks.push(t);

  return (
    <div>
      <svg
        viewBox="0 0 720 248"
        className="block h-auto max-h-60 w-full"
        role="img"
        aria-label="Words per minute over the run"
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={44} y1={Y(v)} x2={668} y2={Y(v)} stroke="rgba(148,163,184,0.14)" />
            <text x={36} y={Y(v) + 4} fill="#94a3b8" fontSize={11} textAnchor="end" fontFamily="JetBrains Mono, monospace">
              {v}
            </text>
          </g>
        ))}

        {xTicks.map((t) => (
          <text key={t} x={X(t)} y={236} fill="#94a3b8" fontSize={11} textAnchor="middle" fontFamily="JetBrains Mono, monospace">
            {fmtTime(t)}
          </text>
        ))}

        {samples.map((p, i) => {
          if (i > 0 && p.w !== samples[i - 1].w) {
            const x = X(p.t);
            return (
              <g key={`w-${i}`}>
                <line x1={x} y1={22} x2={x} y2={214} stroke="#c084fc" strokeDasharray="3 5" opacity={0.65} />
                <text x={x + 4} y={16} fill="#c084fc" fontSize={11} fontFamily="JetBrains Mono, monospace">
                  W{p.w}
                </text>
              </g>
            );
          }
          return null;
        })}

        {difficulty === 3 && (
          <g>
            <path d={speedPath} fill="none" stroke="#facc15" strokeWidth={1.5} strokeDasharray="5 4" opacity={0.75} />
            {[0.6, 1, 1.5].map((m) => (
              <text key={m} x={676} y={Z(m) + 4} fill="#facc15" fontSize={11} fontFamily="JetBrains Mono, monospace">
                {m}×
              </text>
            ))}
          </g>
        )}

        <path d={avgPath} fill="none" stroke="#64748b" strokeWidth={2} strokeLinejoin="round" opacity={0.85} />
        <path d={rollPath} fill="none" stroke="#22d3ee" strokeWidth={2.5} strokeLinejoin="round" />

        {samples.map((p, i) => {
          const prev = samples[i - 1] || { e: 0, c: 0 };
          return (
            <g key={`m-${i}`}>
              {p.e > prev.e && (
                <text x={X(p.t)} y={Y(rolling[i]) - 6} fill="#fb7185" fontSize={11} textAnchor="middle">
                  ✕
                </text>
              )}
              {p.c > prev.c && <path d={`M${X(p.t)},204 l-5,9 h10z`} fill="#fb7185" />}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <span><span className="font-bold text-cyan-400">—</span> 10s rolling WPM</span>
        <span><span className="font-bold text-slate-400">—</span> Run average</span>
        <span><span className="font-bold text-rose-400">✕</span> Mistake</span>
        <span><span className="font-bold text-rose-400">▲</span> City lost</span>
        <span><span className="font-bold text-purple-400">┆</span> New wave</span>
        {difficulty === 3 && (
          <span><span className="font-bold text-yellow-400">┄</span> Adaptive speed</span>
        )}
      </div>
    </div>
  );
}
