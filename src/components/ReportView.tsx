import { useState } from 'react';
import { BarChart3, Check, Copy, Download, Link2, Play, Star, Target } from 'lucide-react';
import {
  buildBigramChips,
  buildCoachInsight,
  buildConfusionPairs,
  buildNextRankGoal,
  computeChampionshipGrade,
  computeRunErgonomics,
  DIFFICULTY_LABELS,
  MODE_LABELS,
} from '../analytics/diagnostics';
import { LAYOUT_LABELS } from '../data/layouts';
import { TRAINING_TRACKS } from '../data/lessons';
import type { CompiledBoard, DrillTarget, PersistedConfig, RunReport } from '../types/cortex';
import { FingerAccuracyChart } from './FingerAccuracyChart';
import { HeatmapCanvas } from './HeatmapCanvas';
import { WpmChart } from './WpmChart';

interface ReportViewProps {
  report: RunReport;
  cfg: PersistedConfig;
  board: CompiledBoard;
  onPlayAgain: () => void;
  onOpenStats: () => void;
  onBackToMenu: () => void;
  onStartDrill: (targets: DrillTarget[]) => void;
  onStartLesson: (lessonId: string) => void;
}

export function ReportView({
  report,
  cfg,
  board,
  onPlayAgain,
  onOpenStats,
  onBackToMenu,
  onStartDrill,
  onStartLesson,
}: ReportViewProps) {
  const [heatMode, setHeatMode] = useState<'run' | 'all'>('run');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const worstBigrams = buildBigramChips(report.runBigrams, report.charBySlot, board, 2, 6);
  const allTimeBigrams = buildBigramChips(cfg.bg[board.id], report.charBySlot, board, 3, 6);
  const drillCandidates = worstBigrams.length ? worstBigrams : allTimeBigrams;
  const confusions = buildConfusionPairs(report.runConfusion, 6);
  const ergo = computeRunErgonomics({
    runBigrams: report.runBigrams,
    board,
    leftAcc: report.leftAcc,
    rightAcc: report.rightAcc,
  });
  const grade = computeChampionshipGrade({
    wpm: report.wpm,
    accuracy: report.accuracy,
    consistency: report.consistency,
    leftAcc: report.leftAcc,
    rightAcc: report.rightAcc,
    endedEarly: report.endedEarly,
  });
  const coachInsight = buildCoachInsight({
    ergo,
    accuracy: report.accuracy,
    wpm: report.wpm,
    bestAlt: report.bestAlt,
    avgReactionMs: report.avgReactionMs,
    leftReactionMs: report.leftReactionMs,
    rightReactionMs: report.rightReactionMs,
    topConfusion: confusions[0],
  });
  const nextRankGoal = buildNextRankGoal({
    grade,
    accuracy: report.accuracy,
    wpm: report.wpm,
    endedEarly: report.endedEarly,
  });
  const confusedTargets: DrillTarget[] = Array.from(new Set(confusions.map((c) => c.expected)))
    .slice(0, 6)
    .map((ch) => ({ a: ch, b: '', label: ch.toUpperCase() }));

  const copyCode = async () => {
    if (!report.challengeCode) return;
    try {
      await navigator.clipboard.writeText(report.challengeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const copyInviteLink = async () => {
    if (!report.challengeCode) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('challenge', report.challengeCode);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const downloadShareCard = () => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 630;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1200, 630);
    grad.addColorStop(0, '#050811');
    grad.addColorStop(0.55, '#0b1220');
    grad.addColorStop(1, '#0d192e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle framing accents
    ctx.strokeStyle = 'rgba(34,211,238,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 1128, 558);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('CORTEX · LAST LIGHT', 76, 98);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillText(
      `${MODE_LABELS[report.mode]}  ·  ${DIFFICULTY_LABELS[report.difficulty]}  ·  ${report.boardLabel}  ·  ${LAYOUT_LABELS[report.layoutId]}`,
      76,
      134
    );

    // Giant grade emblem on right
    ctx.textAlign = 'right';
    ctx.fillStyle = grade.color;
    ctx.font = '800 180px "Barlow Condensed", sans-serif';
    ctx.fillText(grade.letter, 1110, 260);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 24px "Barlow Condensed", sans-serif';
    ctx.fillText(grade.label.toUpperCase(), 1110, 298);

    // Primary score & KPIs
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 108px "Barlow Condensed", sans-serif';
    ctx.fillText(report.score.toLocaleString(), 76, 268);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.fillText('TOTAL SCORE', 76, 300);

    const kpis = [
      ['WPM', `${report.wpm}`, '#22d3ee'],
      ['ACCURACY', report.accuracy == null ? '--' : `${report.accuracy}%`, '#34d399'],
      ['L / R HAND', `${report.leftAcc ?? '--'}% / ${report.rightAcc ?? '--'}%`, '#f8fafc'],
      ['BEST ALT', `${report.bestAlt}`, '#c084fc'],
    ];
    kpis.forEach(([label, val, col], idx) => {
      const x = 76 + idx * 260;
      ctx.fillStyle = col;
      ctx.font = '800 50px "Barlow Condensed", sans-serif';
      ctx.fillText(val, x, 412);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(label, x, 444);
    });

    ctx.fillStyle = 'rgba(148,163,184,0.2)';
    ctx.fillRect(76, 488, 1048, 1);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillText(coachInsight.slice(0, 96), 76, 534);
    if (report.challengeCode) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(`CODE: ${report.challengeCode}`, 76, 568);
    }

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `cortex-run-${report.score}.png`;
    a.click();
  };

  const lessonIdx = report.lessonId ? TRAINING_TRACKS.findIndex((t) => t.id === report.lessonId) : -1;
  const currentTrack = lessonIdx >= 0 ? TRAINING_TRACKS[lessonIdx] : null;
  const nextTrack = lessonIdx >= 0 && lessonIdx < TRAINING_TRACKS.length - 1 ? TRAINING_TRACKS[lessonIdx + 1] : null;

  const title = report.endedEarly
    ? 'Run Ended Early'
    : report.timeUp
      ? 'Time Up'
      : report.lessonTitle
        ? report.lessonTitle
        : report.mode === 4
          ? 'Drill Complete'
          : 'Run Summary';

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-5xl px-6 py-8">
        {/* Header row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-5">
            <div className="text-center leading-none">
              <div
                className="font-display text-6xl font-extrabold tabular-nums"
                style={{ color: grade.color }}
                aria-label={`Rank ${grade.letter}`}
              >
                {grade.letter}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {grade.label}
              </div>
            </div>
            <div>
              <h1 className="font-display text-4xl font-extrabold tracking-wide text-white">{title}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
                <span>{MODE_LABELS[report.mode]}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[report.difficulty]}</span>
                <span aria-hidden="true">·</span>
                <span>{report.boardLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{LAYOUT_LABELS[report.layoutId]}</span>
                {report.seed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-slate-300">Seed {report.seed}</span>
                  </>
                )}
                {report.pausedCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">Paused {report.pausedCount}×</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToMenu}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
            >
              Setup
            </button>
            <button
              type="button"
              onClick={downloadShareCard}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
            >
              <Download className="h-4 w-4" />
              Save Card
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
            >
              <BarChart3 className="h-4 w-4" />
              Stats
            </button>
            {nextTrack && (report.lessonStars || 0) >= 1 && (
              <button
                type="button"
                onClick={() => onStartLesson(nextTrack.id)}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-[#070b14] transition-colors hover:bg-amber-300"
              >
                Next Lesson
              </button>
            )}
            <button
              type="button"
              onClick={() => (report.lessonId ? onStartLesson(report.lessonId) : onPlayAgain())}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-bold text-[#070b14] transition-colors hover:bg-cyan-300"
            >
              <Play className="h-4 w-4 fill-current" />
              {report.lessonId ? 'Retry Lesson' : 'Play Again'}
            </button>
          </div>
        </div>

        {/* Focused one-line coaching takeaway & next rank goal */}
        <div className="mt-5 space-y-1.5 text-sm leading-relaxed">
          <p className="text-slate-300">
            <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">Coach · </span>
            {coachInsight}
          </p>
          <p className="text-xs text-slate-400">{nextRankGoal}</p>
        </div>

        {currentTrack && report.lessonStars !== undefined && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0b1220] px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1" aria-label={`${report.lessonStars} of 3 stars`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-6 w-6 ${
                      n <= report.lessonStars! ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {report.lessonStars === 3
                    ? 'Mastered'
                    : report.lessonStars === 2
                      ? 'Accuracy Goal Met'
                      : report.lessonStars === 1
                        ? 'Lesson Passed'
                        : 'Keep Practicing'}
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  Target: {currentTrack.targetAcc}% accuracy · {currentTrack.targetWpm} WPM
                  {currentTrack.targetAlt != null ? ` · ${currentTrack.targetAlt} alt streak` : ''}
                  {currentTrack.targetCleanDrills != null ? ` · ${currentTrack.targetCleanDrills} clean drills` : ''}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* KPI grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <KpiCard label="Score" value={report.score.toLocaleString()} accent="text-yellow-300" note={report.isNewBestScore ? 'New personal best' : undefined} />
          <KpiCard label="WPM" value={report.wpm} accent="text-cyan-300" note={report.isNewBestWpm ? 'New speed best' : `Raw ${report.rawWpm}`} />
          <KpiCard label="Accuracy" value={report.accuracy == null ? '--' : `${report.accuracy}%`} />
          <KpiCard label="Left Hand" value={report.leftAcc == null ? '--' : `${report.leftAcc}%`} accent={cfg.cb ? 'text-blue-300' : 'text-cyan-300'} />
          <KpiCard label="Right Hand" value={report.rightAcc == null ? '--' : `${report.rightAcc}%`} accent={cfg.cb ? 'text-amber-300' : 'text-rose-300'} />
          <KpiCard label="Reaction" value={report.avgReactionMs == null ? '--' : `${report.avgReactionMs} ms`} note={report.consistency != null ? `${report.consistency}% steady` : undefined} />
        </div>

        {/* Secondary stats row as clean unboxed metadata */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-800/80 pb-5 text-xs text-slate-400 tabular-nums">
          <span>Wave <strong className="font-mono text-slate-200">{report.wave}</strong></span>
          <span>Best chain <strong className="font-mono text-slate-200">{report.bestChain}</strong></span>
          <span>Best alternation <strong className="font-mono text-slate-200">{report.bestAlt}</strong></span>
          <span>Duration <strong className="font-mono text-slate-200">{report.durationSec}s</strong></span>
          {ergo.totalBigrams > 0 && (
            <>
              <span>SFB <strong className="font-mono text-amber-300">{Math.round(ergo.sfbRate * 100)}%</strong></span>
              <span>Scissor <strong className="font-mono text-slate-200">{Math.round(ergo.scissorRate * 100)}%</strong></span>
            </>
          )}
          {ergo.handGap != null && (
            <span>Hand delta <strong className={`font-mono ${ergo.handGap >= 6 ? 'text-rose-400' : 'text-emerald-400'}`}>{ergo.handGap}%</strong></span>
          )}
          {(report.leftReactionMs != null || report.rightReactionMs != null) && (
            <span>
              Lock speed <strong className="font-mono text-slate-200">L {report.leftReactionMs ?? '--'}ms / R {report.rightReactionMs ?? '--'}ms</strong>
            </span>
          )}
          {report.drillsTotal > 0 && (
            <span>Clean drills <strong className="font-mono text-amber-300">{report.drillsClean}/{report.drillsTotal}</strong></span>
          )}
          {report.pulses > 0 && (
            <span>Sync pulses <strong className="font-mono text-purple-300">{report.pulses}</strong></span>
          )}
          {report.difficulty === 3 && (
            <span>End speed <strong className="font-mono text-purple-300">{report.endSpeed.toFixed(2)}×</strong></span>
          )}
        </div>

        {/* Challenge code copy row */}
        {report.challengeCode && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1220] px-4 py-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-400">Challenge code (includes board &amp; layout)</div>
              <div className="mt-0.5 break-all font-mono text-sm font-semibold text-amber-300">{report.challengeCode}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyInviteLink}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-500/60"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
              </button>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>
          </div>
        )}

        {/* WPM chart */}
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-slate-200">Pacing Over the Run</h2>
          <div className="mt-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <WpmChart samples={report.samples} difficulty={report.difficulty} />
          </div>
        </section>

        {/* Key accuracy heatmap */}
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-200">Key Accuracy Heatmap</h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setHeatMode('run')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  heatMode === 'run' ? 'bg-cyan-400 text-[#070b14]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                This Run
              </button>
              <button
                type="button"
                onClick={() => setHeatMode('all')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  heatMode === 'all' ? 'bg-cyan-400 text-[#070b14]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All Time
              </button>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <HeatmapCanvas
              board={board}
              charBySlot={report.charBySlot}
              data={heatMode === 'run' ? report.runKeyStats : cfg.ps[board.id] || {}}
              minAttempts={heatMode === 'run' ? 1 : 3}
            />
            <div className="mt-2.5 flex items-center justify-center gap-2 text-xs text-slate-400">
              <span>Fewer mistakes</span>
              <span
                className="inline-block h-2 w-20 rounded-full"
                style={{ background: 'linear-gradient(90deg, hsl(145,68%,32%), hsl(60,68%,32%), hsl(0,68%,32%))' }}
              />
              <span>More mistakes · grey means untyped</span>
            </div>
          </div>
        </section>

        {/* Per-finger accuracy breakdown */}
        <section className="mt-6 rounded-xl border border-slate-800 bg-[#0b1220] p-5">
          <FingerAccuracyChart
            board={board}
            charBySlot={report.charBySlot}
            keyStats={heatMode === 'run' ? report.runKeyStats : cfg.ps[board.id]}
            colorBlind={Boolean(cfg.cb)}
            onStartDrill={onStartDrill}
          />
        </section>

        {/* Actionable Coaching: Bigrams + Confusion Matrix */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-200">Transitions to Practice</h2>
              {drillCandidates.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onStartDrill(
                      drillCandidates.slice(0, 4).map((b) => ({
                        a: b.a,
                        b: b.b,
                        label: `${b.a.toUpperCase()}→${b.b.toUpperCase()}`,
                      }))
                    )
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#070b14] transition-colors hover:bg-amber-300"
                >
                  <Target className="h-3.5 w-3.5" />
                  Drill These Now
                </button>
              )}
            </div>

            {worstBigrams.length > 0 ? (
              <div className="mt-4 divide-y divide-slate-800/80">
                {worstBigrams.map((b) => (
                  <div key={b.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="font-mono font-bold text-amber-300">
                      {b.a.toUpperCase()} → {b.b.toUpperCase()}
                    </span>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {Math.round(b.errRate * 100)}% missed
                      {b.avgMs > 0 && ` · ${Math.round(b.avgMs)} ms`}
                      {b.cls === 'SFB' ? ' · same finger' : b.cls === 'SCISSOR' ? ' · scissor' : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-400">
                Play a few more waves to collect enough same-hand transitions for targeted drills.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-200">Key Confusions This Run</h2>
              {confusedTargets.length > 0 && (
                <button
                  type="button"
                  onClick={() => onStartDrill(confusedTargets)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-rose-400/90 px-3 py-1.5 text-xs font-bold text-[#070b14] transition-colors hover:bg-rose-300"
                >
                  <Target className="h-3.5 w-3.5" />
                  Drill Confused Keys
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">Shows which key you pressed when a different key was expected.</p>
            {confusions.length > 0 ? (
              <div className="mt-4 divide-y divide-slate-800/80">
                {confusions.map((c) => (
                  <div key={`${c.typed}>${c.expected}`} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="font-mono font-semibold text-slate-100">
                      Pressed <span className="text-rose-400">{c.typed.toUpperCase()}</span> instead of{' '}
                      <span className="text-emerald-400">{c.expected.toUpperCase()}</span>
                    </span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">{c.count}×</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-400">
                No mismatched key substitutions recorded in this run.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent = 'text-white',
  note,
}: {
  label: string;
  value: string | number;
  accent?: string;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
      <div className="text-xs font-medium text-slate-400">{label}</div>
      <div className={`mt-1 font-display text-3xl font-extrabold leading-none tabular-nums ${accent}`}>
        {value}
      </div>
      {note && <div className="mt-1.5 text-[11px] font-medium text-slate-400">{note}</div>}
    </div>
  );
}
