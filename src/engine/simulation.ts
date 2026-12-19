import { CortexAudio } from '../audio/synth';
import { resolveBoard } from '../data/boards';
import {
  classifyBigram,
  getCharMapForBoard,
  getLayoutIssue,
  getLayoutRows,
} from '../data/layouts';
import {
  buildErgonomicDrillTargets,
  evaluateLessonStars,
  getLessonById,
  mergeLessonProgress,
  type TrainingTrack,
} from '../data/lessons';
import { COMMON_BIGRAMS, MOTHERSHIP_WORDS, WORDS_BY_LEN } from '../data/vocabulary';
import { buildChallengeCode, createSeededRng, getTodayUtcSeed, parseSeedInput } from './rng';
import type {
  ActiveKey,
  BannerMsg,
  BigramStats,
  Blast,
  BossState,
  CompiledBoard,
  CrossBeam,
  DifficultyId,
  DrillTarget,
  FloatingText,
  GameModeId,
  HandSide,
  HintMsg,
  HudSnapshot,
  KeyFlash,
  KeyStats,
  LaserShot,
  LayoutId,
  Particle,
  PersistedConfig,
  RunReport,
  RunSample,
  ScreenState,
  Warhead,
} from '../types/cortex';

export const PLAYFIELD_W = 600;
export const PLAYFIELD_H = 650;
export const FIXED_STEP = 1 / 120;
export const CITY_ANCHORS: readonly number[] = [0.14, 0.3, 0.7, 0.86];

export interface StartOptions {
  tutorial?: boolean;
  modeOverride?: GameModeId;
  drillTargets?: DrillTarget[];
  lessonId?: string;
}

export class CortexSimulation {
  // Publicly readable state for the renderer
  warheads: [Warhead[], Warhead[]] = [[], []];
  blasts: [Blast[], Blast[]] = [[], []];
  floats: [FloatingText[], FloatingText[]] = [[], []];
  particles: [Particle[], Particle[]] = [[], []];
  lasers: [LaserShot[], LaserShot[]] = [[], []];
  crossBeams: CrossBeam[] = [];
  private crossBeamSeq = 0;
  cities: [number[], number[]] = [
    [1, 1, 1, 1],
    [1, 1, 1, 1],
  ];
  locks: [Warhead | null, Warhead | null] = [null, null];
  jam: [number, number] = [0, 0];
  recoil: [number, number] = [0, 0];
  boss: BossState | null = null;
  time = 0;
  sync = 0;
  combo = 0;
  alt = 0;
  isTut = false;
  tutStepNum = 0;
  screen: ScreenState = 'MENU';
  shaking = false;
  shakeTimer = 0;
  overdrive = false;
  impactFlash: [number, number] = [0, 0];

  // Config & callbacks
  private cfg: PersistedConfig;
  private audio: CortexAudio;
  private onSave: (cfg: PersistedConfig) => void;
  private onHud: (snap: HudSnapshot) => void;
  private onReport: (report: RunReport) => void;

  // Keyboard & layout cache
  private board: CompiledBoard;
  private activeKeys: ActiveKey[] = [];
  private handByChar: Record<string, HandSide> = {};
  private slotByChar: Record<string, number> = {};
  private charBySlot: Record<number, string> = {};
  private pools: [string[], string[]] = [[], []];
  private drillTargets: DrillTarget[] = [];
  private drillLabel: string | null = null;
  private activeLesson: TrainingTrack | null = null;

  // Run state
  private rng: () => number = Math.random;
  private seed = '';
  private mode: GameModeId = 0;
  private timeLimit = 0;
  private wave = 1;
  private score = 0;
  private best = 0;
  private lastHand: HandSide | -1 = -1;
  private bestAlt = 0;
  private bestChain = 0;
  private hits = 0;
  private miss = 0;
  private handHits: [number, number] = [0, 0];
  private handMiss: [number, number] = [0, 0];
  private activeSec = 0;
  private sampleAccum = 0;
  private prevHitsForSample = 0;
  private lostCities = 0;
  private lostCityThisWave = false;
  private waveHitsStart = 0;
  private waveMissStart = 0;
  private killProgressSum = 0;
  private killProgressCount = 0;
  private speedMult = 1;
  private speedDelta = 0;
  private diffId: DifficultyId = 3;
  private pauseBetweenWaves = 0;
  private endDelay = 0;
  private tutDelay = 0.9;
  private spawnTimer: [number, number] = [0, 0];
  private waveRemaining = 0;
  private plannedSpawns: Array<{ at: number; h: HandSide; e: Warhead | null }> = [];
  private waveElapsed = 0;
  private bossWord: string | null = null;
  private freezeTimer = 0;
  private groupCounter = 0;
  private pairCounter = 0;
  private warheadSeq = 0;
  private groupKills: Record<number, number> = {};
  private groupClusterMult: Record<number, number> = {};
  private groupIsPulse: Record<number, boolean> = {};
  private drillsTotal = 0;
  private drillsClean = 0;
  private pulsesUsed = 0;
  private pauseCount = 0;
  private endedEarly = false;
  private timeUp = false;
  private quitArmed = false;
  private quitTimer = 0;
  private ghostKey = '';
  private ghostCurve: number[] = [];
  private globalAvgMs = 0;

  // Telemetry & educational analytics
  private samples: RunSample[] = [];
  private runKeyStats: Record<number, KeyStats> = {};
  private runBigrams: Record<string, BigramStats> = {};
  private runConfusion: Record<string, number> = {};
  private reactionSum = 0;
  private reactionCount = 0;
  private handReactionSum: [number, number] = [0, 0];
  private handReactionCount: [number, number] = [0, 0];
  private lastFlash: KeyFlash | null = null;

  // Messaging
  private banner: BannerMsg | null = null;
  private bannerSeq = 0;
  private hint: HintMsg | null = null;

  constructor(
    cfg: PersistedConfig,
    audio: CortexAudio,
    callbacks: {
      onSave: (cfg: PersistedConfig) => void;
      onHud: (snap: HudSnapshot) => void;
      onReport: (report: RunReport) => void;
    }
  ) {
    this.cfg = cfg;
    this.audio = audio;
    this.onSave = callbacks.onSave;
    this.onHud = callbacks.onHud;
    this.onReport = callbacks.onReport;
    this.board = resolveBoard(cfg.board, cfg.boards);
    this.rebuildKeyMap();
  }

  setConfig(cfg: PersistedConfig): void {
    this.cfg = cfg;
    this.board = resolveBoard(cfg.board, cfg.boards);
    this.rebuildKeyMap();
    this.audio.updateSettings({
      sk: cfg.sk,
      fx: cfg.fx,
      music: cfg.music,
      pan: cfg.pan,
      mute: cfg.mute,
      vol: cfg.vol,
    });
  }

  getPalette(): [string, string] {
    return this.cfg.cb ? ['#3fa9ff', '#ffb000'] : ['#22d3ee', '#fb7185'];
  }

  isChill(): boolean {
    return this.diffId === 0;
  }

  getJamDuration(): number {
    return this.isChill() ? 0.35 : 0.7;
  }

  getBlastRadius(): number {
    return 64 + Math.min(this.combo, 40) * 1.1 + Math.min(this.alt, 20) * 1.25;
  }

  getWarheadPos(e: Warhead): [number, number] {
    const x = (e.x0 + (e.tx - e.x0) * e.p) * PLAYFIELD_W;
    const baseY = e.y0 + (PLAYFIELD_H - 36 - e.y0) * e.p;
    return [x, baseY + (e.sepOffsetY || 0)];
  }

  getActiveKeys(): ActiveKey[] {
    return this.activeKeys;
  }

  getSlotByChar(): Record<string, number> {
    return this.slotByChar;
  }

  getHandByChar(): Record<string, HandSide> {
    return this.handByChar;
  }

  getBoard(): CompiledBoard {
    return this.board;
  }

  isRunning(): boolean {
    return this.screen === 'PLAYING' || this.screen === 'PAUSED';
  }

  getPulseState(): { active: boolean; ok: boolean; sync: number; boss: boolean; overdrive: boolean } {
    return {
      active: this.screen === 'PLAYING' && !this.isTut,
      ok: this.jam[0] <= 0 && this.jam[1] <= 0,
      sync: this.sync,
      boss: Boolean(this.boss),
      overdrive: this.overdrive,
    };
  }

  private getExtraMap(): Record<number, string> {
    if (this.cfg.lay !== 'custom') return {};
    return (this.cfg.ex && this.cfg.ex[this.board.id]) || {};
  }

  private rebuildKeyMap(): void {
    this.activeKeys = [];
    this.handByChar = {};
    this.slotByChar = {};
    const rows = getLayoutRows(this.cfg.lay, this.cfg.custom);
    const ex = this.getExtraMap();

    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (/[a-z]/.test(ch)) {
          const h: HandSide = c < 5 ? 0 : 1;
          const idx = this.board.slots[r]?.[c] ?? undefined;
          this.activeKeys.push({ ch, r, c, h, idx });
          this.handByChar[ch] = h;
          if (idx != null) this.slotByChar[ch] = idx;
        }
      }
    });

    for (const key in ex) {
      const idx = Number(key);
      const bk = this.board.g[idx];
      const ch = ex[idx];
      if (bk && ch && /[a-z]/.test(ch) && (bk.hd === 'L' || bk.hd === 'R') && this.handByChar[ch] === undefined) {
        const h: HandSide = bk.hd === 'L' ? 0 : 1;
        this.activeKeys.push({ ch, r: 3, c: 0, h, x: true, idx });
        this.handByChar[ch] = h;
        this.slotByChar[ch] = idx;
      }
    }

    this.charBySlot = getCharMapForBoard(this.board, this.cfg.lay, this.cfg.custom, ex);
    this.updatePools();
  }

  private isKeyUnlocked(k: ActiveKey): boolean {
    if (this.activeLesson) {
      const scope = this.activeLesson.keyScope;
      if (scope === 'all') return true;
      if (k.x) return false;
      if (scope === 'home-core') return k.r === 1 && k.c !== 4 && k.c !== 5;
      if (scope === 'home-full') return k.r === 1;
      if (scope === 'home-top') return k.r <= 1;
    }
    if (this.mode === 4) return true; // Drill mode unlocks keys needed for target pairs
    if (this.cfg.ak && !this.seed) return true;
    if (this.isChill()) {
      if (this.wave >= 6) return true;
      if (k.x) return false;
      if (this.wave >= 4) return k.r <= 1;
      if (this.wave === 3) return k.r === 1;
      return k.r === 1 && k.c !== 4 && k.c !== 5;
    }
    if (this.wave >= 4) return true;
    if (k.x) return false;
    if (this.wave === 3) return k.r <= 1;
    if (this.wave === 2) return k.r === 1;
    return k.r === 1 && k.c !== 4 && k.c !== 5;
  }

  private updatePools(): void {
    this.pools = [0, 1].map((h) => {
      let arr = this.activeKeys.filter((k) => k.h === h && this.isKeyUnlocked(k));
      if (arr.length < 3) arr = this.activeKeys.filter((k) => k.h === h);
      return arr.map((k) => k.ch);
    }) as [string[], string[]];
  }

  private keyWeakness(ch: string): number {
    if (this.seed) return 0.5;
    const s = this.cfg.st[ch];
    return s ? (s.m + 1) / (s.h + s.m + 2) : 0.5;
  }

  private calcGlobalAvgMs(): void {
    const tbl = this.cfg.bg[this.board.id] || {};
    let sum = 0;
    let count = 0;
    for (const k in tbl) {
      const q = tbl[k];
      if (q.n >= 3) {
        sum += q.ms / q.n;
        count++;
      }
    }
    this.globalAvgMs = count ? sum / count : 0;
  }

  private bigramWeight(a: string, b: string): number {
    const i = this.slotByChar[a];
    const j = this.slotByChar[b];
    if (i == null || j == null) return 1;
    let w = 1;
    const cls = classifyBigram(this.board, i, j);
    if (cls === 'SFB') w += 1.5;
    else if (cls === 'SCISSOR') w += 1.0;

    if (!this.seed) {
      const tbl = this.cfg.bg[this.board.id];
      const q = tbl && tbl[`${i}>${j}`];
      const n = q ? q.h + q.m : 0;
      if (n < 2) w += 0.5;
      else {
        w += (8 * q.m) / (n + 2);
        if (q.n >= 3 && this.globalAvgMs > 0) {
          w += Math.min(3, 2 * Math.max(0, q.ms / q.n / this.globalAvgMs - 1));
        }
      }
    }
    return w;
  }

  private pickChar(pool: string[]): string {
    let best = pool[Math.floor(this.rng() * pool.length)];
    if (this.rng() < 0.55) {
      for (let i = 0; i < 2; i++) {
        const cand = pool[Math.floor(this.rng() * pool.length)];
        if (this.keyWeakness(cand) > this.keyWeakness(best)) best = cand;
      }
    }
    return best;
  }

  private pickBigramChain(h: HandSide, len: number): string | null {
    const pool = this.pools[h];
    if (pool.length < 2) return null;
    const pairs: Array<[string, string, number]> = [];
    let totalW = 0;
    for (const a of pool) {
      for (const b of pool) {
        if (a !== b) {
          const w = this.bigramWeight(a, b);
          pairs.push([a, b, w]);
          totalW += w;
        }
      }
    }
    let r = this.rng() * totalW;
    let chosen = pairs[pairs.length - 1];
    for (const p of pairs) {
      r -= p[2];
      if (r <= 0) {
        chosen = p;
        break;
      }
    }
    let out = chosen[0] + chosen[1];
    while (out.length < len) {
      const last = out[out.length - 1];
      const cands = pool.filter((x) => x !== last);
      const ws = cands.map((x) => this.bigramWeight(last, x));
      const sumW = ws.reduce((acc, v) => acc + v, 0);
      let r2 = this.rng() * sumW;
      let idx = 0;
      for (; idx < cands.length - 1; idx++) {
        r2 -= ws[idx];
        if (r2 <= 0) break;
      }
      out += cands[idx];
    }
    return out;
  }

  private buildWordCode(h: HandSide, len: number): string {
    const pool = this.pools[h];
    // Prefer real English words from the expanded dictionary when possible
    if (len >= 2 && len <= 4) {
      const dict = WORDS_BY_LEN[len];
      if (dict && this.rng() < 0.65) {
        const matches = dict.filter((w) => [...w].every((ch) => pool.includes(ch)));
        if (matches.length) return matches[Math.floor(this.rng() * matches.length)];
      }
      if (len === 2 && this.rng() < 0.7) {
        const bgMatches = COMMON_BIGRAMS.filter((bg) => [...bg].every((ch) => pool.includes(ch)));
        if (bgMatches.length) return bgMatches[Math.floor(this.rng() * bgMatches.length)];
      }
    }
    const chained = this.pickBigramChain(h, len);
    if (chained) return chained;
    let s = '';
    for (let i = 0; i < len; i++) s += this.pickChar(pool);
    return s;
  }

  private paceFactor(): number {
    if (this.isChill()) {
      return Math.min(0.86, 0.62 + 0.04 * (this.wave - 1));
    }
    return Math.min(1.12, 0.74 + 0.068 * (this.wave - 1));
  }

  private updateOverdrive(): void {
    const active = this.alt >= 6 || this.combo >= 12;
    if (active && !this.overdrive) {
      this.overdrive = true;
      if (!this.isTut) {
        this.showBanner('OVERDRIVE 2×', '#c084fc', 1400);
        this.audio.overdriveIgnite();
        if (!this.seed && !this.cfg.rm) this.freezeTimer = Math.max(this.freezeTimer, 0.05);
        this.triggerShake();
      }
    } else if (!active && this.overdrive) {
      this.overdrive = false;
    }
  }

  private showBanner(text: string, color: string, durMs = 1550): void {
    this.banner = { text, color, id: ++this.bannerSeq, expiresAt: performance.now() + durMs };
  }

  private showHint(text: string, opts?: { sub?: string; highlightKey?: string; isTut?: boolean; ms?: number }): void {
    this.hint = {
      text,
      sub: opts?.sub,
      highlightKey: opts?.highlightKey,
      isTut: opts?.isTut,
      expiresAt: opts?.ms ? performance.now() + opts.ms : 0,
    };
  }

  private onceHint(key: string, text: string): void {
    if (this.isTut || this.cfg.seen[key]) return;
    this.cfg.seen[key] = 1;
    this.onSave(this.cfg);
    this.showHint(text, { ms: 4600 });
  }

  private triggerShake(): void {
    if (this.cfg.rm) return;
    this.shaking = true;
    this.shakeTimer = 0.24;
  }

  private emitParticles(h: HandSide, x: number, y: number, color: string, count: number): void {
    if (this.cfg.rm) return;
    for (let i = 0; i < count; i++) {
      this.particles[h].push({
        x,
        y,
        c: color,
        vx: (Math.random() - 0.5) * 320,
        vy: (Math.random() - 0.85) * 280,
        l: 0.45 + Math.random() * 0.55,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  }

  private addFloat(h: HandSide, x: number, y: number, s: string, c: string): void {
    this.floats[h].push({ x, y, s, c, l: 1 });
  }

  private addBlast(h: HandSide, x: number, y: number, max: number, g: number, bad: boolean, pu = false): void {
    this.blasts[h].push({ x, y, max, t: 0, g, bad, pu });
  }

  private addLaser(h: HandSide, x: number, y: number, c: string): void {
    this.lasers[h].push({ x1: PLAYFIELD_W / 2, y1: PLAYFIELD_H - 46, x2: x, y2: y, c, l: 0.14 });
    this.recoil[h] = 1;
  }

  private getHomeGoKey(h: HandSide): string {
    const avail = this.activeKeys.filter((k) => k.h === h).map((k) => k.ch);
    const ideal = getLayoutRows(this.cfg.lay, this.cfg.custom)[1][h ? 6 : 3];
    return avail.includes(ideal) ? ideal : avail[0];
  }

  private spawnOpeningCluster(h: HandSide): void {
    const go = this.getHomeGoKey(h);
    const rest = this.activeKeys.filter((k) => k.h === h && k.ch !== go).map((k) => k.ch);
    for (let i = 0; i < 9; i++) {
      const x = 0.5 + ((i % 3) - 1) * (62 / PLAYFIELD_W);
      const y = PLAYFIELD_H * 0.56 + (Math.floor(i / 3) - 1) * 58;
      this.warheads[h].push({
        id: ++this.warheadSeq,
        code: i === 4 ? go : rest[i % Math.max(1, rest.length)] || go,
        typed: 0,
        mist: 0,
        x0: x,
        tx: x,
        y0: y,
        ti: h ? 2 : 1,
        p: 0,
        v: 0.001,
        kind: '',
        go: i === 4,
        bornAt: performance.now(),
        sepOffsetY: 0,
      });
    }
  }

  start(opts: StartOptions = {}): string | null {
    const issue = getLayoutIssue(this.board, this.cfg.lay, this.cfg.custom, this.getExtraMap());
    if (issue) return issue;

    this.activeLesson = getLessonById(opts.lessonId);
    if (this.activeLesson) {
      if (this.activeLesson.emphasis === 'sfb') {
        this.drillTargets = buildErgonomicDrillTargets(this.board, this.charBySlot, 12);
      } else {
        this.drillTargets = opts.drillTargets || [];
      }
      this.drillLabel = this.activeLesson.title;
    } else {
      this.drillTargets = opts.drillTargets || [];
      this.drillLabel =
        this.drillTargets.length > 0
          ? this.drillTargets.slice(0, 3).map((d) => d.label).join(' · ')
          : null;
    }

    this.mode = opts.tutorial
      ? 0
      : this.activeLesson
        ? 4
        : opts.modeOverride ?? (this.drillTargets.length ? 4 : this.cfg.md);
    this.rng = Math.random;
    this.seed = '';
    this.timeLimit = this.mode === 1 || this.mode === 2 || this.mode === 3 ? 180 : 0;
    this.pauseCount = 0;
    this.endedEarly = false;
    this.timeUp = false;

    if (this.mode === 2) {
      this.seed = getTodayUtcSeed();
    } else if (this.mode === 3) {
      const parsed = parseSeedInput(this.cfg.sd);
      this.seed = parsed.seed;
      if (parsed.difficulty != null) {
        this.cfg.dif = parsed.difficulty;
        this.onSave(this.cfg);
      }
      if (!this.seed) this.timeLimit = 0;
    }

    if (this.seed) {
      this.rng = createSeededRng(`${this.seed}:${this.board.id}:${this.cfg.lay}`);
    }

    this.rebuildKeyMap();
    this.calcGlobalAvgMs();

    this.wave = 1;
    this.warheads = [[], []];
    this.blasts = [[], []];
    this.floats = [[], []];
    this.particles = [[], []];
    this.lasers = [[], []];
    this.crossBeams = [];
    this.cities = [
      [1, 1, 1, 1],
      [1, 1, 1, 1],
    ];
    this.locks = [null, null];
    this.jam = [0, 0];
    this.recoil = [0, 0];
    this.spawnTimer = [0, 0];
    this.groupKills = {};
    this.groupClusterMult = {};
    this.groupIsPulse = {};
    this.groupCounter = 0;
    this.pairCounter = 0;
    this.boss = null;
    this.bossWord = null;

    this.score = 0;
    this.combo = 0;
    this.alt = 0;
    this.lastHand = -1;
    this.bestAlt = 0;
    this.bestChain = 0;
    this.hits = 0;
    this.miss = 0;
    this.handHits = [0, 0];
    this.handMiss = [0, 0];
    this.activeSec = 0;
    this.sampleAccum = 0;
    this.prevHitsForSample = 0;
    this.lostCities = 0;
    this.endDelay = 0;
    this.sync = 0;
    this.pulsesUsed = 0;
    this.drillsTotal = 0;
    this.drillsClean = 0;
    this.freezeTimer = 0;
    this.time = 0;
    this.pauseBetweenWaves = 0;
    this.overdrive = false;
    this.impactFlash = [0, 0];

    this.samples = [];
    this.ghostCurve = [];
    this.runKeyStats = {};
    this.runBigrams = {};
    this.runConfusion = {};
    this.reactionSum = 0;
    this.reactionCount = 0;
    this.handReactionSum = [0, 0];
    this.handReactionCount = [0, 0];
    this.lastFlash = null;
    this.disarmQuit();

    this.diffId = this.cfg.dif;
    this.speedMult = this.activeLesson
      ? this.activeLesson.speedMult
      : this.diffId === 3
        ? Math.max(0.75, Math.min(1, 1 + ((this.seed ? 1 : this.cfg.ad || 1) - 1) * 0.5))
        : ([0.45, 1, 1.25][this.diffId] ?? 1);
    this.speedDelta = 0;

    const matchingBoard = this.cfg.sc.filter((s) => s.b === this.board.id && s.md === this.mode && s.d === this.diffId);
    this.best = matchingBoard.length ? Math.max(...matchingBoard.map((s) => s.s)) : 0;

    this.ghostKey =
      this.seed || this.timeLimit
        ? ['v3', this.seed || 'timed', this.diffId, this.board.id, this.cfg.lay].join('|')
        : '';

    this.screen = 'PLAYING';
    this.isTut = Boolean(opts.tutorial);
    this.tutStepNum = 0;
    this.tutDelay = 0.85;
    this.banner = null;
    this.hint = null;

    this.startWave();
    if (this.isTut) {
      this.waveRemaining = 0;
      this.banner = null;
      this.advanceTutorial();
    }

    this.pushHud();
    return null;
  }

  private advanceTutorial(): void {
    this.tutStepNum++;
    if (this.tutStepNum > 2) {
      this.finishTutorial();
      return;
    }
    if (this.tutStepNum === 1) {
      this.spawnOpeningCluster(0);
      this.spawnOpeningCluster(1);
      const l = this.getHomeGoKey(0).toUpperCase();
      const r = this.getHomeGoKey(1).toUpperCase();
      this.showHint(`Press ${l}, then ${r}`, {
        sub: 'Left hand defends the left sky. Right hand defends the right. One blast sets off the cluster.',
        isTut: true,
      });
    } else {
      [0, 1, 0, 1].forEach((h) => this.spawnWarhead(h as HandSide, { len: 1, v: 26 }));
      this.showHint('Now intercept them as they fall', {
        sub: `A wrong key jams that hand for ${this.getJamDuration()}s. Alternate hands to grow blasts and charge Sync.`,
        isTut: true,
      });
    }
  }

  finishTutorial(): void {
    this.cfg.tut = 1;
    this.onSave(this.cfg);
    this.start({ tutorial: false });
    this.showHint('You are ready. Defend all eight cities.', { ms: 2600 });
  }

  togglePause(): void {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      if (!this.isTut) this.pauseCount++;
      this.pushHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.pushHud();
    }
  }

  autoPauseOnBlur(): void {
    if (this.screen === 'PLAYING') {
      this.togglePause();
    }
  }

  armQuit(): void {
    this.quitArmed = true;
    this.showBanner('PRESS ENTER AGAIN TO END RUN', '#fb7185', 2400);
    window.clearTimeout(this.quitTimer);
    this.quitTimer = window.setTimeout(() => this.disarmQuit(), 2500);
    this.pushHud();
  }

  disarmQuit(): void {
    this.quitArmed = false;
    window.clearTimeout(this.quitTimer);
  }

  quitRun(): void {
    if (!this.isRunning()) return;
    this.disarmQuit();
    if (this.isTut) {
      this.screen = 'MENU';
      this.isTut = false;
      this.hint = null;
      this.pushHud();
      return;
    }
    this.endedEarly = true;
    this.finishRun();
  }

  returnToMenu(): void {
    this.disarmQuit();
    this.screen = 'MENU';
    this.isTut = false;
    this.hint = null;
    this.banner = null;
    this.pushHud();
  }

  private startWave(): void {
    this.lostCityThisWave = false;
    this.waveHitsStart = this.hits;
    this.waveMissStart = this.miss;
    this.killProgressSum = 0;
    this.killProgressCount = 0;
    this.updatePools();
    this.waveRemaining =
      this.mode === 4
        ? 10 + this.wave * 2
        : this.isChill()
          ? 4 + this.wave * 2
          : 5 + this.wave * 3;
    this.plannedSpawns = [];
    this.waveElapsed = 0;
    this.boss = null;
    this.bossWord = null;

    if (this.activeLesson) {
      if (this.activeLesson.emphasis === 'alternation' && this.wave === this.activeLesson.waves) {
        const all = MOTHERSHIP_WORDS.filter(
          (w) => [...w].every((c) => c in this.handByChar) && new Set([...w].map((c) => this.handByChar[c])).size === 2
        );
        const avail = this.pools[0].concat(this.pools[1]);
        const usable = all.filter((w) => [...w].every((c) => avail.includes(c)));
        const pool = usable.length ? usable : all;
        if (pool.length) this.bossWord = pool[Math.floor(this.rng() * pool.length)];
      }
    } else if (this.mode !== 4 && this.wave % 3 === 0) {
      const all = MOTHERSHIP_WORDS.filter(
        (w) => [...w].every((c) => c in this.handByChar) && new Set([...w].map((c) => this.handByChar[c])).size === 2
      );
      const avail = this.pools[0].concat(this.pools[1]);
      const usable = all.filter((w) => [...w].every((c) => avail.includes(c)));
      const pool = usable.length ? usable : all;
      if (pool.length) this.bossWord = pool[Math.floor(this.rng() * pool.length)];
    }

    if (this.seed) {
      this.preplanSeededWave();
    }

    const isNewKeysWave = this.isChill()
      ? this.wave === 3 || this.wave === 4 || this.wave === 6
      : this.wave === 2 || this.wave === 3 || this.wave === 4;
    const label = this.activeLesson
      ? `${this.activeLesson.title.toUpperCase()} · ${this.wave}/${this.activeLesson.waves}`
      : this.mode === 4
        ? `DRILL WAVE ${this.wave}`
        : `WAVE ${this.wave}` + (isNewKeysWave ? ' · NEW KEYS' : '');
    this.showBanner(label, this.mode === 4 ? '#f59e0b' : '#22d3ee');
    this.audio.beep(520, 0.28, 0.065, 'triangle');
  }

  private preplanSeededWave(): void {
    const iv = this.isChill()
      ? Math.min(3.4, Math.max(1.8, 3.2 - this.wave * 0.14))
      : Math.max(0.8, 2.6 - this.wave * 0.15) / this.speedMult / this.paceFactor();
    const minSpecialWave = this.isChill() ? 4 : 3;
    let i = 0;
    while (this.waveRemaining > 0) {
      const h = (i % 2) as HandSide;
      const at = (i * iv) / 2;
      const r = this.rng();
      if (this.wave >= minSpecialWave && r < 0.07 && this.waveRemaining > 3) {
        const pair = this.spawnLinkPair(true);
        pair.forEach((e, j) => this.plannedSpawns.push({ at, h: j as HandSide, e }));
      } else if (this.wave >= minSpecialWave && r < 0.13 && this.waveRemaining > 5) {
        const sq = this.spawnSquad(h, true);
        sq.forEach((e) => this.plannedSpawns.push({ at, h, e }));
      } else {
        const e = this.rollWarhead(h, true);
        this.waveRemaining--;
        this.plannedSpawns.push({ at, h, e });
      }
      i++;
    }
  }

  private spawnWarhead(
    h: HandSide,
    opts: { len?: number; bg?: boolean; x0?: number; y0?: number; v?: number; kind?: Warhead['kind']; code?: string; deferPush?: boolean } = {}
  ): Warhead | null {
    const usedFirst = this.warheads[h].map((e) => e.code[0]);
    let code = opts.code || '';
    if (!code) {
      let tries = 0;
      do {
        if (opts.bg) {
          code = this.pickBigramChain(h, opts.len || 2) || this.pickChar(this.pools[h]);
        } else if (opts.len === 1) {
          code = this.pickChar(this.pools[h]);
        } else {
          const targetLen = this.isChill()
            ? this.wave <= 2
              ? 1
              : 1 + (this.rng() < (this.wave <= 5 ? 0.35 : 0.5) ? 1 : 0) + (this.wave >= 6 && this.rng() < 0.12 ? 1 : 0)
            : 1 + (this.rng() < Math.min(0.6, this.wave * 0.08) ? 1 : 0) + (this.wave > 3 && this.rng() < 0.25 ? 1 : 0);
          code = this.buildWordCode(h, targetLen);
        }
        tries++;
      } while (!this.seed && !opts.deferPush && tries < 20 && usedFirst.includes(code[0]));
      if (!this.seed && !opts.deferPush && usedFirst.includes(code[0])) return null;
    }

    const alive = this.seed ? [] : [0, 1, 2, 3].filter((i) => this.cities[h][i]);
    const ti = alive.length ? alive[Math.floor(this.rng() * alive.length)] : Math.floor(this.rng() * 4);
    const e: Warhead = {
      id: ++this.warheadSeq,
      code,
      typed: 0,
      mist: 0,
      x0: opts.x0 ?? 0.09 + this.rng() * 0.82,
      y0: opts.y0 ?? -18,
      tx: CITY_ANCHORS[ti],
      ti,
      p: 0,
      v: opts.v || (58 + this.wave * 7) * this.speedMult * this.paceFactor() * (h ? 1.05 : 1) * (0.86 + this.rng() * 0.34),
      kind: opts.kind || '',
      bornAt: performance.now(),
      sepOffsetY: 0,
    };

    if (!opts.deferPush) {
      this.warheads[h].push(e);
    }
    return e;
  }

  private rollWarhead(h: HandSide, deferPush = false): Warhead | null {
    // Dedicated Targeted Drill Mode (supports 2-key bigram drills and 1-key confusion drills)
    if (this.mode === 4 && this.drillTargets.length > 0) {
      const candidates = this.drillTargets.filter((d) =>
        d.b
          ? this.handByChar[d.a] === h && this.handByChar[d.b] === h
          : this.handByChar[d.a] === h
      );
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(this.rng() * candidates.length)];
        const code = pick.b ? pick.a + pick.b : pick.a;
        const e = this.spawnWarhead(h, { code, kind: 'b', deferPush });
        if (e) {
          e.kind = 'b';
          e.cl = pick.b ? this.classifyCode(e.code) : 'FOCUS';
        }
        return e;
      }
      // Fall back to regular short drill using available hand keys
      const e = this.spawnWarhead(h, { len: 2, bg: true, kind: 'b', deferPush });
      if (e) e.cl = this.classifyCode(e.code);
      return e;
    }

    const r = this.rng();
    const hasMissingCity = this.cities[0].includes(0) || this.cities[1].includes(0);
    const chill = this.isChill();
    const isRepair =
      !this.seed &&
      this.mode !== 4 &&
      r < (hasMissingCity ? (chill ? 0.12 : 0.08) : 0.04) &&
      !this.warheads[0].some((w) => w.kind === 'r') &&
      !this.warheads[1].some((w) => w.kind === 'r');
    const isDart = !isRepair && this.wave >= (chill ? 5 : 3) && r < 0.17;
    const isMirv = !isRepair && !isDart && this.wave >= (chill ? 4 : 2) && r < 0.31;
    const isDrill =
      !isRepair &&
      !isDart &&
      !isMirv &&
      this.wave >= (chill ? 3 : 2) &&
      this.rng() < Math.min(0.28, 0.14 + this.wave * 0.015) &&
      !this.warheads[h].some((w) => w.kind === 'b');

    const e = this.spawnWarhead(
      h,
      isDart || isRepair
        ? { len: 1, deferPush }
        : isDrill
          ? { len: 2 + (!chill && this.wave > 3 && this.rng() < 0.3 ? 1 : 0), bg: true, deferPush }
          : { deferPush }
    );
    if (!e) return null;

    if (isRepair) {
      e.kind = 'r';
      e.v *= 1.15;
      this.onceHint('repair', 'Emerald REPAIR beacon: catch it to rebuild a city or boost Sync +20%.');
    } else if (isDart) {
      e.kind = 'd';
      e.v *= chill ? 1.4 : 2.05;
      this.onceHint('dart', 'DART: Fast single letter. Intercept it first.');
    } else if (isMirv) {
      e.kind = 'm';
      if (deferPush) {
        e.kids = [
          this.spawnWarhead(h, { len: 1, deferPush: true }),
          this.spawnWarhead(h, { len: 1, deferPush: true }),
        ];
      }
      this.onceHint('mirv', 'MIRV: Splits into smaller warheads mid-fall. Blast it early.');
    } else if (isDrill) {
      e.kind = 'b';
      e.cl = this.classifyCode(e.code);
      this.onceHint('drill', 'Amber DRILL pods target your hardest transitions. Finish cleanly for a bonus.');
    }
    return e;
  }

  private spawnLinkPair(deferPush = false): Warhead[] {
    const a = this.spawnWarhead(0, { len: 1, deferPush });
    const b = this.spawnWarhead(1, { len: 1, deferPush });
    if (a && b) {
      a.pair = b.pair = ++this.pairCounter;
      this.waveRemaining -= 2;
      this.onceHint('twin', 'Gold LINK pair: destroy one, then its twin within 2.6s for RESONANCE.');
      return [a, b];
    }
    return [];
  }

  private spawnSquad(h: HandSide, deferPush = false): Warhead[] {
    const center = 0.28 + this.rng() * 0.44;
    const spawned = [-0.09, 0, 0.09]
      .map((d) =>
        this.spawnWarhead(h, {
          len: 1,
          x0: center + d,
          v: (48 + this.wave * 6) * this.speedMult * this.paceFactor() * 0.8,
          deferPush,
        })
      )
      .filter((x): x is Warhead => Boolean(x));
    spawned.forEach((e) => {
      e.tx = center;
    });
    this.waveRemaining -= spawned.length;
    if (spawned.length > 1) {
      this.onceHint('squad', 'A squad is converging. Let them bunch up, then blast the middle for a cluster bonus.');
    }
    return spawned;
  }

  private classifyCode(code: string): string {
    let out = '';
    for (let i = 1; i < code.length; i++) {
      const cls = classifyBigram(this.board, this.slotByChar[code[i - 1]], this.slotByChar[code[i]]);
      if (cls === 'SFB') return 'SAME FINGER';
      if (cls === 'SCISSOR') out = 'SCISSOR';
    }
    return out || 'DRILL';
  }

  private recordKeyStat(ch: string, ok: boolean): void {
    const s = this.cfg.st[ch] || (this.cfg.st[ch] = { h: 0, m: 0 });
    if (ok) s.h++;
    else s.m++;

    const h = this.handByChar[ch];
    if (h !== undefined) {
      if (ok) this.handHits[h]++;
      else this.handMiss[h]++;
    }
    if (ok) this.hits++;
    else this.miss++;

    const slot = this.slotByChar[ch];
    if (slot != null) {
      const boardStats = this.cfg.ps[this.board.id] || (this.cfg.ps[this.board.id] = {});
      const allRec = boardStats[slot] || (boardStats[slot] = { h: 0, m: 0 });
      const runRec = this.runKeyStats[slot] || (this.runKeyStats[slot] = { h: 0, m: 0 });
      if (ok) {
        allRec.h++;
        runRec.h++;
      } else {
        allRec.m++;
        runRec.m++;
      }
    }
  }

  private recordBigram(a: string, b: string, ok: boolean, ms?: number): void {
    const i = this.slotByChar[a];
    const j = this.slotByChar[b];
    if (i == null || j == null) return;
    const key = `${i}>${j}`;
    const allTbl = this.cfg.bg[this.board.id] || (this.cfg.bg[this.board.id] = {});
    for (const tbl of [allTbl, this.runBigrams]) {
      const q = tbl[key] || (tbl[key] = { h: 0, m: 0, ms: 0, n: 0 });
      if (ok) {
        q.h++;
        if (ms != null) {
          q.ms += Math.min(1500, ms);
          q.n++;
        }
      } else {
        q.m++;
      }
    }
  }

  private recordMistake(h: HandSide, typedCh: string, expectedCh: string): void {
    if (this.isTut && this.tutStepNum === 1) {
      this.audio.beep(125, 0.08, 0.05, 'square');
      this.lastFlash = { ch: typedCh, expected: expectedCh, ok: false, ts: performance.now() };
      return;
    }

    // FIX: Always attribute misses consistently to the expected key,
    // AND record (typed -> expected) in the confusion matrix!
    this.recordKeyStat(expectedCh, false);
    if (typedCh && expectedCh && typedCh !== expectedCh) {
      const ck = `${typedCh}>${expectedCh}`;
      this.runConfusion[ck] = (this.runConfusion[ck] || 0) + 1;
      this.cfg.cm[ck] = (this.cfg.cm[ck] || 0) + 1;
    }

    const jamDur = this.getJamDuration();
    this.lastFlash = { ch: typedCh, expected: expectedCh, ok: false, ts: performance.now() };
    this.jam[h] = jamDur;
    this.combo = 0;
    this.alt = 0;
    this.overdrive = false;
    this.sync = Math.max(0, this.sync - (this.isChill() ? 10 : 30));

    const locked = this.locks[h];
    if (locked) {
      locked.mist = (locked.mist || 0) + 1;
      if (!this.isChill()) {
        locked.typed = 0;
        this.locks[h] = null;
      }
    }

    this.onceHint('jam', `Wrong key: that hand jams for ${jamDur}s and breaks your streak.`);
    this.audio.keyStroke(h, false, 0);
    this.audio.beep(115, 0.14, 0.08, 'square', h ? 0.5 : -0.5);
  }

  private killWarhead(h: HandSide, e: Warhead, fromPulse = false): void {
    const [dx, dy] = this.getWarheadPos(e);
    this.emitParticles(h, dx, dy, this.getPalette()[h], 14);
    if (!fromPulse) {
      this.killProgressSum += e.p;
      this.killProgressCount++;
    }
    this.warheads[h] = this.warheads[h].filter((q) => q !== e);
    if (this.locks[h] === e) this.locks[h] = null;
  }

  private triggerShockwave(h: HandSide): void {
    if (this.isTut) {
      this.triggerShake();
      return;
    }
    const other = (1 - h) as HandSide;
    const target = this.warheads[other].slice().sort((a, b) => b.p - a.p)[0];
    if (!target) return;
    const [x, y] = this.getWarheadPos(target);
    this.addBlast(other, x, y, 74, ++this.groupCounter, false);
    this.addFloat(other, x, y - 28, 'SHOCKWAVE', '#facc15');
    this.crossBeams.push({
      id: ++this.crossBeamSeq,
      fromHand: h,
      fromX: 0.5,
      fromY: 0.45,
      toX: x / PLAYFIELD_W,
      toY: y / PLAYFIELD_H,
      color: '#facc15',
      label: 'SHOCKWAVE',
      l: 0.58,
      maxL: 0.58,
    });
    this.onceHint('shock', 'A chain of 5 or more sends a shockwave across to the other sky.');
  }

  private detonateWarhead(h: HandSide, e: Warhead): void {
    const [x, y] = this.getWarheadPos(e);
    this.killWarhead(h, e);
    let rad = this.getBlastRadius();

    if (e.pair) {
      if (e.fuse != null) {
        rad *= 1.7;
        this.score += 400;
        this.addFloat(h, x, y - 34, 'RESONANCE +400', '#facc15');
        this.showBanner('RESONANCE', '#facc15');
        if (!this.seed && !this.cfg.rm) this.freezeTimer = Math.max(this.freezeTimer, 0.055);
        this.audio.beep(880, 0.24, 0.08, 'triangle');
        this.crossBeams.push({
          id: ++this.crossBeamSeq,
          fromHand: (1 - h) as HandSide,
          fromX: 0.5,
          fromY: 0.5,
          toX: x / PLAYFIELD_W,
          toY: y / PLAYFIELD_H,
          color: '#facc15',
          label: 'RESONANCE',
          l: 0.65,
          maxL: 0.65,
        });
      } else {
        const twin = this.warheads[1 - h].find((q) => q.pair === e.pair);
        if (twin) {
          twin.fuse = 2.6;
          const [tx, ty] = this.getWarheadPos(twin);
          this.crossBeams.push({
            id: ++this.crossBeamSeq,
            fromHand: h,
            fromX: x / PLAYFIELD_W,
            fromY: y / PLAYFIELD_H,
            toX: tx / PLAYFIELD_W,
            toY: ty / PLAYFIELD_H,
            color: '#facc15',
            label: 'LINK',
            l: 0.6,
            maxL: 0.6,
          });
        }
      }
    }

    const odMult = this.overdrive ? 2 : 1;
    const basePts = Math.floor((10 + e.code.length * 10) * (1 + this.combo * 0.03) * odMult);
    this.score += basePts;
    if (e.kind !== 'r' && e.p < 0.3 && !this.isTut) {
      const earlyBonus = Math.max(15, Math.round(basePts * 0.5));
      this.score += earlyBonus;
      this.addFloat(h, x, y - 22, `EARLY +${earlyBonus}`, '#38bdf8');
    }
    this.impactFlash[h] = Math.min(1, this.impactFlash[h] + (this.overdrive ? 0.48 : 0.28));

    if (e.kind === 'r') {
      const deadLeft = [0, 1, 2, 3].filter((i) => !this.cities[0][i]);
      const deadRight = [0, 1, 2, 3].filter((i) => !this.cities[1][i]);
      if (deadLeft.length || deadRight.length) {
        const targetSide: HandSide = deadLeft.length >= deadRight.length ? 0 : 1;
        const idx = (targetSide === 0 ? deadLeft : deadRight)[0];
        this.cities[targetSide][idx] = 1;
        this.addFloat(h, x, y - 36, 'CITY REBUILT!', '#34d399');
        this.showBanner('CITY REBUILT', '#34d399', 1400);
        if (!this.seed && !this.cfg.rm) this.freezeTimer = Math.max(this.freezeTimer, 0.06);
      } else {
        this.sync = Math.min(100, this.sync + 20);
        this.score += 300 * odMult;
        this.addFloat(h, x, y - 36, `SYNC +20% · +${300 * odMult}`, '#34d399');
      }
      this.audio.repairChime();
    }

    if (e.kind === 'b') {
      this.drillsTotal++;
      if (!e.mist) {
        this.drillsClean++;
        const bonus = 100 * Math.max(1, e.code.length - 1) * odMult;
        this.score += bonus;
        this.addFloat(h, x, y - 58, `CLEAN +${bonus}`, '#fb923c');
      }
    }

    const caught = this.warheads[h].filter((q) => {
      const [qx, qy] = this.getWarheadPos(q);
      return Math.hypot(qx - x, qy - y) < rad + 12;
    }).length;
    const gid = ++this.groupCounter;
    if (caught >= 2) {
      this.groupClusterMult[gid] = caught;
      this.addFloat(h, x, y - 42, `CLUSTER ×${caught}`, '#facc15');
    }

    this.addBlast(h, x, y, rad, gid, false);
    this.audio.blastSound(h, x / PLAYFIELD_W, 0);
  }

  private chargeSync(): void {
    const prev = this.sync;
    this.sync = Math.min(100, this.sync + 4 + Math.min(this.alt, 10) * 0.4);
    if (this.alt === 8) {
      this.onceHint('sync', 'Alternating hands charges Sync. When full, press Space to clear both skies.');
    }
    if (prev < 100 && this.sync >= 100) {
      this.showBanner('SYNC READY · SPACE', '#c084fc', 1900);
      this.audio.beep(880, 0.16, 0.065, 'triangle');
    }
  }

  fireSyncPulse(): void {
    if (this.screen !== 'PLAYING' || this.isTut) return;
    if (this.sync < 100 || (!this.warheads[0].length && !this.warheads[1].length)) {
      this.audio.beep(110, 0.05, 0.03, 'square');
      return;
    }
    this.sync = 0;
    this.pulsesUsed++;
    const gid = ++this.groupCounter;
    this.groupIsPulse[gid] = true;
    for (let h = 0; h < 2; h++) {
      this.addBlast(h as HandSide, PLAYFIELD_W / 2, PLAYFIELD_H * 0.52, Math.hypot(PLAYFIELD_W, PLAYFIELD_H), gid, false, true);
    }
    this.showBanner('SYNC PULSE', '#c084fc');
    this.audio.beep(150, 0.45, 0.11, 'sawtooth');
    this.audio.beep(78, 0.55, 0.09, 'triangle');
    this.triggerShake();
  }

  clearLocks(): void {
    this.locks.forEach((e) => {
      if (e) e.typed = 0;
    });
    this.locks = [null, null];
  }

  handleKeyPress(ch: string): void {
    if (this.screen !== 'PLAYING') return;
    const h = this.handByChar[ch];
    if (h === undefined) return;

    if (this.jam[h] > 0) {
      this.audio.beep(90, 0.05, 0.045, 'square', h ? 0.5 : -0.5);
      return;
    }

    const now = performance.now();

    // Mothership active
    if (this.boss) {
      const expected = this.boss.w[this.boss.i];
      if (ch !== expected) {
        this.recordMistake(h, ch, expected);
        return;
      }
      this.boss.i++;
      this.recordKeyStat(expected, true);
      this.lastFlash = { ch, ok: true, ts: now };
      this.combo++;
      const sw = this.lastHand >= 0 && this.lastHand !== h;
      this.alt = sw ? this.alt + 1 : 0;
      this.lastHand = h;
      if (sw) this.chargeSync();
      this.bestAlt = Math.max(this.bestAlt, this.alt);
      this.score += 30 + this.alt;
      this.audio.keyStroke(h, true, this.combo);
      const bossY = 76 + this.boss.p * (PLAYFIELD_H - 220);
      this.addLaser(h, PLAYFIELD_W / 2, bossY, '#facc15');
      this.emitParticles(h, PLAYFIELD_W / 2, bossY, '#facc15', 14);

      if (this.boss.i === this.boss.w.length) {
        this.score += 200 * this.boss.w.length;
        this.showBanner('MOTHERSHIP DOWN', '#facc15');
        for (let side = 0; side < 2; side++) {
          this.addBlast(side as HandSide, PLAYFIELD_W / 2, bossY, 260, ++this.groupCounter, false);
          this.emitParticles(side as HandSide, PLAYFIELD_W / 2, bossY, this.getPalette()[side], 64);
        }
        if (!this.seed && !this.cfg.rm) this.freezeTimer = 0.22;
        this.triggerShake();
        this.audio.bossDownFanfare();
        this.boss = null;
      }
      return;
    }

    // Standard warhead lock & typing
    let target = this.locks[h];
    if (target) {
      const expected = target.code[target.typed];
      if (ch !== expected) {
        if (target.typed > 0) {
          this.recordBigram(target.code[target.typed - 1], expected, false);
        }
        this.recordMistake(h, ch, expected);
        return;
      }
      if (target.typed > 0 && target.lt) {
        this.recordBigram(target.code[target.typed - 1], ch, true, now - target.lt);
      }
      target.lt = now;
    } else {
      target = this.warheads[h]
        .filter((q) => q.code[0] === ch)
        .sort((a, b) => b.p - a.p)[0] || null;
      if (!target) {
        // Pick the closest active warhead's expected char for confusion tracking if available
        const fallbackExpected = this.warheads[h].slice().sort((a, b) => b.p - a.p)[0]?.code[0] || ch;
        this.recordMistake(h, ch, fallbackExpected);
        return;
      }
      this.locks[h] = target;
      if (target.bornAt) {
        const react = now - target.bornAt;
        if (react > 0 && react < 4000) {
          this.reactionSum += react;
          this.reactionCount++;
          this.handReactionSum[h] += react;
          this.handReactionCount[h]++;
        }
      }
      target.lt = now;
    }

    target.typed++;
    const [tx, ty] = this.getWarheadPos(target);
    this.addLaser(h, tx, ty, this.getPalette()[h]);
    this.recordKeyStat(ch, true);
    this.lastFlash = { ch, ok: true, ts: now };
    this.combo++;
    const switched = this.lastHand >= 0 && this.lastHand !== h;
    this.alt = switched ? this.alt + 1 : 0;
    this.lastHand = h;
    if (switched && !this.isTut) this.chargeSync();
    this.bestAlt = Math.max(this.bestAlt, this.alt);
    this.updateOverdrive();
    if (this.alt >= 3) {
      this.score += this.alt * (this.overdrive ? 2 : 1);
      // Fire a sleek plasma energy arc across the dual-monitor seam on strong hand switches
      if (switched && !this.cfg.rm) {
        this.crossBeams.push({
          id: ++this.crossBeamSeq,
          fromHand: (1 - h) as HandSide,
          fromX: 0.5,
          fromY: 0.88,
          toX: tx / PLAYFIELD_W,
          toY: ty / PLAYFIELD_H,
          color: this.overdrive ? '#c084fc' : this.getPalette()[h],
          l: 0.24,
          maxL: 0.24,
        });
      }
    }

    if (this.alt === 10) this.showBanner('AMBIDEXTROUS', '#c084fc');
    else if (this.combo === 25) this.showBanner('UNSTOPPABLE', '#facc15');
    else if (this.combo === 50) this.showBanner('LOCKED IN', '#facc15');

    this.audio.keyStroke(h, true, this.combo);

    if (target.typed >= target.code.length) {
      this.detonateWarhead(h, target);
    }
  }

  private adaptSpeed(): void {
    if (this.diffId !== 3 || this.seed || this.mode === 4) return;
    const waveHits = this.hits - this.waveHitsStart;
    const waveMiss = this.miss - this.waveMissStart;
    const acc = waveHits + waveMiss ? waveHits / (waveHits + waveMiss) : 1;
    const avgProg = this.killProgressCount ? this.killProgressSum / this.killProgressCount : 0.5;
    const accAdj = waveMiss === 0 ? 0.03 : acc < 0.85 ? -0.06 : acc < 0.93 ? -0.03 : 0;
    let progAdj = avgProg < 0.4 ? 0.05 : avgProg < 0.55 ? 0.025 : avgProg > 0.75 ? -0.05 : avgProg > 0.65 ? -0.025 : 0;
    if (accAdj < 0 && progAdj > 0) progAdj = 0;
    let delta = accAdj + progAdj;
    if (this.lostCityThisWave || this.wave < 4) delta = Math.min(delta, 0);
    const prev = this.speedMult;
    this.speedMult = Math.max(0.6, Math.min(1.5, this.speedMult + delta));
    this.speedDelta = this.speedMult - prev;
  }

  private recordSample(): void {
    this.ghostCurve.push(this.score);
    const a = Math.max(1, this.activeSec);
    this.samples.push({
      t: this.activeSec,
      w: this.wave,
      i: (this.hits - this.prevHitsForSample) * 12,
      cw: (this.hits * 12) / a,
      e: this.miss,
      c: this.lostCities,
      m: this.speedMult,
    });
    this.prevHitsForSample = this.hits;
  }

  /**
   * Computes smooth vertical separation offsets directly inside simulation coordinates
   * so visual rendering and blast hitboxes stay 100% unified!
   */
  private resolveVisualSeparation(): void {
    for (let h = 0; h < 2; h++) {
      const list = this.warheads[h];
      const placed: Array<[number, number]> = [];
      for (const e of list) {
        const x = (e.x0 + (e.tx - e.x0) * e.p) * PLAYFIELD_W;
        let baseY = e.y0 + (PLAYFIELD_H - 36 - e.y0) * e.p;
        let shift = 0;
        if (e.go) {
          e.sepOffsetY = 0;
          placed.push([x, baseY]);
          continue;
        }
        while (placed.some(([px, py]) => Math.abs(px - x) < 78 && Math.abs(py - (baseY + shift)) < 46)) {
          shift -= 46;
        }
        e.sepOffsetY = shift;
        placed.push([x, baseY + shift]);
      }
    }
  }

  step(dt: number): void {
    if (this.screen !== 'PLAYING') return;
    this.time += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shaking = false;
    }

    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      return;
    }

    if (!this.isTut && this.pauseBetweenWaves <= 0 && !this.endDelay) {
      this.activeSec += dt;
      this.sampleAccum += dt;
      if (this.sampleAccum >= 1) {
        this.sampleAccum -= 1;
        this.recordSample();
      }
    }

    // Time-limit check for Timed / Daily / Seeded
    if (this.timeLimit > 0 && !this.isTut && this.activeSec >= this.timeLimit) {
      this.timeUp = true;
      this.finishRun();
      return;
    }

    if (this.isTut) {
      if (!this.warheads[0].length && !this.warheads[1].length) {
        this.tutDelay -= dt;
        if (this.tutDelay <= 0) {
          this.tutDelay = 0.85;
          this.advanceTutorial();
        }
      }
    } else if (this.pauseBetweenWaves > 0) {
      this.pauseBetweenWaves -= dt;
      if (this.pauseBetweenWaves <= 0) this.startWave();
    } else {
      const chill = this.isChill();
      const maxOn = chill ? Math.min(3, 1 + Math.floor(this.wave / 3)) : Math.min(5, 2 + Math.floor(this.wave / 2));
      const iv = chill
        ? Math.min(3.4, Math.max(1.8, 3.2 - this.wave * 0.14))
        : Math.max(0.62, 1.95 - this.wave * 0.14) / this.speedMult / this.paceFactor();

      if (this.seed) {
        this.waveElapsed += dt;
        while (this.plannedSpawns.length && this.plannedSpawns[0].at <= this.waveElapsed) {
          const item = this.plannedSpawns.shift()!;
          if (item.e) this.warheads[item.h].push(item.e);
        }
      } else {
        for (let h = 0; h < 2; h++) {
          this.spawnTimer[h] += dt;
          if (this.waveRemaining > 0 && this.warheads[h].length < maxOn && (this.spawnTimer[h] > iv || !this.warheads[h].length)) {
            this.spawnTimer[h] = 0;
            if (this.rollWarhead(h as HandSide)) this.waveRemaining--;
          }
        }
        if (
          (this.activeLesson?.emphasis === 'alternation' || this.mode !== 4) &&
          (!chill || this.wave >= 2) &&
          this.waveRemaining > 3 &&
          !this.warheads[0].some((e) => e.pair) &&
          this.rng() < dt * (this.activeLesson?.emphasis === 'alternation' ? 0.48 : 0.16)
        ) {
          this.spawnLinkPair();
        }
        if (this.mode !== 4 && this.wave >= (chill ? 4 : 2) && this.waveRemaining > 5 && this.rng() < dt * 0.11) {
          const sh = Math.floor(this.rng() * 2) as HandSide;
          if (this.warheads[sh].length <= 1) this.spawnSquad(sh);
        }
      }

      const idle = this.waveRemaining <= 0 && !this.plannedSpawns.length && !this.warheads[0].length && !this.warheads[1].length;
      if (idle && this.bossWord) {
        this.boss = { w: this.bossWord, i: 0, p: 0 };
        this.bossWord = null;
        this.locks = [null, null];
        this.showBanner('MOTHERSHIP', '#facc15');
        this.showHint('Type the word across both hands, in order.', { ms: 3200 });
      }
      if (this.boss) {
        const bossDur = chill ? 16 + 2.6 * this.boss.w.length : 10 + 1.5 * this.boss.w.length;
        this.boss.p += dt / bossDur;
        if (this.boss.p >= 1) {
          this.boss = null;
          if (chill) {
            const leftAlive = this.cities[0].filter(Boolean).length;
            const rightAlive = this.cities[1].filter(Boolean).length;
            const side: HandSide = leftAlive >= rightAlive ? 0 : 1;
            const idx = this.cities[side].indexOf(1);
            if (idx >= 0) {
              this.cities[side][idx] = 0;
              this.lostCities++;
              this.lostCityThisWave = true;
            }
          } else {
            for (let h = 0; h < 2; h++) {
              const idx = this.cities[h].indexOf(1);
              if (idx >= 0) {
                this.cities[h][idx] = 0;
                this.lostCities++;
                this.lostCityThisWave = true;
              }
            }
          }
          this.combo = 0;
          this.alt = 0;
          this.triggerShake();
          this.audio.beep(82, 0.55, 0.13, 'sawtooth');
        }
      }
      if (idle && !this.boss && !this.bossWord) {
        const alive = this.cities[0].concat(this.cities[1]).filter(Boolean).length;
        const flawless = this.lostCityThisWave ? 0 : 500;
        const bonus = this.wave * 100 * alive + flawless;
        this.score += bonus;
        this.showBanner(`WAVE CLEARED +${bonus}${flawless ? ' · FLAWLESS' : ''}`, '#34d399');
        this.audio.waveClearFanfare(flawless > 0);
        if (chill || this.wave % 2 === 0) {
          const side: HandSide = this.cities[0].filter(Boolean).length <= this.cities[1].filter(Boolean).length ? 0 : 1;
          const dead = [0, 1, 2, 3].filter((i) => !this.cities[side][i]);
          if (dead.length) {
            this.cities[side][dead[0]] = 1;
            window.setTimeout(() => {
              if (this.screen === 'PLAYING') this.showBanner('CITY REBUILT', '#34d399', 1400);
            }, 1350);
          }
        }
        if (this.activeLesson && this.wave >= this.activeLesson.waves) {
          this.showBanner('LESSON COMPLETE', '#34d399', 1500);
          this.finishRun();
          return;
        }
        this.adaptSpeed();
        this.wave++;
        this.pauseBetweenWaves = 2.6;
        this.locks = [null, null];
      }
    }

    // Update entities per sky
    for (let h = 0; h < 2; h++) {
      const side = h as HandSide;
      this.jam[side] = Math.max(0, this.jam[side] - dt);
      this.recoil[side] = Math.max(0, this.recoil[side] - dt * 5);
      this.impactFlash[side] = Math.max(0, this.impactFlash[side] - dt * 2.8);

      for (const e of this.warheads[side].slice()) {
        if (e.fuse != null) {
          e.fuse -= dt;
          if (e.fuse <= 0) {
            e.fuse = null;
            e.pair = 0;
          }
        }
        e.p += (e.v * dt) / Math.max(40, PLAYFIELD_H - 36 - e.y0);
        const [x, y] = this.getWarheadPos(e);

        if (e.kind === 'm' && e.p > 0.36) {
          e.kind = 's';
          for (let i = 0; i < 2; i++) {
            const child = e.kids ? e.kids[i] : this.spawnWarhead(side, { len: 1 });
            if (child) {
              child.x0 = x / PLAYFIELD_W;
              child.y0 = y;
              child.v = e.v * 1.1;
              child.kind = 's';
              child.p = 0;
              child.bornAt = performance.now();
              if (e.kids) this.warheads[side].push(child);
            }
          }
          this.audio.beep(310, 0.2, 0.065, 'triangle', side ? 0.45 : -0.45);
        }

        if (e.p >= 1) {
          this.killWarhead(side, e);
          if (this.cities[side][e.ti]) {
            this.cities[side][e.ti] = 0;
            this.lostCityThisWave = true;
            this.lostCities++;
            if (this.diffId === 3 && !this.seed) this.speedMult = Math.max(0.6, this.speedMult - 0.06);
            this.addFloat(side, x, y - 30, 'CITY LOST · EMP', '#fb7185');
            this.onceHint('city', 'A city fell. Its final EMP clears nearby threats.');
            // Last-stand defensive EMP shockwave sweeps nearby threats so one slip isn't an instant cascade
            this.addBlast(side, x, y, 175, ++this.groupCounter, false, true);
            this.impactFlash[side] = 1;
            if (!this.seed && !this.cfg.rm) this.freezeTimer = Math.max(this.freezeTimer, 0.09);
          }
          this.addBlast(side, x, y, 48, 0, true);
          this.combo = 0;
          this.alt = 0;
          this.overdrive = false;
          this.triggerShake();
          this.audio.beep(98, 0.32, 0.11, 'sawtooth', side ? 0.45 : -0.45);
        }
      }

      // Resolve separation once positions advance
      this.resolveVisualSeparation();

      // Blasts & chain reactions (unified hitbox matches visual separation!)
      for (let i = this.blasts[side].length - 1; i >= 0; i--) {
        const b = this.blasts[side][i];
        b.t += dt;
        if (b.t > 1.05) {
          this.blasts[side].splice(i, 1);
          continue;
        }
        if (b.bad) continue;
        const rad = b.max * Math.sin((Math.PI * b.t) / 1.05);
        for (const e of this.warheads[side].slice()) {
          const [ex, ey] = this.getWarheadPos(e);
          if (Math.hypot(ex - b.x, ey - b.y) < rad + 12) {
            const isPulse = Boolean(this.groupIsPulse[b.g]);
            this.killWarhead(side, e, isPulse);
            const k = (this.groupKills[b.g] = (this.groupKills[b.g] || 0) + 1);
            const pts = isPulse ? 120 : 60 * k * (this.groupClusterMult[b.g] || 1);
            this.score += pts;
            if (!isPulse) this.bestChain = Math.max(this.bestChain, k);
            this.addFloat(side, ex, ey, `+${pts}`, k > 2 ? '#facc15' : '#f8fafc');
            this.addBlast(side, ex, ey, isPulse ? 34 : 46 + k * 3, b.g, false, isPulse);
            this.audio.blastSound(side, ex / PLAYFIELD_W, k);
            if (!isPulse) {
              if ((k === 5 || k === 10) && !this.seed && !this.cfg.rm) this.freezeTimer = 0.1;
              if (k === 5) {
                this.showBanner('CHAIN REACTION', '#facc15');
                this.triggerShockwave(side);
              } else if (k === 10) {
                this.showBanner('CRITICAL MASS', '#fb923c');
                this.triggerShockwave(side);
              }
            }
          }
        }
      }

      // Smoldering ruins embers
      this.cities[side].forEach((alive, i) => {
        if (!alive && !this.cfg.rm && Math.random() < dt * 8) {
          this.particles[side].push({
            x: CITY_ANCHORS[i] * PLAYFIELD_W + (Math.random() - 0.5) * 28,
            y: PLAYFIELD_H - 34,
            c: '#fb923c',
            vx: (Math.random() - 0.5) * 24,
            vy: -220 * Math.random() - 140,
            l: 0.75,
            size: 2.5,
          });
        }
      });

      this.particles[side].forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.l -= dt;
      });
      this.particles[side] = this.particles[side].filter((p) => p.l > 0);

      this.floats[side].forEach((f) => {
        f.y -= 38 * dt;
        f.l -= dt;
      });
      this.floats[side] = this.floats[side].filter((f) => f.l > 0);

      this.lasers[side].forEach((lz) => {
        lz.l -= dt;
      });
      this.lasers[side] = this.lasers[side].filter((lz) => lz.l > 0);
    }

    this.crossBeams.forEach((cb) => {
      cb.l -= dt;
    });
    this.crossBeams = this.crossBeams.filter((cb) => cb.l > 0);

    if (!this.isTut && !this.cities[0].concat(this.cities[1]).some(Boolean)) {
      if (!this.endDelay) this.showBanner('ALL CITIES LOST', '#fb7185', 1600);
      this.endDelay += dt;
      if (this.endDelay > 1.35) this.finishRun();
    }
  }

  private finishRun(): void {
    this.screen = 'REPORT';
    const dur = Math.max(this.activeSec, 4);
    const wpm = Math.round((this.hits * 12) / dur);
    const rawWpm = Math.round(((this.hits + this.miss) * 12) / dur);
    const total = this.hits + this.miss;
    const accuracy = total ? Math.round((100 * this.hits) / total) : null;
    const sideAcc = (h: HandSide) => {
      const t = this.handHits[h] + this.handMiss[h];
      return t ? Math.round((100 * this.handHits[h]) / t) : null;
    };

    const bins: number[] = [];
    for (let i = 0; i + 5 <= this.samples.length; i += 5) {
      bins.push(this.samples.slice(i, i + 5).reduce((a, x) => a + x.i, 0) / 5);
    }
    let consistency: number | null = null;
    if (bins.length >= 2) {
      const mean = bins.reduce((a, x) => a + x, 0) / bins.length;
      const variance = bins.reduce((a, x) => a + (x - mean) ** 2, 0) / bins.length;
      consistency = mean > 0 ? Math.max(0, Math.round(100 * (1 - Math.sqrt(variance) / mean))) : 0;
    }

    const pbKey = `${this.mode}|${this.diffId}`;
    const pbRec = this.cfg.pb[pbKey] || (this.cfg.pb[pbKey] = { s: 0, wpm: 0, w: 0 });
    const isNewBestScore = this.score > pbRec.s && pbRec.s > 0;
    const isNewBestWpm = this.activeSec >= 20 && pbRec.wpm > 0 && wpm > pbRec.wpm;

    if (this.score > 0 && this.mode !== 4) {
      this.cfg.sc.push({
        ts: Date.now(),
        s: this.score,
        w: this.wave,
        wpm,
        acc: accuracy,
        d: this.diffId,
        md: this.mode,
        b: this.board.id,
        lay: this.cfg.lay,
        seed: this.seed || undefined,
      });
      this.cfg.sc.sort((a, b) => b.s - a.s);
      this.cfg.sc = this.cfg.sc.slice(0, 50);

      pbRec.s = Math.max(pbRec.s, this.score);
      pbRec.w = Math.max(pbRec.w, this.wave);
      if (this.activeSec >= 20) pbRec.wpm = Math.max(pbRec.wpm, wpm);

      this.cfg.hist.unshift({
        ts: Date.now(),
        s: this.score,
        w: this.wave,
        wpm,
        raw: rawWpm,
        acc: accuracy,
        con: consistency,
        bc: this.bestChain,
        ba: this.bestAlt,
        d: this.diffId,
        md: this.mode,
        b: this.board.id,
        lay: this.cfg.lay,
        t: Math.round(this.activeSec),
        seed: this.seed || undefined,
        paused: this.pauseCount || undefined,
        early: this.endedEarly || undefined,
      });
      this.cfg.hist = this.cfg.hist.slice(0, 60);
    }

    if (this.diffId === 3 && this.wave >= 3 && !this.seed && this.mode !== 4) {
      this.cfg.ad = this.speedMult;
    }

    if (this.ghostKey && !this.pauseCount && !this.endedEarly) {
      const existing = this.cfg.gh[this.ghostKey];
      if (!existing || this.score > existing.s) {
        this.cfg.gh[this.ghostKey] = { s: this.score, c: this.ghostCurve };
      }
    }

    let lessonStars: number | undefined;
    if (this.activeLesson) {
      lessonStars = evaluateLessonStars(this.activeLesson, {
        endedEarly: this.endedEarly,
        accuracy,
        wpm,
        bestAlt: this.bestAlt,
        drillsClean: this.drillsClean,
      });
      this.cfg.lp[this.activeLesson.id] = mergeLessonProgress(this.cfg.lp[this.activeLesson.id], {
        accuracy,
        wpm,
        bestAlt: this.bestAlt,
        drillsClean: this.drillsClean,
        stars: lessonStars,
      });
      if (!this.endedEarly) {
        this.audio.lessonCompleteFanfare(lessonStars);
      }
    }

    this.onSave(this.cfg);

    const challengeCode = this.seed
      ? buildChallengeCode({
          seed: this.seed,
          difficulty: this.diffId,
          boardId: this.board.id,
          layoutId: this.cfg.lay,
          score: this.score,
          wave: this.wave,
          paused: this.pauseCount > 0,
        })
      : null;

    this.onReport({
      score: this.score,
      wpm,
      rawWpm,
      accuracy,
      leftAcc: sideAcc(0),
      rightAcc: sideAcc(1),
      consistency,
      wave: this.wave,
      bestChain: this.bestChain,
      bestAlt: this.bestAlt,
      durationSec: Math.round(this.activeSec),
      avgReactionMs: this.reactionCount ? Math.round(this.reactionSum / this.reactionCount) : null,
      leftReactionMs: this.handReactionCount[0]
        ? Math.round(this.handReactionSum[0] / this.handReactionCount[0])
        : null,
      rightReactionMs: this.handReactionCount[1]
        ? Math.round(this.handReactionSum[1] / this.handReactionCount[1])
        : null,
      endSpeed: this.speedMult,
      difficulty: this.diffId,
      mode: this.mode,
      boardId: this.board.id,
      boardLabel: this.board.label,
      layoutId: this.cfg.lay,
      seed: this.seed,
      pausedCount: this.pauseCount,
      endedEarly: this.endedEarly,
      timeUp: this.timeUp,
      isNewBestScore,
      isNewBestWpm,
      drillsTotal: this.drillsTotal,
      drillsClean: this.drillsClean,
      pulses: this.pulsesUsed,
      challengeCode,
      samples: this.samples,
      runKeyStats: this.runKeyStats,
      runBigrams: this.runBigrams,
      runConfusion: this.runConfusion,
      charBySlot: this.charBySlot,
      drillLabel: this.drillLabel || undefined,
      lessonId: this.activeLesson?.id,
      lessonTitle: this.activeLesson?.title,
      lessonStars,
    });
    this.pushHud();
  }

  getNextKeys(): [string | null, string | null] {
    if (this.boss) {
      const ch = this.boss.w[this.boss.i];
      const h = this.handByChar[ch];
      return [h === 0 ? ch : null, h === 1 ? ch : null];
    }
    const pick = (h: HandSide): string | null => {
      const lock = this.locks[h];
      if (lock) return lock.code[lock.typed] || null;
      const go = this.warheads[h].find((w) => w.go);
      if (go) return go.code[0];
      const lowest = this.warheads[h].slice().sort((a, b) => b.p - a.p)[0];
      return lowest ? lowest.code[0] : null;
    };
    return [pick(0), pick(1)];
  }

  pushHud(): void {
    const now = performance.now();
    if (this.banner && this.banner.expiresAt <= now) this.banner = null;
    if (this.hint && this.hint.expiresAt > 0 && this.hint.expiresAt <= now) this.hint = null;

    const ghost = !this.isTut && this.ghostKey ? this.cfg.gh[this.ghostKey] : undefined;
    const ghostScore = ghost ? (ghost.c[Math.floor(this.activeSec)] ?? ghost.s) : null;
    const ghostDelta = ghostScore !== null ? this.score - ghostScore : null;

    this.onHud({
      screen: this.screen,
      wave: this.wave,
      score: this.score,
      best: Math.max(this.best, this.score),
      combo: this.combo,
      alt: this.alt,
      wpm: Math.round((this.hits * 12) / Math.max(4, this.activeSec)),
      acc: this.hits + this.miss > 0 ? Math.round((this.hits * 100) / (this.hits + this.miss)) : null,
      overdrive: this.overdrive,
      citiesAlive: this.cities[0].concat(this.cities[1]).filter(Boolean).length,
      difficulty: this.diffId,
      mode: this.mode,
      speedMult: this.speedMult,
      speedDelta: this.speedDelta,
      sync: this.sync,
      timeLeft: this.timeLimit > 0 && !this.isTut ? Math.max(0, Math.ceil(this.timeLimit - this.activeSec)) : null,
      ghostDelta,
      ghostScore,
      crossBeams: this.crossBeams.map((b) => ({ ...b })),
      quitArmed: this.quitArmed,
      muted: Boolean(this.cfg.mute),
      isTut: this.isTut,
      tutStep: this.tutStepNum,
      banner: this.banner,
      hint: this.hint,
      nextKeys: this.getNextKeys(),
      bossActive: Boolean(this.boss),
      drillLabel: this.drillLabel,
      lastFlash: this.lastFlash && now - this.lastFlash.ts < 420 ? this.lastFlash : null,
      jammed: this.jam,
      unlockedKeys: this.pools[0].concat(this.pools[1]),
    });
  }
}
