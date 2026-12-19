import { useEffect, useState } from 'react';
import { BarChart3, Play, Star, Volume2 } from 'lucide-react';
import { DIFFICULTY_LABELS, filterLeaderboard, MODE_LABELS } from '../analytics/diagnostics';
import { getCharMapForBoard, getLayoutIssue, getLayoutRows, LAYOUT_LABELS } from '../data/layouts';
import { TRAINING_TRACKS, type LessonKeyScope } from '../data/lessons';
import type {
  CompiledBoard,
  DifficultyId,
  GameModeId,
  KeySoundPack,
  LayoutId,
  PersistedConfig,
  RawBoardDef,
} from '../types/cortex';
import { BoardPreviewCanvas } from './BoardPreviewCanvas';
import { KeyboardEditor } from './KeyboardEditor';
import { TitleBackdrop } from './TitleBackdrop';

type MenuTab = 'play' | 'lessons' | 'keyboard' | 'rules';

interface MenuScreenProps {
  cfg: PersistedConfig;
  board: CompiledBoard;
  allBoards: CompiledBoard[];
  onUpdateCfg: (patch: Partial<PersistedConfig>) => void;
  onCustomLayout: (rows: string[], ex: Record<number, string>) => void;
  onAddBoard: (raw: RawBoardDef) => void;
  onStart: (tutorial: boolean) => void;
  onStartLesson: (lessonId: string) => void;
  onOpenStats: () => void;
  onTestSound: () => void;
  onNotify: (msg: string, tone: 'ok' | 'error') => void;
}

export function MenuScreen({
  cfg,
  board,
  allBoards,
  onUpdateCfg,
  onCustomLayout,
  onAddBoard,
  onStart,
  onStartLesson,
  onOpenStats,
  onTestSound,
  onNotify,
}: MenuScreenProps) {
  const [tab, setTab] = useState<MenuTab>('play');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;
      const map: Record<string, MenuTab> = { '1': 'play', '2': 'lessons', '3': 'keyboard', '4': 'rules' };
      const next = map[e.key];
      if (next) setTab(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ex = cfg.lay === 'custom' && cfg.ex ? cfg.ex[board.id] || {} : {};
  const layoutIssue = getLayoutIssue(board, cfg.lay, cfg.custom, ex);
  const charBySlot = getCharMapForBoard(board, cfg.lay, cfg.custom, ex);
  const layoutRows = getLayoutRows(cfg.lay, cfg.custom);

  const recommendedLessonId =
    TRAINING_TRACKS.find((t) => (cfg.lp[t.id]?.stars || 0) < 3)?.id ?? null;

  const describeScopeKeys = (scope: LessonKeyScope): string => {
    if (scope === 'all') return 'All letters';
    const filterChars = (row: string, excludeInner: boolean) =>
      [...row]
        .filter((ch, c) => /[a-z]/.test(ch) && (!excludeInner || (c !== 4 && c !== 5)))
        .map((ch) => ch.toUpperCase());
    if (scope === 'home-core') {
      const l = filterChars(layoutRows[1].slice(0, 5), true).join('');
      const r = filterChars(layoutRows[1].slice(5), false).slice(1).join('');
      return `${l} · ${r}`;
    }
    if (scope === 'home-full') {
      const l = filterChars(layoutRows[1].slice(0, 5), false).join('');
      const r = filterChars(layoutRows[1].slice(5), false).join('');
      return `${l} · ${r}`;
    }
    return 'Home + Top rows';
  };

  const matchingTop = filterLeaderboard(cfg.sc, {
    boardId: board.id,
    mode: cfg.md === 4 ? 0 : cfg.md,
    difficulty: cfg.dif,
  }).slice(0, 5);

  const weakKeys = Object.keys(cfg.st)
    .filter((ch) => cfg.st[ch].h + cfg.st[ch].m >= 5)
    .sort((a, b) => {
      const sa = cfg.st[a];
      const sb = cfg.st[b];
      return (sb.m + 1) / (sb.h + sb.m + 2) - (sa.m + 1) / (sa.h + sa.m + 2);
    })
    .slice(0, 5)
    .map((ch) => {
      const s = cfg.st[ch];
      return `${ch.toUpperCase()} ${Math.round((100 * s.h) / (s.h + s.m))}%`;
    });

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070b14] text-slate-100">
      <TitleBackdrop reducedMotion={Boolean(cfg.rm)} colorBlind={Boolean(cfg.cb)} />
      {/* Measured scrim keeping form text sharp over the ambient sky animation */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-[#070b14]/65 via-[#070b14]/75 to-[#070b14]/92"
      />
      {/* Strict 3-zone top bar contract */}
      <header className="relative z-10 flex items-center justify-between gap-8 border-b border-slate-800/80 bg-[#050811]/90 px-6 py-4 backdrop-blur-sm">
        <span className="font-display text-2xl font-extrabold tracking-widest text-white whitespace-nowrap shrink-0">
          CORTEX
        </span>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {(
            [
              ['play', 'Play'],
              ['lessons', 'Lessons'],
              ['keyboard', 'Keyboard'],
              ['rules', 'Rules'],
            ] as Array<[MenuTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`whitespace-nowrap shrink-0 border-b-2 pb-0.5 transition-colors ${
                tab === id
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenStats}
            className="whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 text-slate-400 transition-colors hover:text-slate-200"
          >
            Stats
          </button>
        </nav>

        <button
          type="button"
          disabled={Boolean(layoutIssue)}
          onClick={() => onStart(!cfg.tut)}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-bold text-[#070b14] transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Start Game
        </button>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-8">
        {tab === 'play' && (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Primary hero + launch panel */}
            <div className="lg:col-span-7">
              <div className="mb-6">
                <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-white [text-wrap:balance] sm:text-6xl">
                  Last Light
                </h1>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-400">
                  Two hands. Two skies. Eight cities. A dual-screen typing defense game built for split and columnar keyboards—with live finger coaching and transition diagnostics.
                </p>
              </div>

              {/* Quick keyboard & layout pick BEFORE first launch so Colemak/Dvorak users are never ambushed */}
              <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-400" htmlFor="quick-board">
                      Keyboard Shape
                    </label>
                    <select
                      id="quick-board"
                      value={board.id}
                      onChange={(e) => onUpdateCfg({ board: e.target.value })}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                    >
                      {allBoards.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400" htmlFor="quick-layout">
                      Letter Layout
                    </label>
                    <select
                      id="quick-layout"
                      value={cfg.lay}
                      onChange={(e) => onUpdateCfg({ lay: e.target.value as LayoutId })}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="qwerty">QWERTY</option>
                      <option value="colemak">Colemak</option>
                      <option value="colemak_dh">Colemak-DH</option>
                      <option value="dvorak">Dvorak</option>
                      {cfg.custom && <option value="custom">Custom layout</option>}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400" htmlFor="quick-mode">
                      Mode
                    </label>
                    <select
                      id="quick-mode"
                      value={cfg.md === 4 ? 0 : cfg.md}
                      onChange={(e) => onUpdateCfg({ md: Number(e.target.value) as GameModeId })}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                    >
                      <option value={0}>Endless</option>
                      <option value={1}>Timed: 3 minutes</option>
                      <option value={2}>Daily challenge (UTC seed)</option>
                      <option value={3}>Seeded / challenge code</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400" htmlFor="quick-dif">
                      Difficulty
                    </label>
                    <select
                      id="quick-dif"
                      value={cfg.dif}
                      onChange={(e) => onUpdateCfg({ dif: Number(e.target.value) as DifficultyId })}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                    >
                      <option value={0}>Chill (Beginner)</option>
                      <option value={1}>Normal</option>
                      <option value={2}>Hard</option>
                      <option value={3}>Adaptive</option>
                    </select>
                  </div>
                </div>

                {cfg.md === 3 && (
                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-400" htmlFor="seed-input">
                      Seed or Challenge Code
                    </label>
                    <input
                      id="seed-input"
                      type="text"
                      value={cfg.sd}
                      onChange={(e) => onUpdateCfg({ sd: e.target.value })}
                      placeholder="Paste CX2-... code or custom seed"
                      spellCheck={false}
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                )}

                {cfg.dif === 0 && (
                  <p className="mt-3 text-xs leading-relaxed text-emerald-300/90">
                    Chill is built for beginners: much slower falling speed, single letters first, fewer warheads per sky, gentle 0.35s jams that keep your word progress, slower key unlocks, and a city rebuilt after every wave.
                  </p>
                )}

                {cfg.dif === 3 && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    Adaptive starts near Normal and re-tunes speed after each wave—accelerating on clean, early intercepts and easing off when you jam or lose a city.
                  </p>
                )}

                {layoutIssue && (
                  <p className="mt-3 text-xs font-semibold text-rose-400">{layoutIssue}</p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={Boolean(layoutIssue)}
                    onClick={() => onStart(!cfg.tut)}
                    className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-cyan-400 px-6 py-3 text-base font-extrabold text-[#070b14] transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {cfg.tut ? 'Start Run  [Enter]' : 'Start Tutorial  [Enter]'}
                  </button>

                  {cfg.tut ? (
                    <button
                      type="button"
                      disabled={Boolean(layoutIssue)}
                      onClick={() => onStart(true)}
                      className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
                    >
                      Replay Tutorial
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(layoutIssue)}
                      onClick={() => onStart(false)}
                      className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
                    >
                      Skip Tutorial
                    </button>
                  )}
                </div>

                <BoardPreviewCanvas
                  board={board}
                  charBySlot={charBySlot}
                  colorBlind={Boolean(cfg.cb)}
                  onClick={() => setTab('keyboard')}
                />
              </div>
            </div>

            {/* Right column: options, sound & scoped top 5 */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
                <h2 className="text-sm font-semibold text-slate-200">
                  Top 5 · {MODE_LABELS[cfg.md === 4 ? 0 : cfg.md]} · {DIFFICULTY_LABELS[cfg.dif]}
                </h2>
                <div className="mt-1 text-xs text-slate-400">{board.label}</div>

                {matchingTop.length > 0 ? (
                  <div className="mt-3 divide-y divide-slate-800/70 text-sm tabular-nums">
                    {matchingTop.map((s, i) => (
                      <div key={`${s.ts}-${i}`} className="flex items-center justify-between py-2">
                        <span className="text-slate-300">
                          {LAYOUT_LABELS[s.lay]} · Wave {s.w} · {s.wpm} WPM
                        </span>
                        <span className="font-mono font-bold text-yellow-300">{s.s.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">No runs recorded for this board and mode yet.</p>
                )}

                {weakKeys.length > 0 && (
                  <div className="mt-3 border-t border-slate-800/70 pt-3 text-xs text-slate-400">
                    Focus keys: <span className="font-mono text-amber-300">{weakKeys.join('  ')}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenStats}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#070b14] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Open Full Stats &amp; History
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
                <h2 className="text-sm font-semibold text-slate-200">Options &amp; Audio</h2>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1 text-slate-400">
                    <span>Key Unlocks</span>
                    <select
                      value={cfg.ak}
                      onChange={(e) => onUpdateCfg({ ak: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value={0}>Unlock by wave</option>
                      <option value={1}>All keys from wave 1</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-slate-400">
                    <span>Live Finger Coach</span>
                    <select
                      value={cfg.coach}
                      onChange={(e) => onUpdateCfg({ coach: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value={1}>Visible during play</option>
                      <option value={0}>Hidden</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-slate-400">
                    <span>Motion</span>
                    <select
                      value={cfg.rm}
                      onChange={(e) => onUpdateCfg({ rm: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value={0}>Full</option>
                      <option value={1}>Reduced</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-slate-400">
                    <span>Palette</span>
                    <select
                      value={cfg.cb}
                      onChange={(e) => onUpdateCfg({ cb: Number(e.target.value) })}
                      className="w-full rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value={0}>Default (Cyan / Rose)</option>
                      <option value={1}>Color-blind safe (Blue / Amber)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={cfg.sk}
                    onChange={(e) => {
                      onUpdateCfg({ sk: Number(e.target.value) as KeySoundPack });
                      setTimeout(onTestSound, 40);
                    }}
                    className="rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    aria-label="Keystroke sound"
                  >
                    <option value={0}>Keys: Off</option>
                    <option value={1}>Keys: Click</option>
                    <option value={2}>Keys: Beep</option>
                  </select>

                  <select
                    value={cfg.fx}
                    onChange={(e) => {
                      onUpdateCfg({ fx: Number(e.target.value) });
                      setTimeout(onTestSound, 40);
                    }}
                    className="rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    aria-label="Effects sound"
                  >
                    <option value={1}>FX: On</option>
                    <option value={0}>FX: Off</option>
                  </select>

                  <select
                    value={cfg.music}
                    onChange={(e) => onUpdateCfg({ music: Number(e.target.value) })}
                    className="rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    aria-label="Background music"
                  >
                    <option value={0}>Music: Off</option>
                    <option value={1}>Music: Calm pad</option>
                  </select>

                  <select
                    value={cfg.pan}
                    onChange={(e) => {
                      onUpdateCfg({ pan: Number(e.target.value) });
                      setTimeout(onTestSound, 40);
                    }}
                    className="rounded-md border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                    aria-label="Stereo hand panning"
                  >
                    <option value={1}>Stereo: On</option>
                    <option value={0}>Stereo: Off</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <Volume2 className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={cfg.vol}
                    onChange={(e) => onUpdateCfg({ vol: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer accent-cyan-400"
                    aria-label="Master volume"
                  />
                  <span className="w-9 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {Math.round(cfg.vol * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'lessons' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-4xl font-extrabold tracking-wide text-white">Training Tracks</h1>
                <p className="mt-1 text-sm text-slate-400">
                  Five focused drills tailored to <strong className="text-slate-200">{board.label}</strong> ({LAYOUT_LABELS[cfg.lay]}). Earn 3 stars by hitting accuracy and pace targets.
                </p>
              </div>
              <div className="font-mono text-xs text-amber-300 tabular-nums">
                {TRAINING_TRACKS.reduce((sum, t) => sum + (cfg.lp[t.id]?.stars || 0), 0)} / {TRAINING_TRACKS.length * 3} Stars
              </div>
            </div>

            {layoutIssue && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-300">
                {layoutIssue}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {TRAINING_TRACKS.map((track) => {
                const prog = cfg.lp[track.id];
                const stars = prog?.stars || 0;
                const isRecommended = recommendedLessonId === track.id;
                return (
                  <div
                    key={track.id}
                    className={`flex flex-col justify-between rounded-xl border bg-[#0b1220] p-5 transition-colors ${
                      isRecommended ? 'border-cyan-400/60' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-medium text-cyan-400">
                            0{track.order}. {track.focus}
                            {isRecommended && <span className="text-amber-300"> · Recommended</span>}
                          </div>
                          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wide text-white">
                            {track.title}
                          </h2>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`h-4 w-4 ${
                                n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{track.summary}</p>
                      <div className="mt-2.5 text-xs text-slate-400">
                        Keys: <span className="font-mono font-semibold text-slate-200">{describeScopeKeys(track.keyScope)}</span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                      <div className="text-xs text-slate-400 tabular-nums">
                        Goal: <strong className="font-mono text-slate-200">{track.targetAcc}% acc</strong> ·{' '}
                        <strong className="font-mono text-slate-200">{track.targetWpm} WPM</strong>
                        {track.targetAlt != null && (
                          <> · <strong className="font-mono text-purple-300">{track.targetAlt} alt</strong></>
                        )}
                        {track.targetCleanDrills != null && (
                          <> · <strong className="font-mono text-amber-300">{track.targetCleanDrills} clean</strong></>
                        )}
                        {prog && prog.attempts > 0 && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Best: {prog.bestAcc}% acc · {prog.bestWpm} WPM · {prog.attempts} run{prog.attempts === 1 ? '' : 's'}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(layoutIssue)}
                        onClick={() => onStartLesson(track.id)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-bold text-[#070b14] transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        {prog && prog.attempts > 0 ? 'Practice Again' : 'Start Lesson'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'keyboard' && (
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6">
            <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
              Keyboard Geometry &amp; Keymap Editor
            </h2>
            <p className="mt-1 mb-5 text-sm text-slate-400">
              Supports Go60, Glove80, Corne, Sweep/Ferris, Voyager, Orca Echo, ANSI 60%, or your own ZMK layer-0 JSON export.
            </p>
            <KeyboardEditor
              cfg={cfg}
              board={board}
              allBoards={allBoards}
              onBoardChange={(boardId) => onUpdateCfg({ board: boardId })}
              onLayoutChange={(lay) => onUpdateCfg({ lay })}
              onCustomChange={onCustomLayout}
              onAddBoard={onAddBoard}
              onNotify={onNotify}
            />
          </div>
        )}

        {tab === 'rules' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">Core Mechanics</h2>
              <p>
                <strong className="text-white">Two hands, two skies.</strong> Left-hand keys defend the left monitor, right-hand keys defend the right. Each hand locks its own warhead independently.
              </p>
              <p>
                <strong className="text-white">Chains &amp; clusters.</strong> Destroying a warhead creates a blast; any neighbor caught inside explodes too for escalating chain multipliers. Chains of 5+ fire a shockwave into the opposite sky.
              </p>
              <p>
                <strong className="text-white">Jams &amp; alternation.</strong> A wrong key jams that hand for 0.7s (0.35s on Chill, keeping your lock) and breaks your streak. Switching hands grows blast radius and charges the purple Sync bar.
              </p>
              <p>
                <strong className="text-white">Motherships.</strong> Every third wave, a carrier spans both monitors with a real word. Type it in order across both hands before it lands.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">Warhead Types &amp; Keys</h2>
              <div className="divide-y divide-slate-800/70 text-xs">
                <div className="flex justify-between py-2"><strong className="text-cyan-300">Capsule (Standard)</strong><span>Wave 1 · Real words &amp; n-grams</span></div>
                <div className="flex justify-between py-2"><strong className="text-yellow-300">Hex Beacon (LINK)</strong><span>Wave 1 · Pair within 2.6s for Resonance</span></div>
                <div className="flex justify-between py-2"><strong className="text-emerald-300">Emerald Orb (REPAIR)</strong><span>Bonus · Rebuilds a city or +20% Sync</span></div>
                <div className="flex justify-between py-2"><strong className="text-amber-300">Chevron Pod (DRILL)</strong><span>Wave 2 · Hard same-hand pairs</span></div>
                <div className="flex justify-between py-2"><strong className="text-purple-300">Octagon (MIRV)</strong><span>Wave 2 · Splits mid-fall</span></div>
                <div className="flex justify-between py-2"><strong className="text-rose-300">Diamond (DART)</strong><span>Wave 3 · High-speed single letter</span></div>
              </div>
              <p className="text-xs text-purple-300">
                <strong>Overdrive 2×:</strong> Hit 6 alternating keys or a 12 combo to ignite warp speed, aurora skies, cross-monitor plasma arcs, and double points.
              </p>
              <div className="pt-2 text-xs text-slate-400">
                Controls: <strong className="font-mono text-slate-200">A–Z</strong> fire ·{' '}
                <strong className="font-mono text-slate-200">Space</strong> Sync pulse ·{' '}
                <strong className="font-mono text-slate-200">Backspace / Esc</strong> drop locks ·{' '}
                <strong className="font-mono text-slate-200">Tab</strong> mute ·{' '}
                <strong className="font-mono text-slate-200">Enter ×2</strong> end run.
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
