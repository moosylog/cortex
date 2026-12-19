import type { BigramClass, CompiledBoard, LayoutId } from '../types/cortex';

export const BUILTIN_LAYOUTS: Record<Exclude<LayoutId, 'custom'>, string[]> = {
  qwerty: ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'],
  colemak: ['qwfpgjluy;', 'arstdhneio', 'zxcvbkm,./'],
  colemak_dh: ['qwfpbjluy;', 'arstgmneio', 'xcdvzkh,./'],
  dvorak: ["',.pyfgcrl", 'aoeuidhtns', ';qjkxbmwvz'],
};

export const LAYOUT_LABELS: Record<LayoutId, string> = {
  qwerty: 'QWERTY',
  colemak: 'Colemak',
  colemak_dh: 'Colemak-DH',
  dvorak: 'Dvorak',
  custom: 'Custom',
};

/** Finger index per column (0..9): 0=L pinky .. 3=L index, 4=R index .. 7=R pinky */
export const COLUMN_TO_FINGER: readonly number[] = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7];

export const FINGER_NAMES: readonly string[] = [
  'Left Pinky',
  'Left Ring',
  'Left Middle',
  'Left Index',
  'Right Index',
  'Right Middle',
  'Right Ring',
  'Right Pinky',
];

export const FINGER_COLORS: readonly string[] = [
  '#38bdf8', // L Pinky
  '#22d3ee', // L Ring
  '#2dd4bf', // L Middle
  '#34d399', // L Index
  '#fbbf24', // R Index
  '#fb923c', // R Middle
  '#f87171', // R Ring
  '#f472b6', // R Pinky
];

export const FINGER_COLORS_CB: readonly string[] = [
  '#60a5fa',
  '#38bdf8',
  '#818cf8',
  '#93c5fd',
  '#fcd34d',
  '#fbbf24',
  '#f59e0b',
  '#fb923c',
];

export function getLayoutRows(lay: LayoutId, custom?: string[]): string[] {
  if (lay === 'custom' && custom && custom.length === 3) {
    return custom;
  }
  return BUILTIN_LAYOUTS[lay === 'custom' ? 'qwerty' : lay] || BUILTIN_LAYOUTS.qwerty;
}

export function classifyBigram(
  board: CompiledBoard | null,
  idxA: number | undefined,
  idxB: number | undefined
): BigramClass {
  if (!board || idxA == null || idxB == null || idxA === idxB) return '';
  const a = board.so[idxA];
  const b = board.so[idxB];
  if (!a || !b) return '';
  const fA = COLUMN_TO_FINGER[a[1]];
  const fB = COLUMN_TO_FINGER[b[1]];
  if (fA === fB) return 'SFB';
  if (Math.abs(fA - fB) === 1 && (a[1] < 5) === (b[1] < 5) && Math.abs(a[0] - b[0]) === 2) {
    return 'SCISSOR';
  }
  return '';
}

export function getLayoutIssue(
  board: CompiledBoard,
  lay: LayoutId,
  custom?: string[],
  ex?: Record<number, string>
): string {
  const rows = getLayoutRows(lay, custom);
  const counts: [number, number] = [0, 0];
  rows.forEach((row) => {
    for (let c = 0; c < row.length; c++) {
      if (/[a-z]/.test(row[c])) counts[c < 5 ? 0 : 1]++;
    }
  });
  if (ex) {
    for (const kStr in ex) {
      const idx = Number(kStr);
      const key = board.g[idx];
      const ch = ex[idx];
      if (key && ch && /[a-z]/.test(ch) && (key.hd === 'L' || key.hd === 'R')) {
        counts[key.hd === 'L' ? 0 : 1]++;
      }
    }
  }
  if (counts[0] < 4) return 'The left half needs at least 4 letters.';
  if (counts[1] < 4) return 'The right half needs at least 4 letters.';
  return '';
}

export function getCharAtBoardIndex(
  board: CompiledBoard,
  idx: number,
  lay: LayoutId,
  custom?: string[],
  ex?: Record<number, string>
): string {
  const slot = board.so[idx];
  if (slot) {
    const rows = getLayoutRows(lay, custom);
    return rows[slot[0]]?.[slot[1]] ?? '-';
  }
  return (ex && ex[idx]) || '-';
}

export function getCharMapForBoard(
  board: CompiledBoard,
  lay: LayoutId,
  custom?: string[],
  ex?: Record<number, string>
): Record<number, string> {
  const map: Record<number, string> = {};
  board.g.forEach((_, i) => {
    const ch = getCharAtBoardIndex(board, i, lay, custom, ex);
    if (/[a-z]/.test(ch)) map[i] = ch;
  });
  return map;
}
