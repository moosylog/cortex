import type { HandSide, KeySoundPack } from '../types/cortex';

export interface AudioSettings {
  sk: KeySoundPack;
  fx: number;
  music: number;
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
  private settings: AudioSettings = { sk: 2, fx: 1, music: 0, pan: 1, mute: 0, vol: 0.85 };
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
      const peak = Math.max(0.0001, vol);
      const atk = Math.min(0.012, dur * 0.25);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + atk);
      g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(g);
      g.connect(this.routePan(ctx, pan));
      this.voices++;
      osc.onended = () => {
        this.voices = Math.max(0, this.voices - 1);
      };
      osc.start(start);
      osc.stop(start + dur + 0.02);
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
      this.beep(155, 0.22, 0.06, 'triangle', pan);
      this.beep(82, 0.24, 0.055, 'sine', pan);
    } else {
      this.beep(290 + Math.min(chain, 12) * 42, 0.14, 0.042, 'sine', pan);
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
      [293.66, 440, 587.33, 739.99].forEach((f, idx) => {
        this.beep(f, 0.34, 0.045, 'triangle', idx % 2 ? 0.35 : -0.35, base + idx * 0.06);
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

  private playSoftPad(
    ctx: AudioContext,
    freq: number,
    dur: number,
    peak: number,
    pan: number,
    when: number
  ): void {
    if (!this.masterGain || this.voices > 20) return;
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, when);
      filter.Q.value = 0.6;
      const attack = Math.min(0.45, dur * 0.3);
      const release = Math.min(0.9, dur * 0.45);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + attack);
      g.gain.setValueAtTime(peak * 0.8, when + Math.max(attack, dur - release));
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.routePan(ctx, pan));
      this.voices++;
      osc.onended = () => {
        this.voices = Math.max(0, this.voices - 1);
      };
      osc.start(when);
      osc.stop(when + dur + 0.04);
    } catch {
      // Ignore audio errors
    }
  }

  /**
   * Optional calm, low-passed ambient chord bed (Fmaj7 -> Em7 -> Dm9 -> Cmaj7)
   * designed for sustained focus and enjoyment rather than repetitive beeps.
   */
  startScheduler(
    getState: () => { active: boolean; ok: boolean; sync: number; boss: boolean; overdrive?: boolean }
  ): void {
    this.stopScheduler();
    this.getPulseState = getState;
    this.nextNoteTime = 0;
    this.beatStep = 0;

    // Gentle, warm focus chord voicings (bass + soft triad/7th)
    const chords: Array<{ bass: number; tones: number[] }> = [
      { bass: 87.31, tones: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
      { bass: 82.41, tones: [164.81, 196.0, 246.94, 293.66] }, // Em7
      { bass: 73.42, tones: [174.61, 220.0, 261.63, 329.63] }, // Dm9
      { bass: 65.41, tones: [164.81, 196.0, 246.94, 293.66] }, // Cmaj9
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.music || this.settings.mute || !this.getPulseState) return;
      const st = this.getPulseState();
      if (!st.active) {
        this.nextNoteTime = 0;
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      if (this.nextNoteTime < ctx.currentTime) {
        this.nextNoteTime = ctx.currentTime + 0.08;
      }

      const barDur = st.overdrive ? 2.6 : 3.2;
      const lookahead = 0.25;
      while (this.nextNoteTime < ctx.currentTime + lookahead) {
        const chord = chords[this.beatStep % chords.length];
        const when = this.nextNoteTime;

        // Warm low bass root
        this.playSoftPad(ctx, chord.bass, barDur * 0.96, st.ok ? 0.032 : 0.015, 0, when);

        // Soft Rhodes-like chord shimmer spread gently in stereo
        if (st.ok) {
          chord.tones.forEach((f, idx) => {
            const pan = idx % 2 === 0 ? -0.35 : 0.35;
            this.playSoftPad(ctx, f, barDur * 0.88, 0.014, pan, when + idx * 0.06);
          });
          // Delicate single pentatonic bell note on high Sync / Overdrive
          if (st.overdrive || st.sync > 55) {
            const bell = chord.tones[(this.beatStep + 2) % chord.tones.length] * 2;
            this.playSoftPad(ctx, bell, barDur * 0.48, 0.008, this.beatStep % 2 ? 0.45 : -0.45, when + barDur * 0.5);
          }
        }

        this.nextNoteTime += barDur;
        this.beatStep++;
      }
    }, 80);
  }

  stopScheduler(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.getPulseState = null;
  }
}
