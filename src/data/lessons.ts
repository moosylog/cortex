import { classifyBigram } from './layouts';
import type { CompiledBoard, DrillTarget, LessonProgress } from '../types/cortex';

export type LessonKeyScope = 'home-core' | 'home-full' | 'home-top' | 'all';

export interface TrainingTrack {
  id: string;
  order: number;
  title: string;
  focus: string;
  summary: string;
  keyScope: LessonKeyScope;
  waves: number;
  speedMult: number;
  targetAcc: number;
  targetWpm: number;
  targetAlt?: number;
  targetCleanDrills?: number;
  emphasis: 'balanced' | 'alternation' | 'sfb';
}

export const TRAINING_TRACKS: readonly TrainingTrack[] = [
  {
    id: 'home-balance',
    order: 1,
    title: 'Home Row Balance',
    focus: 'Core home row · no inner index stretch',
    summary: 'Stabilize resting finger positions and clean hand separation across both halves before reaching.',
    keyScope: 'home-core',
    waves: 2,
    speedMult: 0.72,
    targetAcc: 95,
    targetWpm: 22,
    emphasis: 'balanced',
  },
  {
    id: 'home-full',
    order: 2,
    title: 'Inner Index Reaches',
    focus: 'Full home row',
    summary: 'Adds the inner index column on each half so lateral index travel stays crisp without pulling your hand off home.',
    keyScope: 'home-full',
    waves: 2,
    speedMult: 0.82,
    targetAcc: 94,
    targetWpm: 26,
    emphasis: 'balanced',
  },
  {
    id: 'top-row',
    order: 3,
    title: 'Top Row Extensions',
    focus: 'Home + top rows',
    summary: 'Trains vertical column reaches using real English words so ring and pinky fingers stay aligned on columnar stagger.',
    keyScope: 'home-top',
    waves: 2,
    speedMult: 0.88,
    targetAcc: 93,
    targetWpm: 30,
    emphasis: 'balanced',
  },
  {
    id: 'alternation',
    order: 4,
    title: 'Alternation Flow',
    focus: 'Cross-hand LINK pairs & Mothership word',
    summary: 'Builds rhythmic left-to-right hand switching with paired targets and a full cross-hand Mothership finale.',
    keyScope: 'home-top',
    waves: 2,
    speedMult: 0.9,
    targetAcc: 92,
    targetWpm: 28,
    targetAlt: 10,
    emphasis: 'alternation',
  },
  {
    id: 'sfb-mastery',
    order: 5,
    title: 'Same-Finger & Scissor Control',
    focus: 'Board-specific SFB & scissor pairs',
    summary: 'Automatically computes the toughest same-finger and scissor transitions on your active board and layout for clean execution.',
    keyScope: 'all',
    waves: 2,
    speedMult: 0.85,
    targetAcc: 92,
    targetWpm: 24,
    targetCleanDrills: 3,
    emphasis: 'sfb',
  },
];

export function getLessonById(id: string | undefined): TrainingTrack | null {
  if (!id) return null;
  return TRAINING_TRACKS.find((t) => t.id === id) || null;
}

/**
 * Generates board- and layout-specific SFB / Scissor drill pairs for Lesson 5.
 */
export function buildErgonomicDrillTargets(
  board: CompiledBoard,
  charBySlot: Record<number, string>,
  limit = 10
): DrillTarget[] {
  const sfb: DrillTarget[] = [];
  const scissor: DrillTarget[] = [];
  const slots = Object.keys(charBySlot).map(Number);

  for (const i of slots) {
    const a = charBySlot[i];
    if (!a) continue;
    for (const j of slots) {
      if (i === j) continue;
      const b = charBySlot[j];
      if (!b) continue;
      const cls = classifyBigram(board, i, j);
      if (cls === 'SFB') {
        sfb.push({ a, b, label: `${a.toUpperCase()}→${b.toUpperCase()}` });
      } else if (cls === 'SCISSOR') {
        scissor.push({ a, b, label: `${a.toUpperCase()}→${b.toUpperCase()}` });
      }
    }
  }

  return [...sfb.slice(0, Math.ceil(limit * 0.7)), ...scissor.slice(0, Math.floor(limit * 0.3))].slice(0, limit);
}

/**
 * Computes 0–3 mastery stars for a completed lesson run.
 * - 1 star: Finished the lesson with >= 82% accuracy
 * - 2 stars: Met the target accuracy
 * - 3 stars: Met target accuracy AND target WPM (plus optional alternation/drill bonus)
 */
export function evaluateLessonStars(
  track: TrainingTrack,
  result: {
    endedEarly: boolean;
    accuracy: number | null;
    wpm: number;
    bestAlt: number;
    drillsClean: number;
  }
): number {
  if (result.endedEarly || result.accuracy == null || result.accuracy < 82) return 0;
  let stars = 1;
  if (result.accuracy >= track.targetAcc) {
    stars = 2;
    const wpmMet = result.wpm >= track.targetWpm;
    const altMet = track.targetAlt == null || result.bestAlt >= track.targetAlt;
    const drillMet = track.targetCleanDrills == null || result.drillsClean >= track.targetCleanDrills;
    if (wpmMet && altMet && drillMet) stars = 3;
  }
  return stars;
}

export function mergeLessonProgress(
  prev: LessonProgress | undefined,
  result: { accuracy: number | null; wpm: number; bestAlt: number; drillsClean: number; stars: number }
): LessonProgress {
  return {
    attempts: (prev?.attempts || 0) + 1,
    bestAcc: Math.max(prev?.bestAcc || 0, result.accuracy || 0),
    bestWpm: Math.max(prev?.bestWpm || 0, result.wpm),
    bestAlt: Math.max(prev?.bestAlt || 0, result.bestAlt),
    bestClean: Math.max(prev?.bestClean || 0, result.drillsClean),
    stars: Math.max(prev?.stars || 0, result.stars),
  };
}
