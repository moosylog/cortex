import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildBigramChips,
  buildCoachInsight,
  buildConfusionPairs,
  buildNextRankGoal,
  buildWeakFingerDrills,
  computeChampionshipGrade,
  computeFingerStats,
  computeLayoutErgonomics,
  computeLearningTrend,
  computeRunErgonomics,
  filterLeaderboard,
} from '../src/analytics/diagnostics';
import { COMMON_BIGRAMS } from '../src/data/vocabulary';
import { CortexAudio } from '../src/audio/synth';
import {
  getAllBoards,
  GRID_BOARD,
  parseKeymapOrBoardJson,
  resolveBoard,
  resolveBoardQueryParam,
} from '../src/data/boards';
import {
  classifyBigram,
  getCharMapForBoard,
  getLayoutIssue,
} from '../src/data/layouts';
import {
  buildErgonomicDrillTargets,
  evaluateLessonStars,
  mergeLessonProgress,
  TRAINING_TRACKS,
} from '../src/data/lessons';
import {
  buildChallengeCode,
  createSeededRng,
  hashFnv1a,
  parseSeedInput,
} from '../src/engine/rng';
import { CortexSimulation, PLAYFIELD_H, PLAYFIELD_W } from '../src/engine/simulation';
import { CockpitRenderer } from '../src/render/cockpitRenderer';
import { createDefaultConfig } from '../src/storage/persistence';
import type { HudSnapshot, RunReport } from '../src/types/cortex';

// Minimal headless window shim for Node test runner
if (typeof globalThis.window === 'undefined') {
  (globalThis as unknown as Record<string, unknown>).window = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
}

describe('Deterministic RNG & Challenge Codes', () => {
  it('produces identical float sequences for the same seed', () => {
    const a = createSeededRng('WORLD-CHAMP-2026');
    const b = createSeededRng('WORLD-CHAMP-2026');
    const seqA = Array.from({ length: 12 }, () => a());
    const seqB = Array.from({ length: 12 }, () => b());
    assert.deepEqual(seqA, seqB);
    assert.ok(seqA.every((n) => n >= 0 && n < 1));
  });

  it('produces distinct sequences for different seeds', () => {
    const a = createSeededRng('ALPHA');
    const b = createSeededRng('BETA');
    assert.notEqual(a(), b());
  });

  it('round-trips CX2 challenge codes including board and layout', () => {
    const code = buildChallengeCode({
      seed: 'D20261219',
      difficulty: 2,
      boardId: 'corne',
      layoutId: 'colemak_dh',
      score: 14200,
      wave: 7,
      paused: false,
    });
    assert.ok(code.startsWith('CX2-D20261219-2-CORNE-COLEMAK_DH-14200-7-0-'));
    const parsed = parseSeedInput(code);
    assert.equal(parsed.seed, 'D20261219');
    assert.equal(parsed.difficulty, 2);
    assert.equal(parsed.boardId, 'corne');
    assert.equal(parsed.layoutId, 'colemak_dh');
  });

  it('detects tampered CX2 checksums and falls back safely', () => {
    const code = buildChallengeCode({
      seed: 'RACE01',
      difficulty: 1,
      boardId: 'go60',
      layoutId: 'qwerty',
      score: 5000,
      wave: 4,
      paused: false,
    });
    const tampered = code.replace('-5000-', '-99999-');
    const parsed = parseSeedInput(tampered);
    assert.equal(parsed.difficulty, null);
    assert.equal(parsed.boardId, null);
  });

  it('parses legacy CX challenge codes cleanly', () => {
    const body = 'CX-D20260101-1-8500-5-0';
    const check = hashFnv1a(body).toString(36).toUpperCase().slice(-4);
    const parsed = parseSeedInput(`${body}-${check}`);
    assert.equal(parsed.seed, 'D20260101');
    assert.equal(parsed.difficulty, 1);
  });
});

describe('Keyboard Geometries, Layouts & ZMK Importer', () => {
  it('resolves all built-in split boards and URL aliases', () => {
    const boards = getAllBoards();
    assert.ok(boards.length >= 8);
    assert.equal(resolveBoardQueryParam('orca'), 'orca-echo');
    assert.equal(resolveBoardQueryParam('ferris'), 'corne5');
    assert.equal(resolveBoardQueryParam('voyager'), 'voyager');
    assert.equal(resolveBoard('corne').ok, true);
    assert.equal(resolveBoard('go60').ok, true);
  });

  it('detects SFB and SCISSOR transitions on physical board slots', () => {
    // On GRID_BOARD QWERTY: slot(0,0)=q, slot(1,0)=a (both left pinky -> SFB)
    const charMap = getCharMapForBoard(GRID_BOARD, 'qwerty');
    const slotOf = (ch: string) => Number(Object.keys(charMap).find((k) => charMap[Number(k)] === ch));
    assert.equal(classifyBigram(GRID_BOARD, slotOf('q'), slotOf('a')), 'SFB');
    // Left pinky top (q) -> left ring bottom (x) is a 2-row adjacent-finger SCISSOR
    assert.equal(classifyBigram(GRID_BOARD, slotOf('q'), slotOf('x')), 'SCISSOR');
    // Left index (f) -> right index (j) is cross-hand (neither SFB nor SCISSOR)
    assert.equal(classifyBigram(GRID_BOARD, slotOf('f'), slotOf('j')), '');
  });

  it('rejects layouts with fewer than 4 letters on either hand', () => {
    const issue = getLayoutIssue(GRID_BOARD, 'custom', ['ab--------', 'c---------', '----------']);
    assert.match(issue, /left half/i);
  });

  it('imports a valid 42-key Corne ZMK keymap JSON and rejects invalid files', () => {
    const corne = resolveBoard('corne');
    const bindings = Array(42).fill('&none');
    const qwerty = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
    corne.slots.forEach((row, r) => {
      row.forEach((slotIdx, c) => {
        if (slotIdx != null && /[a-z]/.test(qwerty[r][c])) {
          bindings[slotIdx] = `&kp ${qwerty[r][c].toUpperCase()}`;
        }
      });
    });

    const okRes = parseKeymapOrBoardJson(JSON.stringify({ keyboard: 'corne', layers: [bindings] }));
    assert.equal(okRes.kind, 'layout');
    if (okRes.kind === 'layout') {
      assert.equal(okRes.boardId, 'corne');
      assert.equal(okRes.rows[1].slice(0, 5), 'asdfg');
    }

    assert.equal(parseKeymapOrBoardJson('not json').kind, 'error');
    assert.equal(parseKeymapOrBoardJson(JSON.stringify({ foo: 'bar' })).kind, 'error');
  });
});

describe('Diagnostics Analytics & Leaderboards', () => {
  it('sorts confusion pairs descending and skips self-substitutions', () => {
    const pairs = buildConfusionPairs({ 'r>t': 4, 'e>r': 7, 'a>a': 9 }, 5);
    assert.deepEqual(pairs, [
      { typed: 'e', expected: 'r', count: 7 },
      { typed: 'r', expected: 't', count: 4 },
    ]);
  });

  it('computes bigram error rates accurately and filters leaderboards strictly', () => {
    const charMap = getCharMapForBoard(GRID_BOARD, 'qwerty');
    const slotQ = GRID_BOARD.slots[0][0]!;
    const slotA = GRID_BOARD.slots[1][0]!;
    const chips = buildBigramChips(
      { [`${slotQ}>${slotA}`]: { h: 3, m: 1, ms: 600, n: 3 } },
      charMap,
      GRID_BOARD,
      2,
      5
    );
    assert.equal(chips.length, 1);
    assert.equal(chips[0].errRate, 0.25);
    assert.equal(chips[0].cls, 'SFB');

    const lb = filterLeaderboard(
      [
        { ts: 1, s: 9000, w: 8, wpm: 40, acc: 92, d: 0, md: 0, b: 'grid', lay: 'qwerty' },
        { ts: 2, s: 4200, w: 5, wpm: 55, acc: 96, d: 2, md: 2, b: 'corne', lay: 'colemak' },
      ],
      { mode: 2, difficulty: 2, boardId: 'corne' }
    );
    assert.equal(lb.length, 1);
    assert.equal(lb[0].s, 4200);
  });
});

describe('Training Tracks & Mastery Stars', () => {
  it('computes 0–3 mastery stars accurately', () => {
    const track = TRAINING_TRACKS[0]; // 95% acc, 22 WPM
    assert.equal(
      evaluateLessonStars(track, { endedEarly: true, accuracy: 99, wpm: 60, bestAlt: 20, drillsClean: 5 }),
      0
    );
    assert.equal(
      evaluateLessonStars(track, { endedEarly: false, accuracy: 88, wpm: 15, bestAlt: 2, drillsClean: 0 }),
      1
    );
    assert.equal(
      evaluateLessonStars(track, { endedEarly: false, accuracy: 96, wpm: 19, bestAlt: 2, drillsClean: 0 }),
      2
    );
    assert.equal(
      evaluateLessonStars(track, { endedEarly: false, accuracy: 96, wpm: 25, bestAlt: 2, drillsClean: 0 }),
      3
    );

    const merged = mergeLessonProgress(undefined, { accuracy: 96, wpm: 25, bestAlt: 5, drillsClean: 1, stars: 3 });
    assert.equal(merged.attempts, 1);
    assert.equal(merged.stars, 3);
  });

  it('builds board-specific ergonomic SFB/Scissor pairs for Lesson 5', () => {
    const charMap = getCharMapForBoard(GRID_BOARD, 'qwerty');
    const targets = buildErgonomicDrillTargets(GRID_BOARD, charMap, 8);
    assert.ok(targets.length > 0);
    assert.ok(targets.length <= 8);
  });
});

describe('Headless CortexSimulation Invariants', () => {
  it('attributes locked and unlocked mistakes consistently to expected key and logs confusion matrix', () => {
    const cfg = createDefaultConfig();
    cfg.mute = 1;
    let lastReport: RunReport | null = null;
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: (_snap: HudSnapshot) => {},
      onReport: (rep) => {
        lastReport = rep;
      },
    });

    assert.equal(sim.start({ tutorial: false }), null);
    // Inject a known left-hand warhead with code "as"
    sim.warheads[0] = [
      {
        id: 1,
        code: 'as',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.3,
        v: 40,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];

    // Press wrong unlocked key 'd' when expected is 'a'
    sim.handleKeyPress('d');
    assert.equal(cfg.st['a']?.m, 1); // Miss attributed to expected key 'a'
    assert.equal(cfg.cm['d>a'], 1); // Confusion matrix records pressed 'd' -> expected 'a'

    // Clear jam and test locked mismatch
    sim.jam = [0, 0];
    sim.handleKeyPress('a'); // lock onto 'as', typed=1
    sim.handleKeyPress('d'); // wrong char 'd' when expected is 's'
    assert.equal(cfg.st['s']?.m, 1); // Miss attributed to expected key 's'
    assert.equal(cfg.cm['d>s'], 1);

    sim.quitRun();
    assert.ok(lastReport !== null);
    const rep = lastReport as RunReport;
    assert.equal(rep.runConfusion['d>a'], 1);
    assert.equal(rep.runConfusion['d>s'], 1);
  });

  it('scales blast radius with combo and alternation streaks', () => {
    const cfg = createDefaultConfig();
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: () => {},
      onReport: () => {},
    });
    const base = sim.getBlastRadius();
    sim.combo = 20;
    sim.alt = 10;
    assert.ok(sim.getBlastRadius() > base);
  });

  it('rejects starting when custom layout has fewer than 4 letters on one half', () => {
    const cfg = createDefaultConfig();
    cfg.lay = 'custom';
    cfg.custom = ['ab--------', '----------', '----------'];
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: () => {},
      onReport: () => {},
    });
    const err = sim.start();
    assert.ok(typeof err === 'string' && err.length > 0);
  });
});

describe('CockpitRenderer Resolution & DPR Scaling', () => {
  function createMockCanvas(clientWidth: number, clientHeight: number) {
    const transforms: number[][] = [];
    let cleared = 0;
    const noopGrad = { addColorStop: () => {} };
    const ctx = {
      setTransform: (...args: number[]) => transforms.push(args),
      save: () => {},
      restore: () => {},
      clearRect: () => {
        cleared++;
      },
      fillRect: () => {},
      strokeRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      closePath: () => {},
      fill: () => {},
      stroke: () => {},
      translate: () => {},
      setLineDash: () => {},
      fillText: () => {},
      drawImage: () => {},
      measureText: () => ({ width: 40 }),
      createLinearGradient: () => noopGrad,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    };
    const canvas = {
      width: 300,
      height: 150,
      parentElement: { clientWidth, clientHeight },
    };
    return { canvas, ctx, transforms, getCleared: () => cleared };
  }

  it('resizes canvas backing store from default 300x150 on render across resolutions and DPRs', () => {
    const origDpr = (globalThis.window as unknown as { devicePixelRatio?: number }).devicePixelRatio;
    const cases: Array<[number, number, number, number]> = [
      [620, 560, 1, 1],
      [940, 820, 2, 2],
      [1900, 960, 1.5, 1.5],
      [480, 320, 3, 2], // DPR capped at 2
    ];

    try {
      const renderer = new CockpitRenderer();
      const cfg = createDefaultConfig();
      cfg.mute = 1;
      const sim = new CortexSimulation(cfg, new CortexAudio(), {
        onSave: () => {},
        onHud: () => {},
        onReport: () => {},
      });
      sim.start({ tutorial: false });

      for (const [w0, h0, dpr, expectedDpr] of cases) {
        (globalThis.window as unknown as { devicePixelRatio?: number }).devicePixelRatio = dpr;
        const mock = createMockCanvas(w0, h0);
        renderer.render(
          mock.ctx as unknown as CanvasRenderingContext2D,
          mock.canvas as unknown as HTMLCanvasElement,
          sim,
          0,
          true
        );

        assert.equal(mock.canvas.width, Math.round(w0 * expectedDpr));
        assert.equal(mock.canvas.height, Math.round(h0 * expectedDpr));
        assert.equal(mock.getCleared(), 1);

        // Final transform must map full PLAYFIELD_W x PLAYFIELD_H centered inside the backing buffer
        const lastTransform = mock.transforms[mock.transforms.length - 1];
        const expectedScale = Math.min(w0 / PLAYFIELD_W, h0 / PLAYFIELD_H);
        assert.ok(Math.abs(lastTransform[0] - expectedDpr * expectedScale) < 1e-6);
        assert.ok(Math.abs(lastTransform[3] - expectedDpr * expectedScale) < 1e-6);
        const mappedW = PLAYFIELD_W * lastTransform[0];
        const mappedH = PLAYFIELD_H * lastTransform[3];
        assert.ok(mappedW <= mock.canvas.width + 1);
        assert.ok(mappedH <= mock.canvas.height + 1);
        assert.ok(lastTransform[4] >= -1);
        assert.ok(lastTransform[5] >= -1);
      }
    } finally {
      (globalThis.window as unknown as { devicePixelRatio?: number }).devicePixelRatio = origDpr;
    }
  });
});

describe('Championship Ergonomics & Grade Analytics', () => {
  it('computes S/A/B/C championship grades and caps early exits', () => {
    assert.equal(
      computeChampionshipGrade({ wpm: 72, accuracy: 98, consistency: 94, leftAcc: 98, rightAcc: 97, endedEarly: false }).letter,
      'S'
    );
    assert.equal(
      computeChampionshipGrade({ wpm: 52, accuracy: 94, consistency: 85, leftAcc: 95, rightAcc: 93, endedEarly: false }).letter,
      'A'
    );
    assert.equal(
      computeChampionshipGrade({ wpm: 72, accuracy: 98, consistency: 94, leftAcc: 98, rightAcc: 97, endedEarly: true }).letter,
      'B'
    );
    assert.equal(
      computeChampionshipGrade({ wpm: 20, accuracy: 78, consistency: 50, leftAcc: 80, rightAcc: 75, endedEarly: false }).letter,
      'C'
    );
  });

  it('computes run ergonomics and surfaces targeted coach insight', () => {
    const slotQ = GRID_BOARD.slots[0][0]!;
    const slotA = GRID_BOARD.slots[1][0]!;
    const ergo = computeRunErgonomics({
      runBigrams: { [`${slotQ}>${slotA}`]: { h: 2, m: 2, ms: 400, n: 2 } },
      board: GRID_BOARD,
      leftAcc: 88,
      rightAcc: 96,
    });
    assert.equal(ergo.sfbCount, 4);
    assert.equal(ergo.sfbErrorRate, 0.5);
    assert.equal(ergo.handGap, 8);
    assert.equal(ergo.weakerHand, 'left');

    const insight = buildCoachInsight({
      ergo,
      accuracy: 92,
      wpm: 45,
      bestAlt: 9,
      avgReactionMs: 520,
    });
    assert.match(insight, /Same-finger/i);
  });

  it('compares physical SFB and scissor counts across layouts on the same board', () => {
    const qwerty = computeLayoutErgonomics(
      GRID_BOARD,
      'qwerty',
      getCharMapForBoard(GRID_BOARD, 'qwerty'),
      COMMON_BIGRAMS
    );
    const colemak = computeLayoutErgonomics(
      GRID_BOARD,
      'colemak_dh',
      getCharMapForBoard(GRID_BOARD, 'colemak_dh'),
      COMMON_BIGRAMS
    );
    assert.ok(qwerty.leftKeys + qwerty.rightKeys >= 26);
    assert.ok(colemak.sfbCount <= qwerty.sfbCount);
  });

  it('aggregates per-finger accuracy and builds weakest-finger same-hand drills', () => {
    const charMap = getCharMapForBoard(GRID_BOARD, 'qwerty');
    const slotA = GRID_BOARD.slots[1][0]!; // Left pinky
    const slotF = GRID_BOARD.slots[1][3]!; // Left index
    const stats = computeFingerStats(
      {
        [slotA]: { h: 6, m: 4 },
        [slotF]: { h: 9, m: 1 },
      },
      GRID_BOARD
    );
    assert.equal(stats.length, 8);
    assert.equal(stats[0].accuracy, 60);
    assert.equal(stats[3].accuracy, 90);
    assert.equal(stats[7].accuracy, null);

    const drills = buildWeakFingerDrills(0, GRID_BOARD, charMap, 4);
    assert.equal(drills.length, 4);
    assert.ok(drills.every((d) => d.a !== d.b));
  });

  it('emits live accuracy in HudSnapshot during gameplay', () => {
    const cfg = createDefaultConfig();
    cfg.mute = 1;
    let lastHud: HudSnapshot | null = null;
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: (snap) => {
        lastHud = snap;
      },
      onReport: () => {},
    });
    sim.start({ tutorial: false });
    sim.warheads[0] = [
      {
        id: 9,
        code: 'as',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.3,
        v: 40,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    sim.handleKeyPress('a'); // hit
    sim.handleKeyPress('d'); // miss
    sim.pushHud();
    assert.equal((lastHud as unknown as HudSnapshot).acc, 50);
  });

  it('activates Overdrive 2x on alternation streaks and rebuilds a city on Emerald REPAIR pod', () => {
    const cfg = createDefaultConfig();
    cfg.mute = 1;
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: () => {},
      onReport: () => {},
    });
    sim.start({ tutorial: false });
    // Destroy one left city and inject a REPAIR pod on right hand
    sim.cities[0][1] = 0;
    sim.warheads[1] = [
      {
        id: 101,
        code: 'j',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.3,
        v: 40,
        kind: 'r',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    sim.handleKeyPress('j');
    assert.equal(sim.cities[0][1], 1); // City rebuilt!

    // Alternate hits until Overdrive ignites (alt >= 6)
    const seq = ['a', 'j', 'a', 'j', 'a', 'j', 'a', 'j'];
    seq.forEach((ch, idx) => {
      const h = idx % 2 === 0 ? 0 : 1;
      sim.warheads[h] = [
        {
          id: 200 + idx,
          code: ch,
          typed: 0,
          mist: 0,
          x0: 0.5,
          y0: 50,
          tx: 0.5,
          ti: 0,
          p: 0.3,
          v: 40,
          kind: '',
          bornAt: performance.now(),
          sepOffsetY: 0,
        },
      ];
      sim.handleKeyPress(ch);
    });
    assert.equal(sim.overdrive, true);

    // Wrong key resets Overdrive
    sim.warheads[0] = [
      {
        id: 300,
        code: 'a',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 0,
        p: 0.3,
        v: 40,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    sim.handleKeyPress('d');
    assert.equal(sim.overdrive, false);
  });

  it('awards EARLY bonus for high-altitude intercepts and fires an EMP shockwave when a city falls', () => {
    const runSingleShot = (p: number) => {
      const cfg = createDefaultConfig();
      cfg.mute = 1;
      let latestScore = 0;
      const sim = new CortexSimulation(cfg, new CortexAudio(), {
        onSave: () => {},
        onHud: (snap) => {
          latestScore = snap.score;
        },
        onReport: () => {},
      });
      sim.start({ tutorial: false });
      sim.warheads[0] = [
        {
          id: 401,
          code: 'a',
          typed: 0,
          mist: 0,
          x0: 0.5,
          y0: 50,
          tx: 0.5,
          ti: 0,
          p,
          v: 40,
          kind: '',
          bornAt: performance.now(),
          sepOffsetY: 0,
        },
      ];
      sim.handleKeyPress('a');
      sim.pushHud();
      return { sim, score: latestScore };
    };

    const lowScore = runSingleShot(0.65).score;
    const { sim, score: highScore } = runSingleShot(0.1);
    assert.ok(highScore > lowScore);

    // City loss fires a last-stand defensive EMP shockwave and clears Overdrive
    sim.overdrive = true;
    sim.warheads[0] = [
      {
        id: 403,
        code: 's',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 0,
        p: 0.999,
        v: 500,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    sim.blasts[0] = [];
    sim.step(0.05);
    assert.equal(sim.cities[0][0], 0);
    assert.equal(sim.overdrive, false);
    assert.ok(sim.blasts[0].some((b) => !b.bad && b.pu && b.max >= 170));
  });

  it('softens Chill difficulty with slower speed, 0.35s jams, preserved locks, and smaller Sync penalty', () => {
    const chillCfg = createDefaultConfig();
    chillCfg.dif = 0;
    chillCfg.mute = 1;
    let chillHud: HudSnapshot | null = null;
    const chillSim = new CortexSimulation(chillCfg, new CortexAudio(), {
      onSave: () => {},
      onHud: (snap) => {
        chillHud = snap;
      },
      onReport: () => {},
    });
    assert.equal(chillSim.start({ tutorial: false }), null);
    assert.equal(chillSim.isChill(), true);
    assert.equal(chillSim.getJamDuration(), 0.35);
    assert.equal((chillHud as HudSnapshot | null)?.speedMult, 0.45);

    chillSim.sync = 50;
    chillSim.warheads[0] = [
      {
        id: 501,
        code: 'as',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.25,
        v: 20,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    chillSim.handleKeyPress('a'); // lock onto 'as', typed=1
    chillSim.handleKeyPress('d'); // mistake
    assert.equal(chillSim.jam[0], 0.35);
    assert.equal(chillSim.sync, 40);
    assert.equal(chillSim.warheads[0][0].typed, 1); // progress preserved on Chill!
    assert.equal(chillSim.locks[0], chillSim.warheads[0][0]);

    // Ensure Normal keeps classic 0.7s jam and resets lock progress
    const normCfg = createDefaultConfig();
    normCfg.dif = 1;
    normCfg.mute = 1;
    const normSim = new CortexSimulation(normCfg, new CortexAudio(), {
      onSave: () => {},
      onHud: () => {},
      onReport: () => {},
    });
    assert.equal(normSim.start({ tutorial: false }), null);
    assert.equal(normSim.getJamDuration(), 0.7);
    normSim.sync = 50;
    normSim.warheads[0] = [
      {
        id: 502,
        code: 'as',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.25,
        v: 40,
        kind: '',
        bornAt: performance.now(),
        sepOffsetY: 0,
      },
    ];
    normSim.handleKeyPress('a');
    normSim.handleKeyPress('d');
    assert.equal(normSim.jam[0], 0.7);
    assert.equal(normSim.sync, 20);
    assert.equal(normSim.warheads[0][0].typed, 0);
    assert.equal(normSim.locks[0], null);
  });

  it('tracks per-hand lock latency, emits unlockedKeys, and supports 1-key confusion drills', () => {
    const cfg = createDefaultConfig();
    cfg.dif = 1;
    cfg.mute = 1;
    let lastHud: HudSnapshot | null = null;
    let lastReport: RunReport | null = null;
    const sim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: (snap) => {
        lastHud = snap;
      },
      onReport: (rep) => {
        lastReport = rep;
      },
    });

    assert.equal(sim.start({ tutorial: false, drillTargets: [{ a: 'a', b: '', label: 'A' }] }), null);
    assert.ok((lastHud as unknown as HudSnapshot).unlockedKeys.length >= 8);

    const now = performance.now();
    sim.warheads[0] = [
      {
        id: 601,
        code: 'as',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.2,
        v: 40,
        kind: '',
        bornAt: now - 300,
        sepOffsetY: 0,
      },
    ];
    sim.warheads[1] = [
      {
        id: 602,
        code: 'jk',
        typed: 0,
        mist: 0,
        x0: 0.5,
        y0: 50,
        tx: 0.5,
        ti: 1,
        p: 0.2,
        v: 40,
        kind: '',
        bornAt: now - 520,
        sepOffsetY: 0,
      },
    ];

    sim.handleKeyPress('a');
    sim.handleKeyPress('j');
    sim.quitRun();

    const rep = lastReport as unknown as RunReport;
    assert.ok(rep.leftReactionMs != null && rep.leftReactionMs >= 250);
    assert.ok(rep.rightReactionMs != null && rep.rightReactionMs >= 450);

    // Trigger 1-key drill wave spawn
    const dSim = new CortexSimulation(cfg, new CortexAudio(), {
      onSave: () => {},
      onHud: () => {},
      onReport: () => {},
    });
    assert.equal(dSim.start({ tutorial: false, drillTargets: [{ a: 'f', b: '', label: 'F' }] }), null);
    dSim.warheads[0] = [];
    dSim.step(0.05);
    assert.equal(dSim.warheads[0][0]?.code, 'f');
    assert.equal(dSim.warheads[0][0]?.cl, 'FOCUS');
  });

  it('computes real multi-session learning trends and actionable next-rank goals', () => {
    const trend = computeLearningTrend([
      { ts: 1000, s: 500, w: 2, wpm: 20, raw: 22, acc: 86, con: 70, bc: 2, ba: 3, d: 0, md: 0, b: 'grid', lay: 'qwerty', t: 45 },
      { ts: 2000, s: 650, w: 2, wpm: 22, raw: 24, acc: 88, con: 72, bc: 2, ba: 4, d: 0, md: 0, b: 'grid', lay: 'qwerty', t: 45 },
      { ts: 3000, s: 900, w: 3, wpm: 28, raw: 30, acc: 92, con: 78, bc: 3, ba: 6, d: 0, md: 0, b: 'grid', lay: 'qwerty', t: 45 },
      { ts: 4000, s: 1200, w: 4, wpm: 34, raw: 36, acc: 95, con: 82, bc: 4, ba: 8, d: 0, md: 0, b: 'grid', lay: 'qwerty', t: 45 },
    ]);
    assert.equal(trend.points.length, 4);
    assert.equal(trend.wpmDelta, 10);
    assert.equal(trend.accDelta, 7);

    const bGrade = computeChampionshipGrade({
      wpm: 40,
      accuracy: 90,
      consistency: 80,
      leftAcc: 90,
      rightAcc: 90,
      endedEarly: false,
    });
    const goal = buildNextRankGoal({ grade: bGrade, accuracy: 90, wpm: 40, endedEarly: false });
    assert.ok(goal.includes('Next rank A'));
    assert.ok(goal.includes('92% accuracy'));

    const asymInsight = buildCoachInsight({
      ergo: {
        totalBigrams: 0,
        sfbCount: 0,
        scissorCount: 0,
        sfbRate: 0,
        scissorRate: 0,
        sfbErrorRate: null,
        handGap: 1,
        weakerHand: null,
      },
      accuracy: 96,
      wpm: 45,
      bestAlt: 10,
      avgReactionMs: 360,
      leftReactionMs: 280,
      rightReactionMs: 410,
    });
    assert.ok(asymInsight.includes('Right hand locked 130 ms slower'));
  });
});
