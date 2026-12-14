import type { MusicVariant, Weather } from '../systems/environments';

/**
 * All sound is synthesized with the Web Audio API: no audio files, no copyright risk, no download
 * weight. The context is created on the first user gesture (browsers block audio before that) and
 * suspended while the tab is hidden.
 */

export type SfxName =
  | 'step'
  | 'spill'
  | 'splash'
  | 'thud'
  | 'whoosh'
  | 'perfect'
  | 'steady'
  | 'close'
  | 'combo'
  | 'comboLost'
  | 'milestone'
  | 'bark'
  | 'alert'
  | 'coo'
  | 'drop'
  | 'gameOver'
  | 'tap'
  | 'refill'
  | 'newBest';

type Wave = OscillatorType;

interface ToneOpts {
  type?: Wave;
  vol?: number;
  to?: number;
  attack?: number;
  filter?: number;
}

interface NoiseOpts {
  vol?: number;
  type?: BiquadFilterType;
  freq?: number;
  to?: number;
  q?: number;
}

const MASTER = 0.7;
const MUSIC_LEVEL = 0.22;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private sfxOn = true;
  private musicOn = true;
  private readonly music = new MusicLoop();
  private weather: Weather = 'none';
  private christmas = false;
  private rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

  /** Call from any user gesture. Safe to call often. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = MUSIC_LEVEL;
      this.musicBus.connect(this.master);
      this.noise = makeNoise(this.ctx);
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend().catch(() => undefined);
        else void this.ctx.resume().catch(() => undefined);
      });
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume().catch(() => undefined);
    if (this.musicOn) this.music.start(this.ctx, this.musicBus, this.noise);
    this.updateAmbient();
  }

  get sfxEnabled(): boolean {
    return this.sfxOn;
  }

  get musicEnabled(): boolean {
    return this.musicOn;
  }

  /**
   * Christmas theme (src/systems/christmas.ts): bells play the melody, sleigh bells replace the
   * hats and the 100 m flag rings a bell. Same song, so nothing new has to be learned or loaded.
   */
  setChristmas(on: boolean): void {
    this.christmas = on;
    this.music.christmas = on;
  }

  /** Switches the music to an environment's variant at the next bar. */
  setMusicVariant(variant: MusicVariant): void {
    this.music.setVariant(variant);
  }

  /** Ambient bed for the weather (rain hiss), part of the sound effects. */
  setAmbient(weather: Weather): void {
    this.weather = weather;
    this.updateAmbient();
  }

  private updateAmbient(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const want = this.weather === 'rain' && this.sfxOn;
    if (want && !this.rain) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1400;
      f.Q.value = 0.4;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(0.07, ctx.currentTime, 0.6);
      src.connect(f);
      f.connect(gain);
      gain.connect(this.master);
      src.start();
      this.rain = { src, gain };
    } else if (!want && this.rain) {
      const { src, gain } = this.rain;
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
      src.stop(ctx.currentTime + 1.5);
      this.rain = null;
    }
  }

  setSfxEnabled(on: boolean): void {
    this.sfxOn = on;
    this.updateAmbient();
  }

  setMusicEnabled(on: boolean): void {
    this.musicOn = on;
    if (!on) this.music.stop();
    else if (this.ctx) this.music.start(this.ctx, this.musicBus, this.noise);
  }

  /** Lowers the music (Game Over) or brings it back. */
  duckMusic(ducked: boolean): void {
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(ducked ? MUSIC_LEVEL * 0.3 : MUSIC_LEVEL, this.ctx.currentTime, 0.15);
  }

  play(name: SfxName, intensity = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    const k = Math.min(1.5, Math.max(0.1, intensity));
    const tone = (freq: number, start: number, dur: number, o: ToneOpts = {}) =>
      this.tone(freq, t + start, dur, { ...o, vol: (o.vol ?? 0.2) * k });
    const noise = (start: number, dur: number, o: NoiseOpts = {}) =>
      this.noiseHit(t + start, dur, { ...o, vol: (o.vol ?? 0.2) * k });

    switch (name) {
      case 'step':
        noise(0, 0.035, { vol: 0.05, type: 'lowpass', freq: 500 });
        break;
      case 'tap':
        tone(660, 0, 0.05, { type: 'triangle', vol: 0.12 });
        break;
      case 'spill':
        noise(0, 0.16, { vol: 0.16, type: 'bandpass', freq: 1300, to: 500, q: 3 });
        tone(520, 0.02, 0.07, { type: 'sine', vol: 0.08, to: 300 });
        break;
      case 'splash':
        noise(0, 0.28, { vol: 0.45, type: 'lowpass', freq: 2400, to: 300 });
        tone(190, 0, 0.18, { type: 'sine', vol: 0.4, to: 70 });
        break;
      case 'thud':
        tone(130, 0, 0.12, { type: 'sine', vol: 0.35, to: 55 });
        noise(0, 0.05, { vol: 0.12, type: 'lowpass', freq: 900 });
        break;
      case 'whoosh':
        noise(0, 0.22, { vol: 0.14, type: 'bandpass', freq: 400, to: 1600, q: 1.2 });
        break;
      case 'perfect':
        tone(1046.5, 0, 0.1, { type: 'triangle', vol: 0.22 });
        tone(1318.5, 0.07, 0.16, { type: 'triangle', vol: 0.22 });
        tone(2093, 0.12, 0.08, { type: 'sine', vol: 0.08 });
        break;
      case 'steady':
        tone(784, 0, 0.11, { type: 'sine', vol: 0.18 });
        break;
      case 'close':
        noise(0, 0.2, { vol: 0.14, type: 'highpass', freq: 3200, to: 900 });
        tone(880, 0.05, 0.14, { type: 'triangle', vol: 0.2, to: 1320 });
        break;
      case 'combo':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          tone(f * (1 + (k - 1) * 0.25), i * 0.06, 0.1, { type: 'triangle', vol: 0.2 }),
        );
        break;
      case 'comboLost':
        tone(392, 0, 0.12, { type: 'triangle', vol: 0.14, to: 260 });
        break;
      case 'milestone':
        if (this.christmas) {
          // Church bell style chime: G6, C7, E7 with a bright inharmonic partial, then a jingle.
          [1567.98, 2093, 2637.02].forEach((f, i) => {
            tone(f, i * 0.09, 0.7, { type: 'sine', vol: 0.16 });
            tone(f * 2.76, i * 0.09, 0.18, { type: 'sine', vol: 0.04 });
          });
          noise(0.27, 0.3, { vol: 0.12, type: 'bandpass', freq: 8000, q: 1.4 });
          break;
        }
        [783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.08, 0.1, { type: 'square', vol: 0.07, filter: 3000 }));
        tone(1567.98, 0.24, 0.25, { type: 'square', vol: 0.07, filter: 3000 });
        break;
      case 'bark':
        tone(560, 0, 0.07, { type: 'square', vol: 0.12, to: 330, filter: 1600 });
        tone(600, 0.13, 0.08, { type: 'square', vol: 0.12, to: 340, filter: 1600 });
        break;
      case 'alert':
        tone(1760, 0, 0.07, { type: 'sine', vol: 0.12 });
        tone(1760, 0.11, 0.07, { type: 'sine', vol: 0.12 });
        break;
      case 'coo':
        tone(430, 0, 0.14, { type: 'sine', vol: 0.12, to: 380 });
        tone(400, 0.18, 0.18, { type: 'sine', vol: 0.1, to: 350 });
        break;
      case 'drop':
        noise(0, 0.35, { vol: 0.5, type: 'bandpass', freq: 700, to: 250, q: 0.8 });
        tone(95, 0, 0.32, { type: 'sine', vol: 0.5, to: 38 });
        noise(0.04, 0.2, { vol: 0.2, type: 'highpass', freq: 4000 });
        break;
      case 'refill':
        noise(0, 0.25, { vol: 0.12, type: 'bandpass', freq: 600, to: 1400, q: 2 });
        [523.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.05 + i * 0.07, 0.12, { type: 'sine', vol: 0.18 }));
        break;
      case 'newBest':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          tone(f, i * 0.07, 0.14, { type: 'square', vol: 0.08, filter: 3500 }),
        );
        tone(1567.98, 0.38, 0.45, { type: 'triangle', vol: 0.2 });
        tone(2093, 0.38, 0.45, { type: 'sine', vol: 0.08 });
        break;
      case 'gameOver':
        [392, 349.23, 311.13].forEach((f, i) => tone(f, i * 0.22, 0.2, { type: 'sawtooth', vol: 0.12, filter: 1400 }));
        tone(261.63, 0.66, 0.6, { type: 'sawtooth', vol: 0.12, to: 220, filter: 1100 });
        break;
    }
  }

  private tone(freq: number, start: number, dur: number, o: ToneOpts): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), start + dur);
    const gain = envelope(ctx, start, dur, o.vol ?? 0.2, o.attack ?? 0.005);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(this.sfx);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private noiseHit(start: number, dur: number, o: NoiseOpts): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.freq ?? 1000, start);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), start + dur);
    f.Q.value = o.q ?? 0.7;
    const gain = envelope(ctx, start, dur, o.vol ?? 0.2, 0.003);
    src.connect(f);
    f.connect(gain);
    gain.connect(this.sfx);
    src.start(start, Math.random() * 0.5);
    src.stop(start + dur + 0.05);
  }
}

function envelope(ctx: AudioContext, start: number, dur: number, vol: number, attack: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  return g;
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * A small original, upbeat loop: I - V - vi - IV in C major at 108 BPM. Bass on the roots,
 * plucked off-beat chords, soft hats and a simple melody from chord tones. Scheduled a little
 * ahead with a timer, the usual Web Audio pattern.
 */
class MusicLoop {
  private timer: number | null = null;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private step = 0;
  private nextTime = 0;
  private variant: MusicVariant = { bpm: 108, transpose: 0, minor: false, lead: 'sine', hats: 0.8 };
  /** Christmas theme: bell melody and sleigh bells (takes effect at the next note). */
  christmas = false;
  private pending: MusicVariant | null = null;
  /** Chord roots (MIDI) and tones for C, G, Am, F (major) or Am, F, C, G (minor feel). */
  private static readonly MAJOR = [
    { root: 48, tones: [60, 64, 67] },
    { root: 43, tones: [59, 62, 67] },
    { root: 45, tones: [60, 64, 69] },
    { root: 41, tones: [60, 65, 69] },
  ];
  private static readonly MINOR = [
    { root: 45, tones: [57, 60, 64] },
    { root: 41, tones: [57, 60, 65] },
    { root: 48, tones: [55, 60, 64] },
    { root: 43, tones: [55, 59, 62] },
  ];
  /** Melody per bar as offsets into the chord tones (+12 = octave up), -1 = rest. 16 steps. */
  private static readonly MELODY = [
    [0, -1, 1, -1, 2, -1, 1, -1, 12, -1, 2, -1, 1, -1, -1, -1],
    [2, -1, 1, -1, 0, -1, 1, -1, 2, -1, -1, 1, 0, -1, -1, -1],
    [0, -1, 2, -1, 12, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1],
    [1, -1, 0, -1, 1, -1, 2, -1, 12, -1, -1, -1, 2, -1, -1, -1],
  ];

  get playing(): boolean {
    return this.timer !== null;
  }

  start(ctx: AudioContext, out: GainNode, noise: AudioBuffer): void {
    if (this.playing) return;
    this.ctx = ctx;
    this.out = out;
    this.noise = noise;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  /** Takes effect at the start of the next bar so the groove never stumbles. */
  setVariant(variant: MusicVariant): void {
    this.pending = variant;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    // After a long pause (hidden tab) do not try to catch up.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.12) {
      if (this.step % 16 === 0 && this.pending) {
        this.variant = this.pending;
        this.pending = null;
      }
      const sixteenth = 60 / this.variant.bpm / 4;
      this.playStep(this.step, this.nextTime, sixteenth);
      this.nextTime += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, t: number, len: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const v = this.variant;
    const base = (v.minor ? MusicLoop.MINOR : MusicLoop.MAJOR)[bar];
    const chord = { root: base.root + v.transpose, tones: base.tones.map((n) => n + v.transpose) };
    // Bass: root on 1 and 3, octave bounce on the "and" of 2 and 4.
    if (s === 0 || s === 8) this.note(chord.root, t, len * 3, 'triangle', 0.5);
    if (s === 6 || s === 14) this.note(chord.root + 12, t, len * 1.5, 'triangle', 0.3);
    // Off-beat chord plucks.
    if (s === 4 || s === 12) chord.tones.forEach((n) => this.note(n, t, len * 1.4, 'square', 0.06, 1800));
    // Hats on every eighth, accented off-beats (sleigh bells at Christmas, also on calm variants).
    if (this.christmas) {
      if (s % 2 === 0) this.jingle(t, (s % 4 === 2 ? 0.2 : 0.1) * Math.max(0.6, v.hats));
    } else if (s % 2 === 0 && v.hats > 0) this.hat(t, (s % 4 === 2 ? 0.12 : 0.06) * v.hats);
    // Melody.
    const m = MusicLoop.MELODY[bar][s];
    if (m >= 0) {
      const n = m >= 12 ? chord.tones[0] + 12 : chord.tones[m];
      if (this.christmas) this.bell(n + 12, t, len * 4, 0.1);
      else this.note(n + 12, t, len * 1.8, v.lead, v.lead === 'square' ? 0.06 : 0.16, v.lead === 'square' ? 2400 : undefined);
      this.note(n + 24, t, len * 0.8, 'triangle', 0.03);
    }
  }

  /** A small bell: a pure tone with a quick, bright inharmonic partial (glockenspiel like). */
  private bell(midi: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    for (const [ratio, level, length] of [
      [1, vol, dur],
      [2.76, vol * 0.3, dur * 0.35],
    ] as Array<[number, number, number]>) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      const g = envelope(ctx, t, length, level, 0.003);
      osc.connect(g);
      g.connect(this.out!);
      osc.start(t);
      osc.stop(t + length + 0.05);
    }
  }

  /** Sleigh bells: a short shake of bright band-passed noise. */
  private jingle(t: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 8500;
    f.Q.value = 1.6;
    const g = envelope(ctx, t, 0.1, vol, 0.004);
    src.connect(f);
    f.connect(g);
    g.connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.14);
  }

  private note(midi: number, t: number, dur: number, type: OscillatorType, vol: number, filter?: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const g = envelope(ctx, t, dur, vol, 0.008);
    let node: AudioNode = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.out!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private hat(t: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = envelope(ctx, t, 0.04, vol, 0.002);
    src.connect(f);
    f.connect(g);
    g.connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);
  }
}

/** The single audio engine for the whole game. */
export const audio = new AudioEngine();
