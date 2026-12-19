import { Keyboard, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../types/cortex';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface HudBarProps {
  hud: HudSnapshot;
  coachOpen: boolean;
  musicOn: boolean;
  onToggleCoach: () => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onEndRun: () => void;
}

export function HudBar({
  hud,
  coachOpen,
  musicOn,
  onToggleCoach,
  onToggleMusic,
  onToggleMute,
  onTogglePause,
  onEndRun,
}: HudBarProps) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#050811] px-4 py-2.5 sm:px-6">
      {/* Brand + live mode timer / ghost delta */}
      <div className="flex min-w-0 items-baseline gap-3 shrink-0">
        <span className="font-display text-2xl font-extrabold tracking-widest text-white whitespace-nowrap">
          CORTEX
        </span>
        {hud.timeLeft !== null && (
          <span
            className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
              hud.timeLeft <= 10 ? 'text-rose-400' : 'text-amber-300'
            }`}
          >
            {formatClock(hud.timeLeft)}
          </span>
        )}
        {hud.overdrive && (
          <span className="font-mono text-xs font-extrabold tracking-wider text-purple-300 whitespace-nowrap">
            OVERDRIVE 2×
          </span>
        )}
        {hud.ghostDelta !== null && hud.ghostScore !== null && (() => {
          const maxScore = Math.max(hud.score, hud.ghostScore, 100);
          const deltaRatio = Math.max(-1, Math.min(1, hud.ghostDelta / Math.max(300, maxScore * 0.4)));
          const markerPct = 50 + deltaRatio * 46;
          const ahead = hud.ghostDelta >= 0;
          return (
            <div className="hidden items-center gap-2 lg:flex" title="Your score vs. personal ghost pace">
              <div className="relative h-2 w-24 overflow-hidden rounded-full bg-slate-800">
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-500" />
                <div
                  className={`absolute top-0 bottom-0 transition-all duration-150 ${
                    ahead ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                  style={
                    ahead
                      ? { left: '50%', width: `${Math.max(3, deltaRatio * 46)}%` }
                      : { left: `${markerPct}%`, width: `${Math.max(3, -deltaRatio * 46)}%` }
                  }
                />
              </div>
              <span
                className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                  ahead ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                Ghost {ahead ? `+${hud.ghostDelta}` : hud.ghostDelta}
              </span>
            </div>
          );
        })()}
        {hud.drillLabel && (
          <span className="hidden max-w-[180px] truncate text-xs font-medium text-amber-300 xl:inline">
            Drill · {hud.drillLabel}
          </span>
        )}
      </div>

      {/* Live metrics with tabular numerals */}
      <div className="flex flex-1 items-center justify-center gap-4 overflow-x-auto text-xs sm:gap-6">
        <Metric label="Wave" value={hud.wave} />
        <Metric label="Score" value={hud.score.toLocaleString()} accent="text-yellow-300" />
        <Metric label="Best" value={hud.best.toLocaleString()} accent="text-amber-300" hideOnSmall />
        <Metric label="Combo" value={hud.combo} />
        <Metric label="Alt" value={hud.alt} accent="text-purple-300" />
        <Metric label="WPM" value={hud.wpm} accent="text-cyan-300" />
        <Metric
          label="Acc"
          value={hud.acc == null ? '--' : `${hud.acc}%`}
          accent={hud.acc != null && hud.acc < 90 ? 'text-rose-400' : 'text-emerald-300'}
        />
        <Metric label="Cities" value={hud.citiesAlive} accent={hud.citiesAlive <= 2 ? 'text-rose-400' : 'text-slate-100'} />
        {hud.difficulty === 3 && (
          <Metric
            label="Speed"
            value={`${hud.speedMult.toFixed(2)}×${hud.speedDelta > 0.01 ? '▲' : hud.speedDelta < -0.01 ? '▼' : ''}`}
            accent="text-purple-300"
            hideOnSmall
          />
        )}
      </div>

      {/* Functional controls */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleCoach}
          title="Toggle live keyboard coach"
          className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
            coachOpen
              ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
              : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Coach</span>
        </button>

        <button
          type="button"
          onClick={onToggleMusic}
          title={musicOn ? 'Turn off ambient music' : 'Turn on calm ambient music'}
          className={`inline-flex h-9 w-9 items-center justify-center shrink-0 rounded-md border transition-colors ${
            musicOn
              ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
              : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:border-slate-500 hover:text-white'
          }`}
          aria-label={musicOn ? 'Turn off ambient music' : 'Turn on ambient music'}
          aria-pressed={musicOn}
        >
          <Music className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          title="Mute or unmute (Tab)"
          className="inline-flex h-9 w-9 items-center justify-center shrink-0 rounded-md border border-slate-700 bg-slate-900/60 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
          aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
        >
          {hud.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onTogglePause}
          title="Pause or resume"
          className="inline-flex h-9 w-9 items-center justify-center shrink-0 rounded-md border border-slate-700 bg-slate-900/60 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
          aria-label={hud.screen === 'PAUSED' ? 'Resume game' : 'Pause game'}
        >
          {hud.screen === 'PAUSED' ? <Play className="h-4 w-4 text-emerald-400" /> : <Pause className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onEndRun}
          className={`h-9 whitespace-nowrap shrink-0 rounded-md border px-3 text-xs font-semibold transition-colors ${
            hud.quitArmed
              ? 'border-rose-400 bg-rose-500/20 text-rose-200'
              : 'border-slate-700 bg-slate-900/60 text-rose-400 hover:border-rose-500/60'
          }`}
        >
          {hud.quitArmed ? 'Confirm End' : hud.isTut ? 'Exit' : 'End Run'}
        </button>
      </div>
    </header>
  );
}

function Metric({
  label,
  value,
  accent = 'text-white',
  hideOnSmall = false,
}: {
  label: string;
  value: string | number;
  accent?: string;
  hideOnSmall?: boolean;
}) {
  return (
    <div className={`${hideOnSmall ? 'hidden lg:flex' : 'flex'} items-baseline gap-1.5 whitespace-nowrap`}>
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
      <span className={`font-mono text-sm font-bold tabular-nums ${accent}`}>{value}</span>
    </div>
  );
}
