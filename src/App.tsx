/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CortexAudio } from './audio/synth';
import { HudBar } from './components/HudBar';
import { LiveCoachBar } from './components/LiveCoachBar';
import { MenuScreen } from './components/MenuScreen';
import { ReportView } from './components/ReportView';
import { StatsModal } from './components/StatsModal';
import { getAllBoards, resolveBoard, resolveBoardQueryParam } from './data/boards';
import { getCharMapForBoard } from './data/layouts';
import { parseSeedInput } from './engine/rng';
import { CortexSimulation, FIXED_STEP } from './engine/simulation';
import { CockpitRenderer } from './render/cockpitRenderer';
import { loadConfig, resetAllStorage, saveConfig } from './storage/persistence';
import type { DrillTarget, HudSnapshot, LayoutId, PersistedConfig, RawBoardDef, RunReport } from './types/cortex';

interface ToastMsg {
  text: string;
  tone: 'ok' | 'error';
  id: number;
}

export default function App() {
  const challengeToastRef = useRef<string | null>(null);
  const [cfg, setCfg] = useState<PersistedConfig>(() => {
    const initial = loadConfig();
    try {
      const q = new URLSearchParams(window.location.search);
      const kbParam = q.get('kb') || q.get('keyboard') || q.get('hw');
      if (kbParam) {
        const resolved = resolveBoardQueryParam(kbParam, initial.boards);
        if (resolved) {
          initial.board = resolved;
          saveConfig(initial);
        }
      }
      const chParam = q.get('challenge') || q.get('code');
      if (chParam) {
        const parsed = parseSeedInput(chParam);
        if (parsed.seed) {
          initial.md = 3;
          initial.sd = chParam.trim();
          if (parsed.difficulty != null) initial.dif = parsed.difficulty;
          if (parsed.boardId) {
            const resolvedBoard = resolveBoardQueryParam(parsed.boardId, initial.boards);
            if (resolvedBoard) initial.board = resolvedBoard;
          }
          if (parsed.layoutId && ['qwerty', 'colemak', 'colemak_dh', 'dvorak'].includes(parsed.layoutId)) {
            initial.lay = parsed.layoutId as LayoutId;
          }
          saveConfig(initial);
          challengeToastRef.current = `Loaded challenge seed ${parsed.seed}`;
        }
      }
    } catch {
      // Ignore invalid URL query params
    }
    return initial;
  });

  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'MENU',
    wave: 1,
    score: 0,
    best: 0,
    combo: 0,
    alt: 0,
    wpm: 0,
    acc: null,
    overdrive: false,
    citiesAlive: 8,
    difficulty: cfg.dif,
    mode: cfg.md,
    speedMult: 1,
    speedDelta: 0,
    sync: 0,
    timeLeft: null,
    ghostDelta: null,
    ghostScore: null,
    crossBeams: [],
    quitArmed: false,
    muted: Boolean(cfg.mute),
    isTut: false,
    tutStep: 0,
    banner: null,
    hint: null,
    nextKeys: [null, null],
    bossActive: false,
    drillLabel: null,
    lastFlash: null,
    jammed: [0, 0],
    unlockedKeys: [],
  });

  const [report, setReport] = useState<RunReport | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const toastSeqRef = useRef(0);

  const canvasLeftRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRightRef = useRef<HTMLCanvasElement | null>(null);
  const cockpitRef = useRef<HTMLDivElement | null>(null);

  const audioRef = useRef<CortexAudio | null>(null);
  const simRef = useRef<CortexSimulation | null>(null);
  const rendererRef = useRef<CockpitRenderer | null>(null);
  const cfgRef = useRef<PersistedConfig>(cfg);
  cfgRef.current = cfg;

  const notify = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = ++toastSeqRef.current;
    setToast({ text, tone, id });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (challengeToastRef.current) {
      notify(challengeToastRef.current, 'ok');
      challengeToastRef.current = null;
    }
  }, [notify]);

  const persist = useCallback((next: PersistedConfig) => {
    saveConfig(next);
    setCfg({ ...next });
  }, []);

  // Initialize simulation, renderer, and audio once
  if (!audioRef.current) {
    audioRef.current = new CortexAudio();
    audioRef.current.updateSettings({
      sk: cfg.sk,
      fx: cfg.fx,
      music: cfg.music,
      pan: cfg.pan,
      mute: cfg.mute,
      vol: cfg.vol,
    });
  }
  if (!rendererRef.current) {
    rendererRef.current = new CockpitRenderer();
  }
  if (!simRef.current) {
    simRef.current = new CortexSimulation(cfg, audioRef.current, {
      onSave: persist,
      onHud: (snap) => setHud(snap),
      onReport: (rep) => setReport(rep),
    });
  }

  const updateCfg = useCallback(
    (patch: Partial<PersistedConfig>) => {
      const next: PersistedConfig = { ...cfgRef.current, ...patch };
      saveConfig(next);
      cfgRef.current = next;
      setCfg(next);
      simRef.current?.setConfig(next);
    },
    []
  );

  const handleCustomLayout = useCallback((rows: string[], ex: Record<number, string>) => {
    const cur = cfgRef.current;
    const nextEx = { ...(cur.ex || {}), [cur.board]: ex };
    updateCfg({ lay: 'custom', custom: rows, ex: nextEx });
  }, [updateCfg]);

  const handleAddBoard = useCallback((raw: RawBoardDef) => {
    const cur = cfgRef.current;
    const others = (cur.boards || []).filter((b) => b.id !== raw.id);
    updateCfg({ boards: [...others, raw], board: raw.id });
  }, [updateCfg]);

  const startGame = useCallback(
    (tutorial: boolean, drillTargets?: DrillTarget[], lessonId?: string) => {
      setStatsOpen(false);
      simRef.current?.setConfig(cfgRef.current);
      const err = simRef.current?.start({ tutorial, drillTargets, lessonId });
      if (err) {
        notify(err, 'error');
      }
    },
    [notify]
  );

  const toggleMute = useCallback(() => {
    const nextMute = cfgRef.current.mute ? 0 : 1;
    updateCfg({ mute: nextMute });
    if (!nextMute) audioRef.current?.keyStroke(0, true, 0);
  }, [updateCfg]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;

      if (statsOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setStatsOpen(false);
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      if (sim.screen === 'MENU' || sim.screen === 'REPORT') {
        const tag = (document.activeElement?.tagName || '').toUpperCase();
        if (e.key === 'Enter' && !['SELECT', 'INPUT', 'TEXTAREA'].includes(tag)) {
          e.preventDefault();
          startGame(!cfgRef.current.tut && sim.screen === 'MENU');
        }
        return;
      }

      if (sim.screen === 'PAUSED') {
        if (e.key === 'Escape') {
          e.preventDefault();
          sim.quitRun();
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          toggleMute();
          return;
        }
        e.preventDefault();
        sim.togglePause();
        return;
      }

      // Active gameplay keys
      const k = e.key;
      if (k === 'Enter') {
        e.preventDefault();
        if (!sim.isTut) {
          if (sim.screen === 'PLAYING' && hud.quitArmed) sim.quitRun();
          else sim.armQuit();
        }
        return;
      }
      if (k === 'Escape' && sim.isTut) {
        e.preventDefault();
        sim.quitRun();
        return;
      }
      if (k === 'Tab') {
        e.preventDefault();
        toggleMute();
        return;
      }
      if (k === ' ') {
        e.preventDefault();
        sim.fireSyncPulse();
        return;
      }
      if (k === 'Backspace' || k === 'Escape') {
        e.preventDefault();
        sim.clearLocks();
        return;
      }

      if (k.length === 1) {
        const ch = k.toLowerCase();
        sim.handleKeyPress(ch);
      }
    };

    const onBlur = () => {
      simRef.current?.autoPauseOnBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
    };
  }, [statsOpen, startGame, toggleMute, hud.quitArmed]);

  // Fixed-timestep simulation loop + audio scheduler
  useEffect(() => {
    const audio = audioRef.current!;
    const sim = simRef.current!;
    const renderer = rendererRef.current!;

    audio.startScheduler(() => sim.getPulseState());

    let rafId = 0;
    let last = performance.now();
    let accum = 0;
    let lastHudPush = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      if (sim.screen === 'PLAYING') {
        accum += dt;
        while (accum >= FIXED_STEP && sim.screen === 'PLAYING') {
          sim.step(FIXED_STEP);
          accum -= FIXED_STEP;
        }
      } else {
        accum = 0;
      }

      if (sim.isRunning()) {
        const cL = canvasLeftRef.current;
        const cR = canvasRightRef.current;
        if (cL) {
          const ctx = cL.getContext('2d');
          if (ctx) renderer.render(ctx, cL, sim, 0, Boolean(cfgRef.current.rm));
        }
        if (cR) {
          const ctx = cR.getContext('2d');
          if (ctx) renderer.render(ctx, cR, sim, 1, Boolean(cfgRef.current.rm));
        }
        if (cockpitRef.current) {
          cockpitRef.current.classList.toggle('cockpit-shake', sim.shaking);
        }
      }

      if (now - lastHudPush >= 65 && sim.isRunning()) {
        sim.pushHud();
        lastHudPush = now;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      audio.stopScheduler();
    };
  }, []);

  const allBoards = getAllBoards(cfg.boards);
  const currentBoard = resolveBoard(cfg.board, cfg.boards);
  const ex = cfg.lay === 'custom' && cfg.ex ? cfg.ex[currentBoard.id] || {} : {};
  const charBySlot = getCharMapForBoard(currentBoard, cfg.lay, cfg.custom, ex);

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {hud.screen === 'MENU' && (
        <MenuScreen
          cfg={cfg}
          board={currentBoard}
          allBoards={allBoards}
          onUpdateCfg={updateCfg}
          onCustomLayout={handleCustomLayout}
          onAddBoard={handleAddBoard}
          onStart={(tut) => startGame(tut)}
          onStartLesson={(lessonId) => startGame(false, undefined, lessonId)}
          onOpenStats={() => setStatsOpen(true)}
          onTestSound={() => audioRef.current?.playDemo()}
          onNotify={notify}
        />
      )}

      {(hud.screen === 'PLAYING' || hud.screen === 'PAUSED') && (
        <div className="flex h-screen flex-col overflow-hidden bg-[#070b14]">
          <HudBar
            hud={hud}
            coachOpen={Boolean(cfg.coach)}
            musicOn={Boolean(cfg.music)}
            onToggleCoach={() => updateCfg({ coach: cfg.coach ? 0 : 1 })}
            onToggleMusic={() => updateCfg({ music: cfg.music ? 0 : 1 })}
            onToggleMute={toggleMute}
            onTogglePause={() => simRef.current?.togglePause()}
            onEndRun={() => {
              const sim = simRef.current;
              if (!sim) return;
              if (sim.isTut || hud.quitArmed) sim.quitRun();
              else sim.armQuit();
            }}
          />

          <main ref={cockpitRef} className="relative flex min-h-0 flex-1 gap-3 p-3 sm:gap-4 sm:p-4">
            {/* Cross-monitor SVG energy arcs jumping across the seam */}
            {hud.crossBeams.length > 0 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 1000 600"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-15 h-full w-full"
              >
                {hud.crossBeams.map((beam) => {
                  const alpha = Math.max(0, Math.min(1, beam.l / beam.maxL));
                  const sx = beam.fromHand === 0 ? beam.fromX * 485 + 8 : 515 + beam.fromX * 485;
                  const sy = beam.fromY * 580 + 10;
                  const tx = beam.fromHand === 0 ? 515 + beam.toX * 485 : beam.toX * 485 + 8;
                  const ty = beam.toY * 580 + 10;
                  const cx = (sx + tx) / 2;
                  const cy = Math.min(sy, ty) - 90;
                  return (
                    <g key={beam.id} opacity={alpha}>
                      <path
                        d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`}
                        fill="none"
                        stroke={beam.color}
                        strokeWidth={6}
                        opacity={0.32}
                      />
                      <path
                        d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                      <circle cx={cx} cy={cy + 45} r={3.5} fill={beam.color} />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Floating center banner */}
            {hud.banner && (
              <div
                className="pointer-events-none absolute top-[32%] left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 text-center font-display text-4xl font-extrabold tracking-widest whitespace-nowrap sm:text-5xl"
                style={{ color: hud.banner.color, textShadow: `0 0 28px ${hud.banner.color}66` }}
              >
                {hud.banner.text}
              </div>
            )}

            {/* Contextual hint / Tutorial card */}
            {hud.hint && hud.screen === 'PLAYING' && (
              <div
                onClick={() => {
                  if (hud.hint?.isTut) simRef.current?.finishTutorial();
                }}
                className={`absolute top-6 left-1/2 z-20 max-w-xl -translate-x-1/2 rounded-xl border border-cyan-400/50 bg-[#050811]/95 px-5 py-3 text-center backdrop-blur-sm ${
                  hud.hint.isTut ? 'cursor-pointer hover:border-cyan-300' : 'pointer-events-none'
                }`}
              >
                <div className="font-display text-2xl font-extrabold tracking-wide text-amber-300">
                  {hud.hint.text}
                </div>
                {hud.hint.sub && <p className="mt-1 text-xs leading-relaxed text-slate-300">{hud.hint.sub}</p>}
                {hud.hint.isTut && <div className="mt-1.5 text-[11px] text-slate-400">Click here to skip tutorial</div>}
              </div>
            )}

            {/* Pause overlay */}
            {hud.screen === 'PAUSED' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050811]/80 backdrop-blur-sm">
                <div className="rounded-2xl border border-slate-700 bg-[#0b1220] px-8 py-6 text-center">
                  <h2 className="font-display text-4xl font-extrabold tracking-widest text-white">PAUSED</h2>
                  <p className="mt-2 text-sm text-slate-400">Press any key to resume, or Escape to end the run.</p>
                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => simRef.current?.togglePause()}
                      className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-bold text-[#070b14] hover:bg-cyan-300"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => simRef.current?.quitRun()}
                      className="rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-semibold text-rose-400 hover:border-rose-500/60"
                    >
                      End Run
                    </button>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                    <span><strong className="font-mono text-slate-200">A–Z</strong> fire</span>
                    <span><strong className="font-mono text-slate-200">Space</strong> Sync pulse</span>
                    <span><strong className="font-mono text-slate-200">Backspace</strong> drop lock</span>
                    <span><strong className="font-mono text-slate-200">Tab</strong> mute</span>
                    <span><strong className="font-mono text-slate-200">Esc</strong> end run</span>
                  </div>
                </div>
              </div>
            )}

            {/* Left sky monitor */}
            <section
              className={`relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border ${
                cfg.cb ? 'border-blue-500/50' : 'border-cyan-500/45'
              } bg-[#050811]`}
            >
              <span className="pointer-events-none absolute top-2.5 left-3.5 z-10 font-mono text-[11px] font-semibold tracking-widest text-slate-300/70">
                LEFT HAND
              </span>
              <canvas ref={canvasLeftRef} className="absolute inset-0 h-full w-full" />
            </section>

            {/* Right sky monitor */}
            <section
              className={`relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border ${
                cfg.cb ? 'border-amber-500/50' : 'border-rose-500/45'
              } bg-[#050811]`}
            >
              <span className="pointer-events-none absolute top-2.5 left-3.5 z-10 font-mono text-[11px] font-semibold tracking-widest text-slate-300/70">
                RIGHT HAND
              </span>
              <canvas ref={canvasRightRef} className="absolute inset-0 h-full w-full" />
            </section>
          </main>

          {Boolean(cfg.coach) && (
            <LiveCoachBar
              board={currentBoard}
              charBySlot={charBySlot}
              nextKeys={hud.nextKeys}
              unlockedKeys={hud.unlockedKeys}
              lastFlash={hud.lastFlash}
              colorBlind={Boolean(cfg.cb)}
            />
          )}
        </div>
      )}

      {hud.screen === 'REPORT' && report && (
        <ReportView
          report={report}
          cfg={cfg}
          board={currentBoard}
          onPlayAgain={() => startGame(false)}
          onOpenStats={() => setStatsOpen(true)}
          onBackToMenu={() => simRef.current?.returnToMenu()}
          onStartDrill={(targets) => startGame(false, targets)}
          onStartLesson={(lessonId) => startGame(false, undefined, lessonId)}
        />
      )}

      {statsOpen && (
        <StatsModal
          cfg={cfg}
          board={currentBoard}
          onClose={() => setStatsOpen(false)}
          onImport={(nextCfg) => {
            saveConfig(nextCfg);
            cfgRef.current = nextCfg;
            setCfg(nextCfg);
            simRef.current?.setConfig(nextCfg);
          }}
          onClearStats={() => {
            const fresh = resetAllStorage();
            // Keep board, layout, and user audio/motion preferences
            const kept: PersistedConfig = {
              ...fresh,
              board: cfgRef.current.board,
              boards: cfgRef.current.boards,
              lay: cfgRef.current.lay,
              custom: cfgRef.current.custom,
              ex: cfgRef.current.ex,
              sk: cfgRef.current.sk,
              fx: cfgRef.current.fx,
              music: cfgRef.current.music,
              pan: cfgRef.current.pan,
              vol: cfgRef.current.vol,
              rm: cfgRef.current.rm,
              cb: cfgRef.current.cb,
              coach: cfgRef.current.coach,
              tut: cfgRef.current.tut,
            };
            saveConfig(kept);
            cfgRef.current = kept;
            setCfg(kept);
            simRef.current?.setConfig(kept);
            notify('Cleared run history, leaderboard, and key stats.', 'ok');
          }}
          onStartDrill={(targets) => startGame(false, targets)}
          onNotify={notify}
        />
      )}

      {toast && (
        <div
          className={`toast-in fixed right-5 bottom-5 z-[60] rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-rose-500/60 bg-rose-950/95 text-rose-100'
              : 'border-cyan-500/50 bg-[#0b1220]/95 text-slate-100'
          }`}
          role="status"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
