import type { DifficultyId, LayoutId } from '../types/cortex';

export function hashFnv1a(str: string): number {
  let x = 2166136261;
  for (let i = 0; i < str.length; i++) {
    x ^= str.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  return x >>> 0;
}

export function checksum4(str: string): string {
  return hashFnv1a(str).toString(36).toUpperCase().slice(-4).padStart(4, '0');
}

export function createSeededRng(seed: string): () => number {
  let a = hashFnv1a(seed) | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ParsedSeedCode {
  seed: string;
  difficulty: DifficultyId | null;
  boardId: string | null;
  layoutId: LayoutId | null;
}

const VALID_LAYOUTS: readonly LayoutId[] = ['qwerty', 'colemak', 'colemak_dh', 'dvorak', 'custom'];

/**
 * Supports both new CX2 challenge codes (includes board & layout)
 * and legacy CX codes from earlier builds.
 */
export function parseSeedInput(raw: string): ParsedSeedCode {
  const v = String(raw || '').trim().toUpperCase();
  const parts = v.split('-');

  // New format: CX2-SEED-DIF-BOARD-LAYOUT-SCORE-WAVE-PAUSED-CHK
  if (parts[0] === 'CX2' && parts.length >= 9) {
    const body = parts.slice(0, -1).join('-');
    if (checksum4(body) === parts[parts.length - 1]) {
      const difNum = Number(parts[2]);
      const layLower = parts[4].toLowerCase() as LayoutId;
      return {
        seed: parts[1],
        difficulty: difNum >= 0 && difNum <= 3 ? (difNum as DifficultyId) : null,
        boardId: parts[3].toLowerCase(),
        layoutId: VALID_LAYOUTS.includes(layLower) ? layLower : null,
      };
    }
  }

  // Legacy format: CX-SEED-DIF-SCORE-WAVE-PAUSED-CHK
  if (parts[0] === 'CX' && parts.length >= 7) {
    const body = parts.slice(0, -1).join('-');
    const oldCheck = hashFnv1a(body).toString(36).toUpperCase().slice(-4);
    if (oldCheck === parts[parts.length - 1]) {
      const difNum = Number(parts[2]);
      return {
        seed: parts[1],
        difficulty: difNum >= 0 && difNum <= 3 ? (difNum as DifficultyId) : null,
        boardId: null,
        layoutId: null,
      };
    }
  }

  return {
    seed: v.replace(/[^A-Z0-9]/g, '').slice(0, 12),
    difficulty: null,
    boardId: null,
    layoutId: null,
  };
}

export function buildChallengeCode(params: {
  seed: string;
  difficulty: DifficultyId;
  boardId: string;
  layoutId: LayoutId;
  score: number;
  wave: number;
  paused: boolean;
}): string {
  const safeBoard = params.boardId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10) || 'GRID';
  const safeLay = params.layoutId.replace(/[^a-zA-Z0-9_]/g, '').toUpperCase().slice(0, 10);
  const body = [
    'CX2',
    params.seed,
    params.difficulty,
    safeBoard,
    safeLay,
    params.score,
    params.wave,
    params.paused ? 1 : 0,
  ].join('-');
  return `${body}-${checksum4(body)}`;
}

export function getTodayUtcSeed(): string {
  return 'D' + new Date().toISOString().slice(0, 10).replace(/-/g, '');
}
