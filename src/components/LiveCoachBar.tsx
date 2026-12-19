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
  lastFlash: KeyFlash | null;
  colorBlind: boolean;
}

/**
 * Signature educational feature: a compact, real-geometry split-keyboard coach
 * docked beneath the dual skies during active play. Highlights the next expected
 * key per hand with finger coding and flashes live strike/mistake feedback.
 */
export function LiveCoachBar({
  board,
  charBySlot,
  nextKeys,
  lastFlash,
  colorBlind,
}: LiveCoachBarProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fingerPal = colorBlind ? FINGER_COLORS_CB : FINGER_COLORS;

  // Determine finger prompt text for the active target keys
  const describeTarget = (ch: string | null) => {
    if (!ch) return null;
    const slotStr = Object.keys(charBySlot).find((k) => charBySlot[Number(k)] === ch);
    if (!slotStr) return `${ch.toUpperCase()}`;
    const slot = board.so[Number(slotStr)];
    if (!slot) return `${ch.toUpperCase()}`;
    const fName = FINGER_NAMES[COLUMN_TO_FINGER[slot[1]]];
    return `${ch.toUpperCase()} · ${fName}`;
  };

  const leftHint = describeTarget(nextKeys[0]);
  const rightHint = describeTarget(nextKeys[1]);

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
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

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
        const isTarget = Boolean(ch && activeSet.has(ch));
        const isHit = Boolean(isFreshFlash && lastFlash?.ok && ch === lastFlash.ch);
        const isWrong = Boolean(isFreshFlash && !lastFlash?.ok && ch === lastFlash.ch);
        const isExpectedMiss = Boolean(isFreshFlash && !lastFlash?.ok && ch === lastFlash?.expected);

        if (isHit) {
          ctx.fillStyle = 'rgba(52,211,153,0.72)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
        } else if (isWrong) {
          ctx.fillStyle = 'rgba(251,113,133,0.72)';
          ctx.strokeStyle = '#fda4af';
          ctx.lineWidth = 2.5;
        } else if (isExpectedMiss) {
          ctx.fillStyle = 'rgba(250,204,21,0.5)';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5;
        } else if (isTarget) {
          ctx.fillStyle = fColor;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
        } else {
          ctx.fillStyle = ch ? 'rgba(30,41,59,0.75)' : 'rgba(15,23,42,0.45)';
          ctx.strokeStyle = ch ? `${fColor}55` : 'rgba(71,85,105,0.22)';
          ctx.lineWidth = 1.2;
        }

        rr(x, y, kw, kh, u * 0.14);
        ctx.fill();
        ctx.stroke();

        // Subtle tactile home-row bar (index keys)
        if (slot && slot[0] === 1 && (slot[1] === 3 || slot[1] === 6)) {
          ctx.fillStyle = isTarget ? '#070b14' : 'rgba(248,250,252,0.45)';
          ctx.fillRect(x + kw * 0.3, y + kh - 4, kw * 0.4, 2);
        }

        if (ch) {
          ctx.fillStyle = isTarget || isHit ? '#070b14' : 'rgba(241,245,249,0.78)';
          ctx.font = `700 ${Math.round(u * 0.38)}px "JetBrains Mono", monospace`;
          ctx.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2 + 0.5);
        }
      })
    );
  }, [board, charBySlot, nextKeys, lastFlash, fingerPal]);

  return (
    <div className="shrink-0 border-t border-slate-800/80 bg-[#050811]/95 px-4 py-2">
      <div className="mx-auto flex max-w-5xl items-center gap-4">
        <div className="hidden w-40 shrink-0 text-left text-xs tabular-nums sm:block">
          <div className="text-slate-400">Left hand</div>
          <div className={`truncate font-mono font-semibold ${colorBlind ? 'text-blue-400' : 'text-cyan-400'}`}>
            {leftHint || 'Idle'}
          </div>
        </div>

        <canvas
          ref={ref}
          width={980}
          height={120}
          className="block max-h-[112px] min-w-0 flex-1 object-contain"
          aria-label="Live keyboard finger coaching bar"
        />

        <div className="hidden w-40 shrink-0 text-right text-xs tabular-nums sm:block">
          {lastFlash && !lastFlash.ok && lastFlash.expected && lastFlash.ch !== lastFlash.expected ? (
            <>
              <div className="text-rose-400">Mistake</div>
              <div className="truncate font-mono font-semibold text-rose-300">
                {lastFlash.ch.toUpperCase()} → {lastFlash.expected.toUpperCase()}
              </div>
            </>
          ) : (
            <>
              <div className="text-slate-400">Right hand</div>
              <div className={`truncate font-mono font-semibold ${colorBlind ? 'text-amber-400' : 'text-rose-400'}`}>
                {rightHint || 'Idle'}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
