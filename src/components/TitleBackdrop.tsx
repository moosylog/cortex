import { useEffect, useRef } from 'react';

interface DemoTarget {
  side: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  code: string;
  color: string;
}

interface DemoBlast {
  side: 0 | 1;
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color: string;
}

interface DemoLaser {
  side: 0 | 1;
  x: number;
  y: number;
  color: string;
  life: number;
}

const DEMO_WORDS_L = ['star', 'fast', 'west', 'gate', 'wave', 'edge', 'gear', 'dart'];
const DEMO_WORDS_R = ['link', 'moon', 'port', 'jump', 'ion', 'orb', 'hum', 'sky'];

/**
 * Quiet, ambient dual-sky live animation rendered behind the setup menu so
 * players immediately experience CORTEX's split-hand defense aesthetic.
 * Respects reduced-motion settings by rendering a crisp static night horizon.
 */
export function TitleBackdrop({
  reducedMotion,
  colorBlind,
}: {
  reducedMotion: boolean;
  colorBlind: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal: [string, string] = colorBlind ? ['#3fa9ff', '#ffb000'] : ['#22d3ee', '#fb7185'];
    let rafId = 0;
    let last = performance.now();
    let spawnAccum = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    interface DemoArc {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      life: number;
      maxLife: number;
    }

    const targets: DemoTarget[] = [];
    const blasts: DemoBlast[] = [];
    const lasers: DemoLaser[] = [];
    const arcs: DemoArc[] = [];
    let elapsed = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawStaticFrame = (t = 0) => {
      ctx.clearRect(0, 0, width, height);
      const mid = width / 2;

      // Left subtle wash
      const gL = ctx.createRadialGradient(width * 0.2, height * 0.9, 10, width * 0.2, height * 0.9, width * 0.45);
      gL.addColorStop(0, `${pal[0]}2b`);
      gL.addColorStop(1, 'rgba(7,11,20,0)');
      ctx.fillStyle = gL;
      ctx.fillRect(0, 0, width, height);

      // Right subtle wash
      const gR = ctx.createRadialGradient(width * 0.8, height * 0.9, 10, width * 0.8, height * 0.9, width * 0.45);
      gR.addColorStop(0, `${pal[1]}26`);
      gR.addColorStop(1, 'rgba(7,11,20,0)');
      ctx.fillStyle = gR;
      ctx.fillRect(0, 0, width, height);

      // Subtle drifting aurora ribbon across the upper sky
      if (t > 0) {
        const ax = mid + Math.sin(t * 0.28) * (width * 0.18);
        const aurora = ctx.createRadialGradient(ax, height * 0.18, 20, ax, height * 0.18, width * 0.5);
        aurora.addColorStop(0, 'rgba(192,132,252,0.09)');
        aurora.addColorStop(0.55, `${pal[0]}0b`);
        aurora.addColorStop(1, 'rgba(7,11,20,0)');
        ctx.fillStyle = aurora;
        ctx.fillRect(0, 0, width, height * 0.65);
      }

      // Subtle split radar grid
      ctx.strokeStyle = 'rgba(148,163,184,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x += 64) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y < height; y += 64) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Center seam divider with soft pulse
      ctx.strokeStyle = t > 0 ? `rgba(148,163,184,${0.1 + 0.04 * Math.sin(t * 1.4)})` : 'rgba(148,163,184,0.1)';
      ctx.beginPath();
      ctx.moveTo(mid, 0);
      ctx.lineTo(mid, height);
      ctx.stroke();
    };

    if (reducedMotion) {
      drawStaticFrame(0);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const spawnOne = (side: 0 | 1) => {
      const halfW = width / 2;
      const offsetX = side === 0 ? 0 : halfW;
      const x = offsetX + halfW * (0.14 + Math.random() * 0.72);
      const words = side === 0 ? DEMO_WORDS_L : DEMO_WORDS_R;
      const roll = Math.random();
      const color = roll < 0.12 ? '#34d399' : roll < 0.3 ? '#facc15' : pal[side];
      targets.push({
        side,
        x,
        y: -24,
        vx: (Math.random() - 0.5) * 20,
        vy: 42 + Math.random() * 30,
        code: words[Math.floor(Math.random() * words.length)],
        color,
      });
    };

    // Seed initial targets so frame 1 already feels alive
    spawnOne(0);
    spawnOne(1);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      drawStaticFrame(elapsed);

      spawnAccum += dt;
      if (spawnAccum >= 0.85 && targets.length < 10) {
        spawnAccum = 0;
        spawnOne(Math.random() < 0.5 ? 0 : 1);
      }

      const halfW = width / 2;
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        t.x += t.vx * dt;
        t.y += t.vy * dt;

        // Auto-intercept partway down the sky with crisp laser + blast ring
        if (t.y > height * (0.36 + (i % 3) * 0.15)) {
          lasers.push({ side: t.side, x: t.x, y: t.y, color: t.color, life: 0.24 });
          blasts.push({ side: t.side, x: t.x, y: t.y, r: 4, maxR: 60 + Math.random() * 26, life: 0.75, color: t.color });
          // Fire a cross-sky plasma arc whenever a gold LINK pod or emerald pod pops
          if (t.color === '#facc15' || t.color === '#34d399') {
            const partner = targets.find((o) => o.side !== t.side);
            arcs.push({
              x1: t.x,
              y1: t.y,
              x2: partner ? partner.x : t.side === 0 ? halfW * 1.45 : halfW * 0.55,
              y2: partner ? partner.y : t.y * 0.88 + 20,
              color: t.color,
              life: 0.55,
              maxLife: 0.55,
            });
          }
          targets.splice(i, 1);
          continue;
        }

        // Trajectory comet plume
        ctx.save();
        const trailGrad = ctx.createLinearGradient(t.x - t.vx * 2.2, Math.max(0, t.y - t.vy * 2.2), t.x, t.y);
        trailGrad.addColorStop(0, 'rgba(0,0,0,0)');
        trailGrad.addColorStop(1, t.color);
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(t.x - t.vx * 2.2, Math.max(0, t.y - t.vy * 2.2));
        ctx.lineTo(t.x, t.y);
        ctx.stroke();

        // Subtle pod label
        ctx.globalAlpha = 0.48;
        ctx.font = '600 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = t.color;
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(t.x - 26, t.y - 12, 52, 24);
        ctx.fillText(t.code.toUpperCase(), t.x, t.y + 0.5);
        ctx.restore();
      }

      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i];
        a.life -= dt;
        if (a.life <= 0) {
          arcs.splice(i, 1);
          continue;
        }
        const alpha = (a.life / a.maxLife) * 0.42;
        const cx = (a.x1 + a.x2) / 2;
        const cy = Math.min(a.y1, a.y2) - 48;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        ctx.quadraticCurveTo(cx, cy, a.x2, a.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = lasers.length - 1; i >= 0; i--) {
        const l = lasers[i];
        l.life -= dt;
        if (l.life <= 0) {
          lasers.splice(i, 1);
          continue;
        }
        const tx = l.side === 0 ? halfW * 0.5 : halfW * 1.5;
        ctx.save();
        ctx.globalAlpha = (l.life / 0.24) * 0.48;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx, height - 16);
        ctx.lineTo(l.x, l.y);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.life -= dt;
        if (b.life <= 0) {
          blasts.splice(i, 1);
          continue;
        }
        const prog = 1 - b.life / 0.75;
        b.r = b.maxR * Math.sin(prog * Math.PI * 0.75);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - prog) * 0.4);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion, colorBlind]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-80"
    />
  );
}
