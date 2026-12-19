import { useRef, useState } from 'react';
import { Download, Target, Trash2, Upload, X } from 'lucide-react';
import {
  buildBigramChips,
  buildConfusionPairs,
  computeDayStreak,
  DIFFICULTY_LABELS,
  filterLeaderboard,
  MODE_LABELS,
} from '../analytics/diagnostics';
import { getCharMapForBoard, LAYOUT_LABELS } from '../data/layouts';
import { exportConfigJson, validateImportedConfig } from '../storage/persistence';
import type {
  CompiledBoard,
  DifficultyId,
  DrillTarget,
  GameModeId,
  PersistedConfig,
} from '../types/cortex';
import { FingerAccuracyChart } from './FingerAccuracyChart';
import { HeatmapCanvas } from './HeatmapCanvas';
import { ProgressTrendChart } from './ProgressTrendChart';

interface StatsModalProps {
  cfg: PersistedConfig;
  board: CompiledBoard;
  onClose: () => void;
  onImport: (nextCfg: PersistedConfig) => void;
  onClearStats: () => void;
  onStartDrill: (targets: DrillTarget[]) => void;
  onNotify: (msg: string, tone: 'ok' | 'error') => void;
}

export function StatsModal({
  cfg,
  board,
  onClose,
  onImport,
  onClearStats,
  onStartDrill,
  onNotify,
}: StatsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [lbMode, setLbMode] = useState<GameModeId | 'all'>('all');
  const [lbDif, setLbDif] = useState<DifficultyId | 'all'>('all');
  const [lbScopeBoard, setLbScopeBoard] = useState<boolean>(true);

  const ex = cfg.lay === 'custom' && cfg.ex ? cfg.ex[board.id] || {} : {};
  const charBySlot = getCharMapForBoard(board, cfg.lay, cfg.custom, ex);
  const bigrams = buildBigramChips(cfg.bg[board.id], charBySlot, board, 4, 10);
  const confusions = buildConfusionPairs(cfg.cm, 8);

  const timedRuns = cfg.hist.filter((h) => h.t >= 20);
  const accRuns = cfg.hist.filter((h) => h.acc != null);
  const avgWpm = timedRuns.length
    ? Math.round(timedRuns.reduce((sum, x) => sum + x.wpm, 0) / timedRuns.length)
    : '--';
  const avgAcc = accRuns.length
    ? `${Math.round(accRuns.reduce((sum, x) => sum + (x.acc || 0), 0) / accRuns.length)}%`
    : '--';
  const streak = computeDayStreak(cfg.hist.map((x) => x.ts));

  const filteredLb = filterLeaderboard(cfg.sc, {
    mode: lbMode,
    difficulty: lbDif,
    boardId: lbScopeBoard ? board.id : 'all',
  }).slice(0, 10);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = validateImportedConfig(String(reader.result || ''));
      if (!next) {
        onNotify('That file is not a valid CORTEX backup.', 'error');
        return;
      }
      onImport(next);
      onNotify('Imported saved progress and stats.', 'ok');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Stats and history"
    >
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-slate-800 bg-[#080d18] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white">Stats &amp; Leaderboard</h2>
            <p className="text-xs text-slate-400">Stored locally in this browser · export anytime for backup</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white"
            aria-label="Close stats"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Overview KPIs */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="Avg WPM" value={avgWpm} accent="text-cyan-300" />
          <MiniStat label="Avg Accuracy" value={avgAcc} accent="text-emerald-300" />
          <MiniStat label="Total Runs" value={cfg.hist.length} />
          <MiniStat label="Day Streak" value={streak} accent="text-amber-300" />
        </div>

        {/* Multi-session Learning Progression */}
        <section className="mt-6 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-200">Learning Progress Over Time</h3>
          <ProgressTrendChart history={cfg.hist} />
        </section>

        {/* Filtered Leaderboard */}
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-200">Leaderboard (Separated by Mode &amp; Difficulty)</h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={lbMode}
                onChange={(e) => setLbMode(e.target.value === 'all' ? 'all' : (Number(e.target.value) as GameModeId))}
                className="rounded-md border border-slate-700 bg-[#0b1220] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">All modes</option>
                <option value={0}>Endless</option>
                <option value={1}>Timed 3m</option>
                <option value={2}>Daily</option>
                <option value={3}>Seeded</option>
              </select>
              <select
                value={lbDif}
                onChange={(e) => setLbDif(e.target.value === 'all' ? 'all' : (Number(e.target.value) as DifficultyId))}
                className="rounded-md border border-slate-700 bg-[#0b1220] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">All difficulties</option>
                <option value={0}>Chill</option>
                <option value={1}>Normal</option>
                <option value={2}>Hard</option>
                <option value={3}>Adaptive</option>
              </select>
              <button
                type="button"
                onClick={() => setLbScopeBoard((v) => !v)}
                className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                  lbScopeBoard
                    ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                    : 'border-slate-700 text-slate-400'
                }`}
              >
                {lbScopeBoard ? board.label : 'All boards'}
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-[#0b1220]">
            {filteredLb.length > 0 ? (
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Score</th>
                    <th className="px-3 py-2.5 font-medium">Wave</th>
                    <th className="px-3 py-2.5 font-medium">WPM</th>
                    <th className="px-3 py-2.5 font-medium">Acc</th>
                    <th className="px-3 py-2.5 font-medium">Mode</th>
                    <th className="px-3 py-2.5 font-medium">Layout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredLb.map((entry, idx) => (
                    <tr key={`${entry.ts}-${idx}`} className="text-slate-300">
                      <td className="px-3 py-2 font-mono font-bold text-yellow-300">{entry.s.toLocaleString()}</td>
                      <td className="px-3 py-2 font-mono">{entry.w}</td>
                      <td className="px-3 py-2 font-mono text-cyan-300">{entry.wpm}</td>
                      <td className="px-3 py-2 font-mono">{entry.acc == null ? '--' : `${entry.acc}%`}</td>
                      <td className="px-3 py-2">{MODE_LABELS[entry.md]} · {DIFFICULTY_LABELS[entry.d]}</td>
                      <td className="px-3 py-2 text-slate-400">{LAYOUT_LABELS[entry.lay]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="p-5 text-center text-sm text-slate-400">No runs match these filters yet.</p>
            )}
          </div>
        </section>

        {/* All-Time Heatmap */}
        <section className="mt-8">
          <h3 className="text-sm font-semibold text-slate-200">All-Time Key Heatmap · {board.label}</h3>
          <div className="mt-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <HeatmapCanvas board={board} charBySlot={charBySlot} data={cfg.ps[board.id] || {}} minAttempts={3} />
          </div>
        </section>

        {/* All-Time Per-Finger Accuracy */}
        <section className="mt-6 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <FingerAccuracyChart
            board={board}
            charBySlot={charBySlot}
            keyStats={cfg.ps[board.id]}
            colorBlind={Boolean(cfg.cb)}
            onStartDrill={(targets) => {
              onClose();
              onStartDrill(targets);
            }}
          />
        </section>

        {/* Bigrams + Confusions */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-200">Weakest Transitions</h3>
              {bigrams.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDrill(
                      bigrams.slice(0, 4).map((b) => ({
                        a: b.a,
                        b: b.b,
                        label: `${b.a.toUpperCase()}→${b.b.toUpperCase()}`,
                      }))
                    );
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-amber-400 px-3 py-1 text-xs font-bold text-[#070b14] hover:bg-amber-300"
                >
                  <Target className="h-3.5 w-3.5" />
                  Drill
                </button>
              )}
            </div>
            {bigrams.length > 0 ? (
              <div className="mt-3 divide-y divide-slate-800/70">
                {bigrams.map((b) => (
                  <div key={b.key} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-mono font-bold text-amber-300">
                      {b.a.toUpperCase()} → {b.b.toUpperCase()}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {Math.round(b.errRate * 100)}% missed{b.avgMs > 0 ? ` · ${Math.round(b.avgMs)} ms` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">Play more runs to detect your slowest and most error-prone transitions.</p>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <h3 className="text-sm font-semibold text-slate-200">All-Time Key Confusions</h3>
            {confusions.length > 0 ? (
              <div className="mt-3 divide-y divide-slate-800/70">
                {confusions.map((c) => (
                  <div key={`${c.typed}>${c.expected}`} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-mono text-slate-200">
                      Pressed <strong className="text-rose-400">{c.typed.toUpperCase()}</strong> for{' '}
                      <strong className="text-emerald-400">{c.expected.toUpperCase()}</strong>
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">{c.count}×</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">No substitutions logged yet.</p>
            )}
          </section>
        </div>

        {/* Footer actions */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportConfigJson(cfg)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleImportFile} />
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-rose-500/40 px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Stats
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300">Clear history &amp; key stats?</span>
              <button
                type="button"
                onClick={() => {
                  onClearStats();
                  setConfirmClear(false);
                }}
                className="whitespace-nowrap shrink-0 rounded-md bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="whitespace-nowrap shrink-0 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, accent = 'text-white' }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 text-center">
      <div className={`font-display text-3xl font-extrabold tabular-nums ${accent}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{label}</div>
    </div>
  );
}
