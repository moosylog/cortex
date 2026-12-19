import { CITY_ANCHORS, CortexSimulation, PLAYFIELD_H, PLAYFIELD_W } from '../engine/simulation';
import type { HandSide, Warhead } from '../types/cortex';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  depth: number;
}

const STARS: Star[] = Array.from({ length: 48 }, (_, i) => ({
  x: ((i * 73 + 19) % 100) / 100,
  y: ((i * 41 + 11) % 88) / 100,
  r: i % 5 === 0 ? 1.8 : 1.1,
  phase: i * 1.4,
  speed: 0.4 + (i % 3) * 0.25,
  depth: 0.35 + (i % 4) * 0.18,
}));

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/**
 * High-craft 2D Tactical Night-Horizon renderer.
 * Avoids per-frame shadowBlur spikes and uncached gradients by using layered
 * crisp geometric silhouettes, pre-computed starfields, and cached glow stamps.
 */
export class CockpitRenderer {
  private glowCache = new Map<string, HTMLCanvasElement>();

  private getGlowStamp(color: string): HTMLCanvasElement {
    const existing = this.glowCache.get(color);
    if (existing) return existing;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    const rgb = hexToRgb(color);
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(255,255,255,0.65)`);
    grad.addColorStop(0.28, `rgba(${rgb},0.38)`);
    grad.addColorStop(0.68, `rgba(${rgb},0.1)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this.glowCache.set(color, c);
    return c;
  }

  resizeCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): {
    w0: number;
    h0: number;
    dpr: number;
    scale: number;
  } | null {
    const parent = canvas.parentElement;
    if (!parent) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w0 = parent.clientWidth;
    const h0 = parent.clientHeight;
    if (w0 <= 0 || h0 <= 0) return null;

    const targetW = Math.max(1, Math.round(w0 * dpr));
    const targetH = Math.max(1, Math.round(h0 * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const scale = Math.min(w0 / PLAYFIELD_W, h0 / PLAYFIELD_H);
    ctx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      (dpr * (w0 - PLAYFIELD_W * scale)) / 2,
      (dpr * (h0 - PLAYFIELD_H * scale)) / 2
    );
    return { w0, h0, dpr, scale };
  }

  render(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    sim: CortexSimulation,
    hand: HandSide,
    reducedMotion: boolean
  ): void {
    const metrics = this.resizeCanvas(canvas, ctx);
    if (!metrics) return;
    const { w0, h0, dpr, scale } = metrics;

    // Clear and paint full atmospheric backdrop outside the playfield so wide monitors have zero dead black voids or ghosting
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w0, h0);
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, w0, h0);
    const pal = sim.getPalette();
    const accent = pal[hand];
    const accentRgb = hexToRgb(accent);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h0);
    bgGrad.addColorStop(0, '#050811');
    bgGrad.addColorStop(0.68, '#0a1222');
    bgGrad.addColorStop(1, `rgba(${accentRgb},0.11)`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w0, h0);
    ctx.restore();

    // Re-apply centered virtual coordinate transform
    ctx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      (dpr * (w0 - PLAYFIELD_W * scale)) / 2,
      (dpr * (h0 - PLAYFIELD_H * scale)) / 2
    );

    const w = PLAYFIELD_W;
    const H = PLAYFIELD_H;
    const t = sim.time;
    const od = sim.overdrive;
    const skyRgb = od ? '192,132,252' : accentRgb;

    // Distant glowing planet rim curving gently across the upper night sky
    ctx.save();
    ctx.strokeStyle = `rgba(${skyRgb},${od ? '0.24' : '0.12'})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, H + 460, 760, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
    ctx.restore();

    // Flowing aurora ribbons (shifting electric violet/gold during Overdrive 2x)
    if (!reducedMotion) {
      ctx.save();
      for (let band = 0; band < 2; band++) {
        const yBase = 110 + band * 78;
        const grad = ctx.createLinearGradient(0, yBase - 40, 0, yBase + 48);
        const col = od ? (band === 0 ? '192,132,252' : '250,204,21') : skyRgb;
        grad.addColorStop(0, `rgba(${col},0)`);
        grad.addColorStop(0.5, `rgba(${col},${od ? '0.11' : '0.055'})`);
        grad.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, yBase + 44);
        for (let x = 0; x <= w; x += 40) {
          const wave = Math.sin(x * 0.011 + t * (od ? 1.5 : 0.7) + band * 2.1 + hand * 1.4) * 24;
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(w, yBase + 44);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Rotating translucent orbital radar sweep anchored at the turret
    if (!reducedMotion) {
      const sweepAng = -Math.PI + ((t * (od ? 1.25 : 0.65) + hand * 1.1) % Math.PI);
      const sweepR = H - 30;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w / 2, H - 34);
      ctx.arc(w / 2, H - 34, sweepR, sweepAng - 0.16, sweepAng);
      ctx.closePath();
      ctx.fillStyle = `rgba(${skyRgb},${od ? '0.08' : '0.038'})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${skyRgb},${od ? '0.26' : '0.12'})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, H - 34);
      ctx.lineTo(w / 2 + Math.cos(sweepAng) * sweepR, H - 34 + Math.sin(sweepAng) * sweepR);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle radar elevation grid
    ctx.strokeStyle = `rgba(${skyRgb},${od ? '0.09' : '0.055'})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 60) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H - 34);
    }
    for (let y = 0; y < H - 34; y += 65) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Electric guide rails (inner seam glows bright purple/gold in Overdrive!)
    ctx.strokeStyle = od ? 'rgba(192,132,252,0.52)' : `rgba(${accentRgb},0.22)`;
    ctx.lineWidth = od ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(hand === 1 ? 1 : 0, 0);
    ctx.lineTo(hand === 1 ? 1 : 0, H);
    ctx.moveTo(hand === 0 ? w - 1 : w, 0);
    ctx.lineTo(hand === 0 ? w - 1 : w, H);
    ctx.stroke();

    // Parallax starfield — stretches into kinetic warp streaks during Overdrive 2x!
    for (const s of STARS) {
      const speedMult = od ? 34 : 7;
      const sy = reducedMotion ? s.y * (H - 70) : ((s.y * (H - 70) + t * speedMult * s.speed) % (H - 70));
      const alpha = reducedMotion ? 0.35 : 0.25 + 0.32 * Math.sin(t * 2.2 + s.phase);
      ctx.fillStyle = od ? `rgba(233,213,255,${alpha.toFixed(2)})` : `rgba(203,225,255,${alpha.toFixed(2)})`;
      if (od && !reducedMotion) {
        ctx.fillRect(s.x * w, sy, s.r, 10 + s.speed * 14);
      } else {
        ctx.fillRect(s.x * w, sy, s.r, s.r);
      }
    }

    // Subtle diegetic OVERDRIVE 2x watermark behind active play
    if (od && !sim.isTut) {
      ctx.save();
      ctx.font = '800 54px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(192,132,252,${reducedMotion ? '0.1' : (0.09 + 0.05 * Math.sin(t * 6)).toFixed(3)})`;
      ctx.fillText('OVERDRIVE 2×', w / 2, H * 0.44);
      ctx.restore();
    }

    // Distant mountain range silhouette for real horizon depth
    ctx.fillStyle = '#091121';
    ctx.beginPath();
    ctx.moveTo(0, H - 34);
    const peaks: Array<[number, number]> =
      hand === 0
        ? [[0, 38], [75, 76], [150, 48], [235, 92], [320, 56], [410, 84], [495, 50], [560, 70], [600, 42]]
        : [[0, 46], [68, 82], [160, 52], [250, 88], [335, 54], [425, 94], [510, 48], [575, 68], [600, 36]];
    peaks.forEach(([px, ph]) => ctx.lineTo(px, H - 34 - ph));
    ctx.lineTo(w, H - 34);
    ctx.closePath();
    ctx.fill();

    // Danger edge tension pulse when any warhead nears the skyline
    const maxThreatP = sim.warheads[hand].reduce((m, e) => Math.max(m, e.p), 0);
    if (maxThreatP > 0.76) {
      const intensity = Math.min(1, (maxThreatP - 0.76) / 0.24);
      const pulse = reducedMotion ? 0.65 : 0.55 + 0.45 * Math.sin(t * 14);
      const dangerGrad = ctx.createLinearGradient(0, H - 180, 0, H - 32);
      dangerGrad.addColorStop(0, 'rgba(251,113,133,0)');
      dangerGrad.addColorStop(1, `rgba(251,113,133,${(0.24 * intensity * pulse).toFixed(3)})`);
      ctx.fillStyle = dangerGrad;
      ctx.fillRect(0, H - 180, w, 148);
    }

    // Subtle horizon glow band behind the skyline (intensifies with alternation & Overdrive)
    const altBoost = od ? 0.16 : Math.min(0.14, sim.alt * 0.012);
    const horizon = ctx.createLinearGradient(0, H - 150, 0, H - 32);
    horizon.addColorStop(0, 'rgba(0,0,0,0)');
    horizon.addColorStop(1, `rgba(${skyRgb},${(0.14 + altBoost).toFixed(3)})`);
    ctx.fillStyle = horizon;
    ctx.fillRect(0, H - 150, w, 118);

    // Impact edge flash on fresh warhead detonation
    if (sim.impactFlash[hand] > 0.02 && !reducedMotion) {
      ctx.fillStyle = `rgba(${skyRgb},${(sim.impactFlash[hand] * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, w, H);
    }

    // Ground ridge & city skyline
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, H - 34, w, 34);
    ctx.strokeStyle = `rgba(${skyRgb},${od ? '0.78' : '0.48'})`;
    ctx.lineWidth = od ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, H - 34);
    ctx.lineTo(w, H - 34);
    ctx.stroke();

    // Draw cities with architectural silhouettes & subtle dome arcs
    const threatened = new Set<number>();
    sim.warheads[hand].forEach((e) => {
      if (e.p > 0.58) threatened.add(e.ti);
    });

    CITY_ANCHORS.forEach((cx, i) => {
      const x = cx * w;
      const alive = sim.cities[hand][i] === 1;
      if (alive) {
        const isAlert = threatened.has(i);
        // Shield dome
        ctx.strokeStyle = isAlert
          ? `rgba(251,113,133,${0.4 + 0.35 * Math.sin(t * 12)})`
          : `rgba(${accentRgb},0.28)`;
        ctx.lineWidth = isAlert ? 2 : 1.25;
        ctx.beginPath();
        ctx.arc(x, H - 34, 34, Math.PI, 0);
        ctx.stroke();

        // City towers
        ctx.fillStyle = '#18263d';
        const towers: Array<[number, number, number]> = [
          [-22, 16, 10],
          [-11, 29, 11],
          [1, 22, 10],
          [12, 14, 10],
        ];
        towers.forEach(([dx, ht, tw]) => {
          ctx.fillRect(x + dx, H - 34 - ht, tw, ht);
          // Tiny lit windows
          ctx.fillStyle = isAlert ? '#fb7185' : accent;
          for (let wy = H - 34 - ht + 4; wy < H - 38; wy += 6) {
            ctx.fillRect(x + dx + 2, wy, 2.2, 2.2);
            if (tw > 10) ctx.fillRect(x + dx + 6, wy, 2.2, 2.2);
          }
          ctx.fillStyle = '#18263d';
        });

        if (isAlert) {
          ctx.fillStyle = '#fb7185';
          ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 15);
          ctx.beginPath();
          ctx.moveTo(x - 6, H - 78);
          ctx.lineTo(x + 6, H - 78);
          ctx.lineTo(x, H - 68);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else {
        // Collapsed rubble silhouette
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(x - 24, H - 34);
        ctx.lineTo(x - 12, H - 41);
        ctx.lineTo(x - 2, H - 37);
        ctx.lineTo(x + 9, H - 42);
        ctx.lineTo(x + 24, H - 34);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Twin interceptor turret at bottom center with recoil & alternation glow
    const recoilOffset = sim.recoil[hand] * 6;
    const altGlow = Math.min(1, sim.alt / 10);
    ctx.save();
    ctx.translate(w / 2, H - 34 + recoilOffset * 0.4);
    if (altGlow > 0.25) {
      const stamp = this.getGlowStamp(altGlow >= 0.8 ? '#c084fc' : accent);
      ctx.globalAlpha = 0.25 * altGlow;
      ctx.drawImage(stamp, -42, -46, 84, 84);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-10, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = altGlow >= 0.8 ? '#e9d5ff' : accent;
    ctx.fillRect(-3, -24 + recoilOffset, 6, 12);
    // Crisp muzzle flash while recoil is hot
    if (sim.recoil[hand] > 0.55 && !reducedMotion) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = (sim.recoil[hand] - 0.55) * 2;
      ctx.beginPath();
      ctx.arc(0, -26 + recoilOffset, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Laser tracer beams (punchier Overdrive beam core + halo)
    sim.lasers[hand].forEach((lz) => {
      const a = Math.max(0, lz.l / 0.14);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (od ? 3.8 : 2.8) * a;
      ctx.beginPath();
      ctx.moveTo(lz.x1, lz.y1);
      ctx.lineTo(lz.x2, lz.y2);
      ctx.stroke();
      ctx.strokeStyle = od ? '#c084fc' : lz.c;
      ctx.lineWidth = (od ? 10 : 7) * a;
      ctx.globalAlpha = a * 0.45;
      ctx.stroke();
      ctx.restore();
    });

    // Blasts using cached radial glow stamps + white-hot core flash + outer shockwave ring
    sim.blasts[hand].forEach((b) => {
      const tNorm = Math.min(1, b.t / 1.05);
      const progress = Math.sin(Math.PI * tNorm);
      const rad = Math.max(0, b.max * progress);
      const color = b.bad ? '#fb7185' : b.pu ? '#c084fc' : od ? '#e879f9' : accent;
      const stamp = this.getGlowStamp(color);
      if (rad > 1) {
        ctx.save();
        ctx.globalAlpha = b.pu ? 0.55 : 0.9;
        ctx.drawImage(stamp, b.x - rad, b.y - rad, rad * 2, rad * 2);
        if (!reducedMotion && tNorm < 0.22) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = (1 - tNorm / 0.22) * 0.72;
          ctx.beginPath();
          ctx.arc(b.x, b.y, rad * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = Math.max(0, 0.9 * (1 - tNorm));
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        if (!b.bad && !reducedMotion && tNorm < 0.65) {
          ctx.globalAlpha = Math.max(0, 0.48 * (1 - tNorm / 0.65));
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.max * (0.28 + tNorm * 1.25), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    // Lock-on blast radius ring, targeting line & pre-fire cluster telegraph
    const locked = sim.locks[hand];
    const blastRad = sim.getBlastRadius();
    if (locked) {
      const [lx, ly] = sim.getWarheadPos(locked);
      const caughtCount = sim.warheads[hand].filter((q) => {
        if (q === locked) return false;
        const [qx, qy] = sim.getWarheadPos(q);
        return Math.hypot(qx - lx, qy - ly) < blastRad + 12;
      }).length;

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(w / 2, H - 46);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      ctx.strokeStyle = caughtCount >= 2 ? 'rgba(250,204,21,0.88)' : caughtCount === 1 ? 'rgba(250,204,21,0.62)' : 'rgba(250,204,21,0.38)';
      ctx.lineWidth = caughtCount >= 2 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, blastRad, 0, Math.PI * 2);
      ctx.stroke();

      if (caughtCount >= 2) {
        ctx.fillStyle = 'rgba(250,204,21,0.08)';
        ctx.fill();
      }

      if (caughtCount >= 1) {
        ctx.setLineDash([]);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#facc15';
        ctx.fillText(
          caughtCount >= 2 ? `CLUSTER ×${caughtCount} READY` : `+1 IN BLAST`,
          lx,
          ly - blastRad - 6
        );
      }
      ctx.restore();
    }

    // Warheads sorted so lowest threat & locked targets always draw on top with zero occlusion
    const orderedWarheads = sim.warheads[hand].slice().sort((a, b) => {
      const aLock = a === locked ? 1 : 0;
      const bLock = b === locked ? 1 : 0;
      if (aLock !== bLock) return aLock - bLock;
      return a.p - b.p;
    });

    orderedWarheads.forEach((e) => {
      const [x, y] = sim.getWarheadPos(e);
      const isLocked = locked === e;
      const inBlastRange =
        locked &&
        locked !== e &&
        (() => {
          const [lx, ly] = sim.getWarheadPos(locked);
          return Math.hypot(x - lx, y - ly) < blastRad + 12;
        })();

      let color = accent;
      if (e.kind === 'r') color = '#34d399';
      if (e.kind === 'm' || e.kind === 's') color = '#c084fc';
      if (e.kind === 'd') color = '#fb7185';
      if (e.kind === 'b') color = '#fb923c';
      if (e.pair) color = '#facc15';
      if (e.fuse != null) color = !reducedMotion && Math.sin(t * 20) > 0 ? '#ffffff' : '#fb7185';

      // Pre-impact city sightline for urgent warheads so players triage angled drops cleanly
      if (e.p > 0.45 && !e.go && sim.cities[hand][e.ti] === 1) {
        const urgency = Math.min(1, (e.p - 0.45) / 0.45);
        ctx.save();
        ctx.strokeStyle = e.p > 0.72 ? '#fb7185' : color;
        ctx.globalAlpha = 0.14 + urgency * 0.24;
        ctx.lineWidth = e.p > 0.72 ? 1.5 : 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(x, y + 18);
        ctx.lineTo(e.tx * w, H - 34);
        ctx.stroke();
        ctx.restore();
      }

      // Blazing comet exhaust plume trailing behind falling drop pods
      const dx = x - e.x0 * w;
      const dy = y - e.y0;
      const dist = Math.hypot(dx, dy);
      if (dist > 8 && !e.go) {
        const plumeLen = Math.min(dist, e.kind === 'd' ? 96 : 64);
        const nx = dx / dist;
        const ny = dy / dist;
        const tailX = x - nx * plumeLen;
        const tailY = y - ny * plumeLen;
        const trailGrad = ctx.createLinearGradient(tailX, tailY, x, y);
        trailGrad.addColorStop(0, 'rgba(0,0,0,0)');
        trailGrad.addColorStop(0.7, color);
        trailGrad.addColorStop(1, '#ffffff');
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = e.kind === 'd' ? 6 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.stroke();
        // Faint upper orbital entry line
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(e.x0 * w, e.y0);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        ctx.restore();
      }

      // Cached ambient halo behind every falling pod so skies radiate energy
      if (!e.go) {
        const halo = this.getGlowStamp(color);
        const hs = e.kind === 'r' ? 102 : e.kind === 'd' ? 84 : 72;
        ctx.save();
        ctx.globalAlpha = e.kind === 'r' ? 0.55 : isLocked ? 0.52 : 0.28;
        ctx.drawImage(halo, x - hs / 2, y - hs / 2, hs, hs);
        ctx.restore();
      }

      // LINK tether indicator pointing across the screen divide
      if (e.pair) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(hand === 0 ? w : 0, y);
        ctx.stroke();
        ctx.restore();
      }

      this.drawWarheadPod(ctx, e, x, y, color, isLocked, Boolean(inBlastRange), t, reducedMotion);
    });

    // Mothership across both skies
    if (sim.boss) {
      const b = sim.boss;
      const by = 76 + b.p * (H - 220);
      const len = b.w.length;
      const cw = Math.min(44, (w - 48) / len);
      const x0 = w / 2 - (len * cw) / 2;

      ctx.save();
      // Heavy hull silhouette
      ctx.fillStyle = 'rgba(15,23,42,0.95)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0 - 22, by);
      ctx.lineTo(x0 - 6, by - 36);
      ctx.lineTo(x0 + len * cw + 6, by - 36);
      ctx.lineTo(x0 + len * cw + 22, by);
      ctx.lineTo(x0 + len * cw + 6, by + 36);
      ctx.lineTo(x0 - 6, by + 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Engine bar underneath
      ctx.fillStyle = 'rgba(250,204,21,0.22)';
      ctx.fillRect(x0, by - 30, (len * cw) * (1 - b.p), 3);

      ctx.font = '700 30px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const handMap = sim.getHandByChar();
      for (let i = 0; i < len; i++) {
        const ch = b.w[i];
        const mine = handMap[ch] === hand;
        const cx = x0 + (i + 0.5) * cw;
        const isCurrent = i === b.i;
        ctx.fillStyle = i < b.i ? '#34d399' : isCurrent && mine ? '#ffffff' : mine ? accent : '#475569';
        ctx.fillText(ch.toUpperCase(), cx, by + 2);
        if (isCurrent && mine) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(cx - cw * 0.36, by + 20, cw * 0.72, 4);
        }
      }
      ctx.restore();
    }

    // Particles
    sim.particles[hand].forEach((p) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.l * 1.8));
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    });
    ctx.globalAlpha = 1;

    // Floating combat labels
    ctx.font = '700 17px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    sim.floats[hand].forEach((f) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.l * 1.3));
      ctx.fillStyle = f.c;
      ctx.fillText(f.s, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // SYNC meter embedded cleanly along the bottom ridge
    if (!sim.isTut) {
      const bw = w * 0.42;
      const bx = (w - bw) / 2;
      const by = H - 18;
      const ready = sim.sync >= 100;
      ctx.fillStyle = 'rgba(192,132,252,0.16)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = ready && !reducedMotion && Math.sin(t * 10) > 0 ? '#ffffff' : '#c084fc';
      ctx.fillRect(bx, by, (bw * sim.sync) / 100, 5);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = ready ? '#f8fafc' : '#a78bfa';
      ctx.fillText(ready ? 'SYNC READY · SPACE' : `SYNC ${Math.round(sim.sync)}%`, w / 2, by - 7);
    }

    // Jammed visual lock overlay with shrinking recovery timer bar
    if (sim.jam[hand] > 0) {
      const jamRatio = Math.max(0, Math.min(1, sim.jam[hand] / sim.getJamDuration()));
      ctx.fillStyle = 'rgba(251,113,133,0.16)';
      ctx.fillRect(0, 0, w, H);
      ctx.strokeStyle = 'rgba(251,113,133,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, H - 4);
      ctx.fillStyle = '#fb7185';
      ctx.font = '700 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`JAMMED ${sim.jam[hand].toFixed(1)}s`, w / 2, H / 2 - 8);
      const jw = 180;
      const jx = (w - jw) / 2;
      const jy = H / 2 + 12;
      ctx.fillStyle = 'rgba(251,113,133,0.22)';
      ctx.fillRect(jx, jy, jw, 5);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(jx, jy, jw * jamRatio, 5);
    }
  }

  private drawWarheadPod(
    ctx: CanvasRenderingContext2D,
    e: Warhead,
    x: number,
    y: number,
    color: string,
    isLocked: boolean,
    inBlastRange: boolean,
    t: number,
    reducedMotion: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);

    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(e.code.toUpperCase()).width;
    const padX = 14;
    const halfW = textW / 2 + padX;
    const halfH = 20;

    const strokeColor = isLocked ? '#ffffff' : inBlastRange ? '#facc15' : color;
    const strokeW = isLocked || inBlastRange ? 2.8 : 1.75;

    ctx.fillStyle = 'rgba(7,11,20,0.92)';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeW;

    // Distinct geometric silhouettes per warhead type!
    ctx.beginPath();
    if (e.kind === 'r') {
      // REPAIR: glowing emerald beacon diamond with double pulse ring
      ctx.arc(0, 0, Math.max(halfW, halfH) + 3, 0, Math.PI * 2);
    } else if (e.kind === 'd') {
      // DART: sharp downward interceptor diamond
      ctx.moveTo(0, -halfH - 6);
      ctx.lineTo(halfW + 6, -4);
      ctx.lineTo(0, halfH + 8);
      ctx.lineTo(-halfW - 6, -4);
      ctx.closePath();
    } else if (e.kind === 'm') {
      // MIRV: octagonal tri-pod carrier
      ctx.moveTo(-halfW + 8, -halfH - 2);
      ctx.lineTo(halfW - 8, -halfH - 2);
      ctx.lineTo(halfW + 6, -6);
      ctx.lineTo(halfW + 6, 6);
      ctx.lineTo(halfW - 8, halfH + 2);
      ctx.lineTo(-halfW + 8, halfH + 2);
      ctx.lineTo(-halfW - 6, 6);
      ctx.lineTo(-halfW - 6, -6);
      ctx.closePath();
    } else if (e.kind === 'b') {
      // DRILL: chamfered chevron armor pod
      ctx.moveTo(-halfW - 6, -halfH);
      ctx.lineTo(halfW + 6, -halfH);
      ctx.lineTo(halfW + 2, halfH);
      ctx.lineTo(0, halfH + 6);
      ctx.lineTo(-halfW - 2, halfH);
      ctx.closePath();
    } else if (e.pair) {
      // LINK: hexagonal crystal beacon
      ctx.moveTo(-halfW + 4, -halfH - 2);
      ctx.lineTo(halfW - 4, -halfH - 2);
      ctx.lineTo(halfW + 8, 0);
      ctx.lineTo(halfW - 4, halfH + 2);
      ctx.lineTo(-halfW + 4, halfH + 2);
      ctx.lineTo(-halfW - 8, 0);
      ctx.closePath();
    } else {
      // Standard ballistic rounded capsule
      if (ctx.roundRect) {
        ctx.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, 8);
      } else {
        ctx.rect(-halfW, -halfH, halfW * 2, halfH * 2);
      }
    }
    ctx.fill();
    ctx.stroke();

    // Subtle pulsing outer beacon ring for REPAIR pods
    if (e.kind === 'r' && !reducedMotion) {
      ctx.strokeStyle = 'rgba(52,211,153,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(halfW, halfH) + 8 + Math.sin(t * 7) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle tutorial ring cue
    if (e.go) {
      const pulse = reducedMotion ? 0 : Math.sin(t * 6) * 4;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Letters rendered with clear color progress
    ctx.textAlign = 'left';
    let ox = -textW / 2;
    for (let i = 0; i < e.code.length; i++) {
      const ch = e.code[i].toUpperCase();
      ctx.fillStyle = i < e.typed ? '#34d399' : i === e.typed ? '#ffffff' : color;
      ctx.fillText(ch, ox, 1);
      ox += ctx.measureText(ch).width;
    }

    // Compact type label above pod
    const tag =
      e.fuse != null
        ? `LINK ${e.fuse.toFixed(1)}s`
        : e.pair
          ? 'LINK'
          : e.kind === 'r'
            ? 'REPAIR'
            : e.kind === 'm'
              ? 'MIRV'
              : e.kind === 'd'
                ? 'DART'
                : e.kind === 'b'
                  ? e.cl || 'DRILL'
                  : inBlastRange
                    ? 'CHAIN'
                    : '';
    if (tag) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = inBlastRange && !e.pair && !e.kind ? '#facc15' : color;
      ctx.fillText(tag, 0, -halfH - 10);
    }

    ctx.restore();
  }
}
