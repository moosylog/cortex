import { useEffect, useRef } from 'react';
import {
  COLUMN_TO_FINGER,
  FINGER_COLORS,
  FINGER_COLORS_CB,
  FINGER_NAMES,
} from '../data/layouts';
import type { CompiledBoard, KeyFlash } from '../types/cortex';

interface LiveCoachBarProps {
  board: CompiledBoard;
  charBySlot: Record<number, string>;
  nextKeys: [string | null, string | null];
  unlockedKeys: string[];
  lastFlash: KeyFlash | null;
  colorBlind: boolean;
}

const ROW_REACH_LABEL: Record<number, string> = {
  0: 'Top ↑',
  1: 'Home',
  2: 'Bottom ↓',
};

/**
 * Signature educational feature: a HiDPI, real-geometry split-keyboard coach
 * docked beneath the dual skies during active play. Clearly separates unlocked
 * vs locked keys for the current wave, gives finger + row-reach guidance, and
 * flashes live strike/mistake feedback.
 */
export function LiveCoachBar({
  board,
  charBySlot,
  nextKeys,
  unlockedKeys,
  lastFlash,
  colorBlind,
}: LiveCoachBarProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fingerPal = colorBlind ? FINGER_COLORS_CB : FINGER_COLORS;

  const findSlotForChar = (ch: string | null) => {
    if (!ch) return null;
    const slotStr = Object.keys(charBySlot).find((k) => charBySlot[Number(k)] === ch);
    if (!slotStr) return null;
    return board.so[Number(slotStr)] || null;
  };

  // Determine finger + spatial row reach prompt for the active target keys
  const describeTarget = (ch: string | null) => {
    if (!ch) return null;
    const slot = findSlotForChar(ch);
    if (!slot) return { main: ch.toUpperCase(), sub: '' };
    const fName = FINGER_NAMES[COLUMN_TO_FINGER[slot[1]]];
    const rowLabel = slot[0] === 1 && (slot[1] === 4 || slot[1] === 5)
      ? 'Inner'
      : ROW_REACH_LABEL[slot[0]] || '';
    return {
      main: `${ch.toUpperCase()} · ${fName}`,
      sub: rowLabel,
    };
  };

  const leftHint = describeTarget(nextKeys[0]);
  const rightHint = describeTarget(nextKeys[1]);
  const expectedMistakeFinger =
    lastFlash && !lastFlash.ok && lastFlash.expected
      ? (() => {
          const s = findSlotForChar(lastFlash.expected);
          return s ? FINGER_NAMES[COLUMN_TO_FINGER[s[1]]] : '';
        })()
      : '';

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PAD = 10;
    const W = 980;
    const [x0, y0, x1, y1] = board.b;
    const u = Math.min(44, (W - 2 * PAD) / Math.max(0.5, x1 - x0));
    const H = Math.max(100, Math.round((y1 - y0) * u + 2 * PAD));
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    const targetW = Math.round(W * dpr);
    const targetH = Math.round(H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.aspectRatio = `${W} / ${H}`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ox = PAD - x0 * u;
    const oy = PAD - y0 * u;
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const at = (o: { rx: number; ry: number; r: number }, fn: () => void) => {
      ctx.save();
      ctx.translate(ox + o.rx * u, oy + o.ry * u);
      if (o.r) ctx.rotate((o.r * Math.PI) / 180);
      fn();
      ctx.restore();
    };

    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    };

    const gap = Math.max(2.5, u * 0.08);
    const activeSet = new Set([nextKeys[0], nextKeys[1]].filter(Boolean));
    const unlockedSet = new Set(unlockedKeys);
    const enforceUnlocked = unlockedSet.size > 0;
    const isFreshFlash = lastFlash && performance.now() - lastFlash.ts < 360;

    board.g.forEach((k, i) =>
      at(k, () => {
        const x = (k.x - k.rx) * u + gap / 2;
        const y = (k.y - k.ry) * u + gap / 2;
        const kw = k.w * u - gap;
        const kh = k.h * u - gap;
        const ch = charBySlot[i];
        const slot = board.so[i];
        const fColor = slot ? fingerPal[COLUMN_TO_FINGER[slot[1]]] : '#64748b';
        const isUnlocked = !enforceUnlocked || !ch || unlockedSet.has(ch);
        const isTarget = Boolean(ch && activeSet.has(ch));
        const isHit = Boolean(isFreshFlash && lastFlash?.ok && ch === lastFlash.ch);
        const isWrong = Boolean(isFreshFlash && !lastFlash?.ok && ch === lastFlash.ch);
        const isExpectedMiss = Boolean(isFreshFlash && !lastFlash?.ok && ch === lastFlash?.expected);

        if (isHit) {
          ctx.fillStyle = 'rgba(52,211,153,0.75)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
        } else if (isWrong) {
          ctx.fillStyle = 'rgba(251,113,133,0.75)';
          ctx.strokeStyle = '#fda4af';
          ctx.lineWidth = 2.5;
        } else if (isExpectedMiss) {
          ctx.fillStyle = 'rgba(250,204,21,0.52)';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5;
        } else if (isTarget) {
          ctx.fillStyle = fColor;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
        } else if (!isUnlocked) {
          ctx.fillStyle = 'rgba(15,23,42,0.32)';
          ctx.strokeStyle = 'rgba(71,85,105,0.22)';
          ctx.lineWidth = 1;
        } else {
          ctx.fillStyle = ch ? 'rgba(30,41,59,0.78)' : 'rgba(15,23,42,0.45)';
          ctx.strokeStyle = ch ? `${fColor}66` : 'rgba(71,85,105,0.22)';
          ctx.lineWidth = 1.2;
        }

        rr(x, y, kw, kh, u * 0.14);
        ctx.fill();
        ctx.stroke();

        // Subtle tactile home-row bar (index anchor keys)
        if (slot && slot[0] === 1 && (slot[1] === 3 || slot[1] === 6)) {
          ctx.fillStyle = isTarget || isHit ? '#070b14' : isUnlocked ? 'rgba(248,250,252,0.55)' : 'rgba(148,163,184,0.25)';
          ctx.fillRect(x + kw * 0.3, y + kh - 4, kw * 0.4, 2);
        }

        if (ch) {
          ctx.fillStyle = isTarget || isHit
            ? '#070b14'
            : isUnlocked
              ? 'rgba(241,245,249,0.85)'
              : 'rgba(148,163,184,0.28)';
          ctx.font = `700 ${Math.round(u * 0.38)}px "JetBrains Mono", monospace`;
          ctx.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2 + 0.5);
        }
      })
    );
  }, [board, charBySlot, nextKeys, unlockedKeys, lastFlash, fingerPal]);

  return (
    <div className="shrink-0 border-t border-slate-800/80 bg-[#050811]/95 px-4 py-2">
      <div className="mx-auto flex max-w-5xl items-center gap-4">
        <div className="hidden w-44 shrink-0 text-left text-xs tabular-nums sm:block">
          <div className="flex items-center gap-1.5 text-slate-400">
            <span>Left hand</span>
            {leftHint?.sub && <span className="font-mono text-[10px] text-slate-500">· {leftHint.sub}</span>}
          </div>
          <div className={`truncate font-mono font-semibold ${colorBlind ? 'text-blue-400' : 'text-cyan-400'}`}>
            {leftHint?.main || 'Idle'}
          </div>
        </div>

        <canvas
          ref={ref}
          className="block max-h-[112px] min-w-0 flex-1 object-contain"
          aria-label="Live keyboard finger coaching bar"
        />

        <div className="hidden w-44 shrink-0 text-right text-xs tabular-nums sm:block">
          {lastFlash && !lastFlash.ok && lastFlash.expected && lastFlash.ch !== lastFlash.expected ? (
            <>
              <div className="text-rose-400">
                Mistake{expectedMistakeFinger ? ` · ${expectedMistakeFinger}` : ''}
              </div>
              <div className="truncate font-mono font-semibold text-rose-300">
                {lastFlash.ch.toUpperCase()} → {lastFlash.expected.toUpperCase()}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-end gap-1.5 text-slate-400">
                {rightHint?.sub && <span className="font-mono text-[10px] text-slate-500">{rightHint.sub} ·</span>}
                <span>Right hand</span>
              </div>
              <div className={`truncate font-mono font-semibold ${colorBlind ? 'text-amber-400' : 'text-rose-400'}`}>
                {rightHint?.main || 'Idle'}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
