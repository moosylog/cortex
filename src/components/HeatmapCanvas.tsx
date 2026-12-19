import { useEffect, useRef } from 'react';
import type { CompiledBoard, KeyStats } from '../types/cortex';

interface HeatmapCanvasProps {
  board: CompiledBoard;
  charBySlot: Record<number, string>;
  data: Record<number, KeyStats>;
  minAttempts: number;
  className?: string;
}

export function HeatmapCanvas({
  board,
  charBySlot,
  data,
  minAttempts,
  className = '',
}: HeatmapCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PAD = 16;
    const W = 1000;
    const [x0, y0, x1, y1] = board.b;
    const u = Math.min(64, (W - 2 * PAD) / Math.max(0.5, x1 - x0));
    const H = Math.max(160, Math.round((y1 - y0) * u + 2 * PAD));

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

    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(250,204,21,0.28)';
    board.ad.forEach((a) =>
      at(a, () => {
        const x = (a.x - a.rx) * u;
        const y = (a.y - a.ry) * u;
        if (a.shape === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + (a.w * u) / 2, y + (a.h * u) / 2, (a.w * u) / 2, (a.h * u) / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          rr(x, y, a.w * u, a.h * u, u * 0.12);
          ctx.stroke();
        }
      })
    );
    ctx.setLineDash([]);

    const gap = Math.max(3, u * 0.09);
    let anyShown = false;

    board.g.forEach((k, i) =>
      at(k, () => {
        const x = (k.x - k.rx) * u + gap / 2;
        const y = (k.y - k.ry) * u + gap / 2;
        const kw = k.w * u - gap;
        const kh = k.h * u - gap;
        const rec = data[i];
        const total = rec ? rec.h + rec.m : 0;
        const ch = charBySlot[i];
        const valid = total >= minAttempts;

        if (valid) {
          anyShown = true;
          const errRate = rec.m / total;
          const hue = Math.round(145 * (1 - Math.min(1, errRate / 0.25)));
          ctx.fillStyle = `hsl(${hue}, 68%, 30%)`;
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.09)';
        }

        rr(x, y, kw, kh, u * 0.14);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = valid ? 'rgba(255,255,255,0.38)' : 'rgba(100,116,139,0.28)';
        ctx.stroke();

        if (ch) {
          ctx.fillStyle = valid ? '#f8fafc' : 'rgba(203,213,225,0.42)';
          ctx.font = `700 ${Math.round(u * 0.34)}px "JetBrains Mono", monospace`;
          ctx.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2 - (valid ? u * 0.09 : 0));
          if (valid) {
            ctx.font = `500 ${Math.round(u * 0.18)}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(248,250,252,0.85)';
            ctx.fillText(`${Math.round((100 * rec.m) / total)}%`, x + kw / 2, y + kh / 2 + u * 0.24);
          }
        }
      })
    );

    if (!anyShown) {
      ctx.fillStyle = 'rgba(7,11,20,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px "DM Sans", sans-serif';
      ctx.fillText('Not enough key attempts yet for this board', W / 2, H / 2);
    }
  }, [board, charBySlot, data, minAttempts]);

  return (
    <canvas
      ref={ref}
      width={1000}
      height={280}
      className={`block w-full rounded-lg bg-[#050811] ${className}`}
      aria-label={`Key accuracy heatmap for ${board.label}`}
    />
  );
}
