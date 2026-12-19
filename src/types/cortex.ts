export type HandSide = 0 | 1; // 0 = Left, 1 = Right
export type HandChar = 'L' | 'R' | '-';
export type RowName = 'fn' | 'num' | 'top' | 'home' | 'bottom' | 'extra' | 'space' | '-';
export type LayoutId = 'qwerty' | 'colemak' | 'colemak_dh' | 'dvorak' | 'custom';
export type DifficultyId = 0 | 1 | 2 | 3; // 0 Chill, 1 Normal, 2 Hard, 3 Adaptive
export type GameModeId = 0 | 1 | 2 | 3 | 4; // 0 Endless, 1 Timed 3m, 2 Daily, 3 Seeded, 4 Targeted Drill
export type ScreenState = 'MENU' | 'PLAYING' | 'PAUSED' | 'REPORT';
export type KeySoundPack = 0 | 1 | 2; // 0 off, 1 click, 2 beep
export type WarheadKind = '' | 'd' | 'm' | 's' | 'b' | 'r'; // std, dart, mirv, split-kid, drill, repair/surge
export type BigramClass = '' | 'SFB' | 'SCISSOR';

export interface RawBoardKey {
  0: number; // x
  1: number; // y
  2: number; // w
  3: number; // h
  4: number; // r (deg)
  5: number; // rx
  6: number; // ry
  7: HandChar; // hand
  8: RowName; // row
  9: number; // col
}

export interface RawBoardAddon {
  0: 'circle' | 'rect';
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
  6: number;
  7: number;
  8?: string;
}

export interface RawBoardDef {
  id: string;
  label: string;
  lens: number[];
  al: string[];
  keys: Array<[number, number, number, number, number, number, number, HandChar, RowName, number]>;
  add?: Array<[string, number, number, number, number, number, number, number, string?]>;
}

export interface BoardKey {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rx: number;
  ry: number;
  hd: HandChar;
  row: string;
  col: number;
}

export interface BoardAddon {
  shape: 'circle' | 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rx: number;
  ry: number;
  label?: string;
}

export interface CompiledBoard {
  id: string;
  label: string;
  lens: number[];
  al: string[];
  keys: RawBoardDef['keys'];
  add: RawBoardDef['add'];
  g: BoardKey[];
  ad: BoardAddon[];
  slots: Array<Array<number | null>>;
  so: Record<number, [number, number]>;
  ok: boolean;
  b: [number, number, number, number];
}

export interface ActiveKey {
  ch: string;
  r: number;
  c: number;
  h: HandSide;
  x?: boolean;
  idx?: number;
}

export interface KeyStats {
  h: number;
  m: number;
}

export interface BigramStats {
  h: number;
  m: number;
  ms: number;
  n: number;
}

export interface RunSample {
  t: number;
  w: number;
  i: number;
  cw: number;
  e: number;
  c: number;
  m: number;
}

export interface RunHistoryEntry {
  ts: number;
  s: number;
  w: number;
  wpm: number;
  raw: number;
  acc: number | null;
  con: number | null;
  bc: number;
  ba: number;
  d: DifficultyId;
  md: GameModeId;
  b: string;
  lay: LayoutId;
  t: number;
  seed?: string;
  paused?: number;
  early?: boolean;
}

export interface LeaderboardEntry {
  ts: number;
  s: number;
  w: number;
  wpm: number;
  acc: number | null;
  d: DifficultyId;
  md: GameModeId;
  b: string;
  lay: LayoutId;
  seed?: string;
}

export interface PersonalBest {
  s: number;
  wpm: number;
  w: number;
}

export interface GhostRecord {
  s: number;
  c: number[];
}

export interface LessonProgress {
  attempts: number;
  bestAcc: number;
  bestWpm: number;
  bestAlt: number;
  bestClean: number;
  stars: number;
}

export interface PersistedConfig {
  v: number;
  st: Record<string, KeyStats>;
  sc: LeaderboardEntry[];
  lay: LayoutId;
  custom?: string[];
  ex?: Record<string, Record<number, string>>;
  dif: DifficultyId;
  md: GameModeId;
  sd: string;
  ak: number;
  rm: number;
  cb: number;
  tut: number;
  seen: Record<string, number>;
  board: string;
  boards?: RawBoardDef[];
  sk: KeySoundPack;
  fx: number;
  music: number;
  pan: number;
  mute: number;
  vol: number;
  coach: number;
  ps: Record<string, Record<number, KeyStats>>;
  bg: Record<string, Record<string, BigramStats>>;
  cm: Record<string, number>; // confusion matrix "typed>expected" -> count
  hist: RunHistoryEntry[];
  pb: Record<string, PersonalBest>;
  gh: Record<string, GhostRecord>;
  lp: Record<string, LessonProgress>;
  ad: number;
  dv?: number;
}

export interface Warhead {
  id: number;
  code: string;
  typed: number;
  mist: number;
  x0: number;
  y0: number;
  tx: number;
  ti: number;
  p: number;
  v: number;
  kind: WarheadKind;
  pair?: number;
  fuse?: number | null;
  cl?: string;
  go?: boolean;
  lt?: number;
  bornAt?: number;
  kids?: Array<Warhead | null>;
  sepOffsetY?: number; // smoothed visual & hit separation offset in virtual px
}

export interface Blast {
  x: number;
  y: number;
  max: number;
  t: number;
  g: number;
  bad: boolean;
  pu?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  s: string;
  c: string;
  l: number;
}

export interface Particle {
  x: number;
  y: number;
  c: string;
  vx: number;
  vy: number;
  l: number;
  size: number;
}

export interface LaserShot {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  c: string;
  l: number;
}

export interface CrossBeam {
  id: number;
  fromHand: HandSide;
  fromX: number; // normalized 0..1 within source playfield
  fromY: number; // normalized 0..1 within source playfield
  toX: number; // normalized 0..1 within target playfield
  toY: number; // normalized 0..1 within target playfield
  color: string;
  label?: string;
  l: number; // remaining seconds
  maxL: number;
}

export interface BossState {
  w: string;
  i: number;
  p: number;
  lt?: number;
}

export interface KeyFlash {
  ch: string;
  expected?: string;
  ok: boolean;
  ts: number;
}

export interface BannerMsg {
  text: string;
  color: string;
  id: number;
  expiresAt: number;
}

export interface HintMsg {
  text: string;
  sub?: string;
  highlightKey?: string;
  isTut?: boolean;
  expiresAt: number;
}

export interface ConfusionPair {
  typed: string;
  expected: string;
  count: number;
}

export interface BigramChipData {
  key: string;
  a: string;
  b: string;
  errRate: number;
  avgMs: number;
  cls: BigramClass;
  attempts: number;
}

export interface RunReport {
  score: number;
  wpm: number;
  rawWpm: number;
  accuracy: number | null;
  leftAcc: number | null;
  rightAcc: number | null;
  consistency: number | null;
  wave: number;
  bestChain: number;
  bestAlt: number;
  durationSec: number;
  avgReactionMs: number | null;
  leftReactionMs: number | null;
  rightReactionMs: number | null;
  endSpeed: number;
  difficulty: DifficultyId;
  mode: GameModeId;
  boardId: string;
  boardLabel: string;
  layoutId: LayoutId;
  seed: string;
  pausedCount: number;
  endedEarly: boolean;
  timeUp: boolean;
  isNewBestScore: boolean;
  isNewBestWpm: boolean;
  drillsTotal: number;
  drillsClean: number;
  pulses: number;
  challengeCode: string | null;
  samples: RunSample[];
  runKeyStats: Record<number, KeyStats>;
  runBigrams: Record<string, BigramStats>;
  runConfusion: Record<string, number>;
  charBySlot: Record<number, string>;
  drillLabel?: string;
  lessonId?: string;
  lessonTitle?: string;
  lessonStars?: number;
}

export interface HudSnapshot {
  screen: ScreenState;
  wave: number;
  score: number;
  best: number;
  combo: number;
  alt: number;
  wpm: number;
  acc: number | null;
  overdrive: boolean;
  citiesAlive: number;
  difficulty: DifficultyId;
  mode: GameModeId;
  speedMult: number;
  speedDelta: number;
  sync: number;
  timeLeft: number | null;
  ghostDelta: number | null;
  ghostScore: number | null;
  crossBeams: CrossBeam[];
  quitArmed: boolean;
  muted: boolean;
  isTut: boolean;
  tutStep: number;
  banner: BannerMsg | null;
  hint: HintMsg | null;
  nextKeys: [string | null, string | null]; // next char per hand (or boss hand)
  bossActive: boolean;
  drillLabel: string | null;
  lastFlash: KeyFlash | null;
  jammed: [number, number];
  unlockedKeys: string[];
}

export interface DrillTarget {
  a: string;
  b: string;
  label: string;
}
