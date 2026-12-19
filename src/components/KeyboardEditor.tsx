import { useEffect, useRef, useState } from 'react';
import { Upload, Undo2 } from 'lucide-react';
import { computeLayoutErgonomics } from '../analytics/diagnostics';
import { parseKeymapOrBoardJson } from '../data/boards';
import {
  COLUMN_TO_FINGER,
  FINGER_COLORS,
  FINGER_COLORS_CB,
  getCharAtBoardIndex,
  getCharMapForBoard,
  getLayoutIssue,
  getLayoutRows,
  LAYOUT_LABELS,
} from '../data/layouts';
import { COMMON_BIGRAMS } from '../data/vocabulary';
import type { CompiledBoard, LayoutId, PersistedConfig, RawBoardDef } from '../types/cortex';

interface KeyboardEditorProps {
  cfg: PersistedConfig;
  board: CompiledBoard;
  allBoards: CompiledBoard[];
  onBoardChange: (boardId: string) => void;
  onLayoutChange: (lay: LayoutId) => void;
  onCustomChange: (rows: string[], ex: Record<number, string>) => void;
  onAddBoard: (raw: RawBoardDef) => void;
  onNotify: (msg: string, tone: 'ok' | 'error') => void;
}

interface UndoEntry {
  lay: LayoutId;
  rows: string[];
  ex: Record<number, string>;
}

export function KeyboardEditor({
  cfg,
  board,
  allBoards,
  onBoardChange,
  onLayoutChange,
  onCustomChange,
  onAddBoard,
  onNotify,
}: KeyboardEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [showFingers, setShowFingers] = useState(true);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const dragRef = useRef<{
    s: number;
    x: number;
    y: number;
    sx: number;
    sy: number;
    moved: boolean;
  } | null>(null);
  const geomRef = useRef({ u: 1, ox: 0, oy: 0 });

  const ex = cfg.lay === 'custom' && cfg.ex ? cfg.ex[board.id] || {} : {};
  const issue = getLayoutIssue(board, cfg.lay, cfg.custom, ex);
  const fingerPal = cfg.cb ? FINGER_COLORS_CB : FINGER_COLORS;

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * c.width) / rect.width,
      y: ((e.clientY - rect.top) * c.height) / rect.height,
    };
  };

  const hitKey = (px: number, py: number): number | null => {
    const { u, ox, oy } = geomRef.current;
    for (let i = board.g.length - 1; i >= 0; i--) {
      const k = board.g[i];
      let X = (px - ox) / u;
      let Y = (py - oy) / u;
      if (k.r) {
        const a = (-k.r * Math.PI) / 180;
        const dx = X - k.rx;
        const dy = Y - k.ry;
        X = k.rx + dx * Math.cos(a) - dy * Math.sin(a);
        Y = k.ry + dx * Math.sin(a) + dy * Math.cos(a);
      }
      if (X >= k.x && X <= k.x + k.w && Y >= k.y && Y <= k.y + k.h) return i;
    }
    return null;
  };

  const swapKeys = (i: number, j: number) => {
    if (i === j) return;
    const chA = getCharAtBoardIndex(board, i, cfg.lay, cfg.custom, ex);
    const chB = getCharAtBoardIndex(board, j, cfg.lay, cfg.custom, ex);
    if (chA === '-' && chB === '-') return;

    const rows = getLayoutRows(cfg.lay, cfg.custom).map((r) =>
      [...r, ...Array(10).fill('-')].slice(0, 10)
    );
    const nextEx: Record<number, string> = { ...ex };

    setUndoStack((prev) =>
      [...prev.slice(-49), { lay: cfg.lay, rows: rows.map((r) => r.join('')), ex: { ...ex } }]
    );

    const put = (idx: number, ch: string) => {
      const sl = board.so[idx];
      if (sl) rows[sl[0]][sl[1]] = ch;
      else if (ch === '-') delete nextEx[idx];
      else nextEx[idx] = ch;
    };
    put(i, chB);
    put(j, chA);
    onCustomChange(rows.map((r) => r.join('')), nextEx);
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    if (last.lay === 'custom') onCustomChange(last.rows, last.ex);
    else onLayoutChange(last.lay);
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PAD = 24;
    const W = 1220;
    const [x0, y0, x1, y1] = board.b;
    const u = Math.min(76, (W - 2 * PAD) / Math.max(0.5, x1 - x0));
    const H = Math.max(220, Math.round((y1 - y0) * u + 2 * PAD));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    const ox = PAD - x0 * u;
    const oy = PAD - y0 * u;
    geomRef.current = { u, ox, oy };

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

    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(250,204,21,0.45)';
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

    const gap = Math.max(4, u * 0.09);
    const drag = dragRef.current && dragRef.current.moved ? dragRef.current : null;

    board.g.forEach((k, i) => {
      const slot = board.so[i];
      const ch = getCharAtBoardIndex(board, i, cfg.lay, cfg.custom, ex);
      const isAlpha = /[a-z]/.test(ch);
      const st = cfg.st[ch];
      const isLeft = k.hd === 'L';
      const fCol = slot ? fingerPal[COLUMN_TO_FINGER[slot[1]]] : '#64748b';

      at(k, () => {
        const x = (k.x - k.rx) * u + gap / 2;
        const y = (k.y - k.ry) * u + gap / 2;
        const kw = k.w * u - gap;
        const kh = k.h * u - gap;

        ctx.globalAlpha = drag && drag.s === i ? 0.3 : 1;

        if (!isAlpha) {
          ctx.fillStyle = slot ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.09)';
        } else if (showFingers && slot) {
          ctx.fillStyle = `${fCol}2a`;
        } else if (st && st.h + st.m >= 3) {
          const hue = Math.round((135 * st.h) / (st.h + st.m));
          ctx.fillStyle = `hsla(${hue}, 68%, 34%, 0.72)`;
        } else {
          ctx.fillStyle = isLeft
            ? cfg.cb
              ? 'rgba(63,169,255,0.22)'
              : 'rgba(34,211,238,0.22)'
            : cfg.cb
              ? 'rgba(255,176,0,0.22)'
              : 'rgba(251,113,133,0.22)';
        }

        rr(x, y, kw, kh, u * 0.14);
        ctx.fill();

        const isHighlighted = (drag && hover === i && drag.s !== i) || selected === i;
        ctx.lineWidth = isHighlighted ? 3.5 : 1.5;
        ctx.strokeStyle =
          selected === i
            ? '#ffffff'
            : isHighlighted
              ? '#facc15'
              : !isAlpha
                ? 'rgba(100,116,139,0.4)'
                : showFingers && slot
                  ? `${fCol}99`
                  : isLeft
                    ? cfg.cb
                      ? '#3fa9ff'
                      : '#06b6d4'
                    : cfg.cb
                      ? '#ffb000'
                      : '#e11d48';
        ctx.stroke();

        // Home-row tactile indicator
        if (slot && slot[0] === 1 && (slot[1] === 3 || slot[1] === 6)) {
          ctx.fillStyle = 'rgba(248,250,252,0.55)';
          ctx.fillRect(x + kw * 0.3, y + kh - 6, kw * 0.4, 2.5);
        }

        if (ch !== '-') {
          ctx.fillStyle = isAlpha ? '#f8fafc' : 'rgba(226,232,240,0.6)';
          ctx.font = `700 ${Math.round(u * 0.36)}px "JetBrains Mono", monospace`;
          ctx.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2 + 1);
        }
        ctx.globalAlpha = 1;
      });
    });

    if (drag) {
      const ch = getCharAtBoardIndex(board, drag.s, cfg.lay, cfg.custom, ex);
      const z = u * 0.86;
      ctx.save();
      ctx.fillStyle = 'rgba(7,11,20,0.94)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      rr(drag.x - z / 2, drag.y - z / 2, z, z, u * 0.16);
      ctx.fill();
      ctx.stroke();
      if (ch !== '-') {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 ${Math.round(u * 0.4)}px "JetBrains Mono", monospace`;
        ctx.fillText(ch.toUpperCase(), drag.x, drag.y + 1);
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    redraw();
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseKeymapOrBoardJson(String(reader.result || ''), cfg.boards);
      if (res.kind === 'error') {
        onNotify(res.message, 'error');
      } else if (res.kind === 'board') {
        onAddBoard(res.board);
        onNotify(`Loaded board geometry: ${res.label}`, 'ok');
      } else {
        setUndoStack([]);
        onBoardChange(res.boardId);
        onCustomChange(res.rows, {});
        onNotify(`Imported layer 0 keymap for ${res.label}`, 'ok');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={board.id}
          onChange={(e) => {
            setUndoStack([]);
            setSelected(null);
            onBoardChange(e.target.value);
          }}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
          aria-label="Keyboard shape"
        >
          {allBoards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>

        <select
          value={cfg.lay}
          onChange={(e) => onLayoutChange(e.target.value as LayoutId)}
          className="min-w-[160px] flex-1 rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
          aria-label="Letter layout"
        >
          <option value="qwerty">QWERTY</option>
          <option value="colemak">Colemak</option>
          <option value="colemak_dh">Colemak-DH</option>
          <option value="dvorak">Dvorak</option>
          {cfg.custom && <option value="custom">Custom layout</option>}
        </select>

        <button
          type="button"
          onClick={() => setShowFingers((v) => !v)}
          className={`whitespace-nowrap shrink-0 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
            showFingers
              ? 'border-cyan-400/70 bg-cyan-400/15 text-cyan-200'
              : 'border-slate-700 bg-[#0b1220] text-slate-300 hover:border-slate-500'
          }`}
        >
          {showFingers ? 'Finger Guide: On' : 'Finger Guide: Off'}
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={1220}
        height={320}
        className="block w-full touch-none rounded-xl border border-slate-800 bg-[#050811]"
        onPointerDown={(e) => {
          const p = getPt(e);
          const idx = hitKey(p.x, p.y);
          if (idx === null) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore pointer capture issues
          }
          dragRef.current = { s: idx, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
          setHover(null);
          redraw();
        }}
        onPointerMove={(e) => {
          const p = getPt(e);
          const d = dragRef.current;
          if (d) {
            const ch = getCharAtBoardIndex(board, d.s, cfg.lay, cfg.custom, ex);
            if (Math.hypot(p.x - d.sx, p.y - d.sy) > 10 && ch !== '-') d.moved = true;
            d.x = p.x;
            d.y = p.y;
            setHover(hitKey(p.x, p.y));
            redraw();
          } else {
            const idx = hitKey(p.x, p.y);
            const ch = idx !== null ? getCharAtBoardIndex(board, idx, cfg.lay, cfg.custom, ex) : '-';
            e.currentTarget.style.cursor = idx !== null && ch !== '-' ? 'grab' : 'default';
          }
        }}
        onPointerUp={(e) => {
          const d = dragRef.current;
          if (!d) return;
          dragRef.current = null;
          const p = getPt(e);
          const target = hitKey(p.x, p.y);
          setHover(null);
          if (d.moved) {
            setSelected(null);
            if (target !== null) swapKeys(d.s, target);
            else redraw();
          } else if (selected !== null) {
            const a = selected;
            setSelected(null);
            if (a !== d.s) swapKeys(a, d.s);
            else redraw();
          } else {
            const ch = getCharAtBoardIndex(board, d.s, cfg.lay, cfg.custom, ex);
            if (ch !== '-') setSelected(d.s);
            redraw();
          }
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setHover(null);
          redraw();
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <span>Drag a key onto another (or tap two keys) to remap. Letters on thumb or outer keys unlock from wave 4.</span>
        {issue && <span className="font-semibold text-rose-400">{issue}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={!undoStack.length}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0b1220] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo Move
        </button>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-dashed border-amber-400/60 bg-amber-400/5 px-4 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-400/15"
        >
          <Upload className="h-3.5 w-3.5" />
          Import ZMK or Board JSON
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleFile} />
      </div>

      {/* Physical-board layout ergonomics comparator */}
      <div className="border-t border-slate-800/80 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-200">
            Layout Ergonomics on {board.label}
          </h3>
          <span className="text-xs text-slate-400">
            Scored against {COMMON_BIGRAMS.length} common English bigrams · lower SFB &amp; scissor is smoother
          </span>
        </div>

        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-[#070b14]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-medium">Layout</th>
                <th className="px-3 py-2.5 font-medium">Same-Finger (SFB)</th>
                <th className="px-3 py-2.5 font-medium">Scissors</th>
                <th className="px-3 py-2.5 font-medium">L / R Split</th>
                <th className="px-3 py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {((cfg.custom ? ['qwerty', 'colemak', 'colemak_dh', 'dvorak', 'custom'] : ['qwerty', 'colemak', 'colemak_dh', 'dvorak']) as LayoutId[]).map((layId) => {
                const layEx = layId === 'custom' && cfg.ex ? cfg.ex[board.id] || {} : {};
                const stats = computeLayoutErgonomics(
                  board,
                  layId,
                  getCharMapForBoard(board, layId, cfg.custom, layEx),
                  COMMON_BIGRAMS
                );
                const isActive = cfg.lay === layId;
                return (
                  <tr key={layId} className={isActive ? 'bg-cyan-400/8 text-white' : 'text-slate-300'}>
                    <td className="px-3 py-2.5 font-semibold">
                      {LAYOUT_LABELS[layId]}
                      {isActive && <span className="ml-2 text-[11px] font-normal text-cyan-300">Active</span>}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-amber-300">{stats.sfbCount}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-200">{stats.scissorCount}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-400">
                      {stats.leftKeys} / {stats.rightKeys}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isActive ? (
                        <span className="text-[11px] text-slate-500">Selected</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onLayoutChange(layId)}
                          className="font-semibold text-cyan-400 transition-colors hover:text-cyan-300"
                        >
                          Use
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
