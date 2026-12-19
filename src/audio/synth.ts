import type { HandSide, KeySoundPack } from '../types/cortex';

export interface AudioSettings {
  sk: KeySoundPack;
  fx: number;
  pan: number;
  mute: number;
  vol: number;
}

/**
 * Sample-accurate Web Audio synthesizer with stereo-by-hand panning,
 * master volume, compressor limiting, and lookahead pulse scheduling
 * (decoupled from the simulation tick so frame drops never cause jitter).
 */
export class CortexAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private voices = 0;
  private settings: AudioSettings = { sk: 2, fx: 1, pan: 1, mute: 0, vol: 0.85 };
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private beatStep = 0;
  private getPulseState: (() => { active: boolean; ok: boolean; sync: number; boss: boolean; overdrive?: boolean }) | null = null;

  updateSettings(s: AudioSettings): void {
    this.settings = { ...s };
    if (this.masterGain && this.ctx) {
      const target = s.mute ? 0 : Math.max(0, Math.min(1, s.vol)) * 0.9;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      const target = this.settings.mute ? 0 : this.settings.vol * 0.9;
      this.masterGain.gain.value = target;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 14;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private routePan(ctx: AudioContext, pan: number): AudioNode {
    if (!pan || !this.settings.pan || !ctx.createStereoPanner) return this.masterGain!;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.masterGain!);
    return p;
  }

  beep(freq: number, dur = 0.06, vol = 0.05, type: OscillatorType = 'sine', pan = 0, when?: number): void {
    if (!this.settings.fx || this.settings.mute || this.voices > 24) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const start = when ?? ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(Math.max(0.0001, vol), start);
      g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(g);
      g.connect(this.routePan(ctx, pan));
      this.voices++;
      osc.onended = () => {
        this.voices = Math.max(0, this.voices - 1);
      };
      osc.start(start);
      osc.stop(start + dur + 0.01);
    } catch {
      // Ignore audio errors in restricted contexts
    }
  }

  private playClick(ctx: AudioContext, pan: number, freq: number, gain: number): void {
    if (!this.noiseBuf) {
      const n = Math.floor(0.026 * ctx.sampleRate);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) {
        data[i] = (2 * Math.random() - 1) * Math.pow(1 - i / n, 2.6);
      }
      this.noiseBuf = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.routePan(ctx, pan));
    this.voices++;
    src.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
    };
    src.start();
  }

  private playTone(ctx: AudioContext, freq: number, pan: number, peak: number): void {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(1e-4, t + 0.065);
    osc.connect(g);
    g.connect(this.routePan(ctx, pan));
    this.voices++;
    osc.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
    };
    osc.start(t);
    osc.stop(t + 0.075);
  }

  keyStroke(hand: HandSide, ok: boolean, combo: number): void {
    if (this.settings.sk === 0 || this.settings.mute || this.voices > 24) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const pan = hand ? 0.58 : -0.58;
      const lift = Math.min(combo, 24);
      if (this.settings.sk === 1) {
        if (ok) this.playClick(ctx, pan, (hand ? 2450 : 1950) + lift * 22, 0.45);
        else this.playClick(ctx, pan, 620, 0.72);
      } else {
        if (ok) this.playTone(ctx, (hand ? 710 : 580) * Math.pow(1.0595, Math.min(lift, 16) * 0.45), pan, 0.11);
        else this.playTone(ctx, 290, pan, 0.16);
      }
    } catch {
      // Ignore
    }
  }

  playDemo(): void {
    if (this.settings.mute) return;
    this.keyStroke(0, true, 0);
    setTimeout(() => this.keyStroke(1, true, 2), 130);
    setTimeout(() => this.keyStroke(0, false, 0), 260);
    setTimeout(() => this.beep(210, 0.25, 0.07, 'triangle', -0.45), 420);
  }

  blastSound(hand: HandSide, panX: number, chain = 0): void {
    const pan = Math.max(-1, Math.min(1, (hand ? 0.5 : -0.5) + (panX - 0.5) * 0.85));
    if (chain === 0) {
      this.beep(185, 0.26, 0.075, 'sawtooth', pan);
      this.beep(92, 0.2, 0.06, 'sine', pan);
    } else {
      this.beep(290 + Math.min(chain, 14) * 58, 0.12, 0.055, 'triangle', pan);
    }
  }

  waveClearFanfare(flawless: boolean): void {
    if (!this.settings.fx || this.settings.mute) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const base = ctx.currentTime + 0.02;
      const notes = flawless ? [392, 493.88, 587.33, 783.99] : [392, 493.88, 587.33];
      notes.forEach((f, idx) => {
        this.beep(f, 0.24, 0.045, 'triangle', idx % 2 ? 0.35 : -0.35, base + idx * 0.07);
      });
    } catch {
      // Ignore
    }
  }

  bossDownFanfare(): void {
    if (!this.settings.fx || this.settings.mute) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const base = ctx.currentTime + 0.02;
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f, idx) => {
        this.beep(f, 0.34, 0.055, 'triangle', 0, base + idx * 0.065);
      });
    } catch {
      // Ignore
    }
  }

  lessonCompleteFanfare(stars: number): void {
    if (!this.settings.fx || this.settings.mute) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const base = ctx.currentTime + 0.02;
      const chord = stars >= 3 ? [523.25, 659.25, 783.99, 1046.5] : stars >= 1 ? [440, 554.37, 659.25] : [330, 293.66];
      chord.forEach((f, idx) => {
        this.beep(f, 0.32, 0.05, 'triangle', idx % 2 ? 0.25 : -0.25, base + idx * 0.08);
      });
    } catch {
      // Ignore
    }
  }

  overdriveIgnite(): void {
    if (!this.settings.fx || this.settings.mute) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const base = ctx.currentTime + 0.01;
      [293.66, 440, 587.33, 880].forEach((f, idx) => {
        this.beep(f, 0.28, 0.055, 'sawtooth', idx % 2 ? 0.45 : -0.45, base + idx * 0.05);
      });
    } catch {
      // Ignore
    }
  }

  repairChime(): void {
    if (!this.settings.fx || this.settings.mute) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const base = ctx.currentTime + 0.01;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.beep(f, 0.22, 0.048, 'sine', idx % 2 ? 0.3 : -0.3, base + idx * 0.055);
      });
    } catch {
      // Ignore
    }
  }

  /** Sample-accurate lookahead scheduler for background tension pulse */
  startScheduler(
    getState: () => { active: boolean; ok: boolean; sync: number; boss: boolean; overdrive?: boolean }
  ): void {
    this.stopScheduler();
    this.getPulseState = getState;
    this.nextNoteTime = 0;
    this.beatStep = 0;

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.fx || this.settings.mute || !this.getPulseState) return;
      const st = this.getPulseState();
      if (!st.active) {
        this.nextNoteTime = 0;
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      if (this.nextNoteTime < ctx.currentTime) {
        this.nextNoteTime = ctx.currentTime + 0.05;
      }
      const lookahead = 0.12;
      const od = Boolean(st.overdrive);
      const stepDur = od ? 0.19 : 0.24;
      const arp = od ? [293.66, 440, 523.25, 587.33] : [220, 329.63, 392, 440];
      while (this.nextNoteTime < ctx.currentTime + lookahead) {
        const idx = this.beatStep;
        if (idx % 4 === 0) {
          this.beep(od ? 65.41 : 55, 0.19, st.ok ? (od ? 0.072 : 0.055) : 0.02, 'triangle', 0, this.nextNoteTime);
        }
        if (od && idx % 4 === 2 && st.ok) {
          this.beep(98, 0.12, 0.036, 'sawtooth', 0, this.nextNoteTime);
        }
        if (st.ok && (od || st.sync > 28)) {
          this.beep(arp[idx % 4], 0.085, od ? 0.026 : 0.018, 'sine', idx % 2 ? 0.3 : -0.3, this.nextNoteTime);
        }
        if (st.ok && (od || st.sync > 62 || st.boss)) {
          this.beep(od ? 1760 : 1320, 0.028, od ? 0.012 : 0.009, 'triangle', idx % 2 ? 0.2 : -0.2, this.nextNoteTime);
        }
        this.nextNoteTime += stepDur;
        this.beatStep++;
      }
    }, 35);
  }

  stopScheduler(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.getPulseState = null;
  }
}
