import { useEffect, useRef } from 'react';
import {
  COLUMN_TO_FINGER,
  FINGER_COLORS,
  FINGER_COLORS_CB,
} from '../data/layouts';
import type { CompiledBoard } from '../types/cortex';

interface BoardPreviewCanvasProps {
  board: CompiledBoard;
  charBySlot: Record<number, string>;
  colorBlind: boolean;
  onClick?: () => void;
}

/**
 * Compact, HiDPI real-geometry preview of the active split/columnar keyboard
 * displayed right on the Launch panel so players can verify their layout before
 * dropping into a run.
 */
export function BoardPreviewCanvas({
  board,
  charBySlot,
  colorBlind,
  onClick,
}: BoardPreviewCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fingerPal = colorBlind ? FINGER_COLORS_CB : FINGER_COLORS;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PAD = 10;
    const logicalW = 680;
    const [x0, y0, x1, y1] = board.b;
    const u = Math.min(38, (logicalW - 2 * PAD) / Math.max(0.5, x1 - x0));
    const logicalH = Math.max(96, Math.round((y1 - y0) * u + 2 * PAD));
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.aspectRatio = `${logicalW} / ${logicalH}`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ox = PAD - x0 * u;
    const oy = PAD - y0 * u;
    ctx.clearRect(0, 0, logicalW, logicalH);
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

    const gap = Math.max(2, u * 0.09);

    board.g.forEach((k, i) =>
      at(k, () => {
        const x = (k.x - k.rx) * u + gap / 2;
        const y = (k.y - k.ry) * u + gap / 2;
        const kw = k.w * u - gap;
        const kh = k.h * u - gap;
        const ch = charBySlot[i];
        const slot = board.so[i];
        const isHome = Boolean(slot && slot[0] === 1);
        const isIndexAnchor = Boolean(slot && slot[0] === 1 && (slot[1] === 3 || slot[1] === 6));
        const fColor = slot ? fingerPal[COLUMN_TO_FINGER[slot[1]]] : '#64748b';

        ctx.fillStyle = ch
          ? isHome
            ? `${fColor}28`
            : 'rgba(15,23,42,0.88)'
          : 'rgba(15,23,42,0.35)';
        ctx.strokeStyle = ch
          ? isHome
            ? `${fColor}aa`
            : `${fColor}55`
          : 'rgba(71,85,105,0.25)';
        ctx.lineWidth = isHome ? 1.5 : 1;

        rr(x, y, kw, kh, u * 0.14);
        ctx.fill();
        ctx.stroke();

        if (isIndexAnchor) {
          ctx.fillStyle = fColor;
          ctx.fillRect(x + kw * 0.3, y + kh - 3.5, kw * 0.4, 1.8);
        }

        if (ch) {
          ctx.fillStyle = isHome ? '#f8fafc' : 'rgba(226,232,240,0.78)';
          ctx.font = `700 ${Math.round(u * 0.39)}px "JetBrains Mono", monospace`;
          ctx.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2 + 0.5);
        }
      })
    );
  }, [board, charBySlot, fingerPal]);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group mt-4 block w-full rounded-lg border border-slate-800/90 bg-[#050811]/85 px-3 py-2.5 text-left transition-colors hover:border-cyan-500/45"
      title="Click to customize keyboard geometry or import a ZMK keymap"
    >
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
        <span>Active layout geometry · home row highlighted</span>
        <span className="font-medium text-cyan-400/90 transition-colors group-hover:text-cyan-300">
          Customize →
        </span>
      </div>
      <canvas
        ref={ref}
        className="block max-h-[155px] w-full object-contain"
        aria-label={`Preview of ${board.label} layout`}
      />
    </button>
  );
}
