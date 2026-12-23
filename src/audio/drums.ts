import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';

export type GrooveId =
  | 'off'
  | 'rock'
  | 'pop'
  | 'blues'
  | 'lofi'
  | 'bossa'
  | 'funk'
  | 'jazz'
  | 'reggae'
  | 'metal'
  | 'country'
  | 'neosoul'
  | 'synthwave';

export interface GroovePattern {
  id: GrooveId;
  label: string;
  // 16-step (16th notes per 4/4 bar) bitmasks: 1 = hit, 2 = accent
  kick: number[];
  snare: number[];
  hat: number[];
  bass: number[]; // 1 = root, 2 = fifth
}

export const GROOVE_PATTERNS: GroovePattern[] = [
  { id: 'off', label: 'No Drums', kick: [], snare: [], hat: [], bass: [] },
  {
    id: 'rock',
    label: 'Classic Rock',
    kick:  [2,0,0,0, 0,0,0,0, 2,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [2,0,1,0, 2,0,1,0, 2,0,1,0, 2,0,1,0],
    bass:  [1,0,1,0, 1,0,2,0, 1,0,1,0, 2,0,1,0],
  },
  {
    id: 'pop',
    label: 'Modern Pop',
    kick:  [2,0,0,0, 0,0,1,0, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    bass:  [1,0,0,0, 0,0,1,0, 2,0,1,0, 0,0,0,0],
  },
  {
    id: 'blues',
    label: 'Blues Shuffle',
    kick:  [2,0,0,1, 0,0,0,0, 2,0,0,1, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [2,0,0,1, 2,0,0,1, 2,0,0,1, 2,0,0,1],
    bass:  [1,0,0,2, 1,0,0,2, 1,0,0,2, 2,0,0,1],
  },
  {
    id: 'lofi',
    label: 'Lo-Fi Boom Bap',
    kick:  [2,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [1,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
  },
  {
    id: 'bossa',
    label: 'Bossa Nova',
    kick:  [2,0,0,1, 2,0,0,1, 2,0,0,1, 2,0,0,1],
    snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 0,1,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [1,0,0,2, 1,0,0,2, 1,0,0,2, 1,0,0,2],
  },
  {
    id: 'funk',
    label: 'Funky Pocket',
    kick:  [2,0,1,0, 0,0,0,1, 0,0,2,0, 0,1,0,0],
    snare: [0,0,0,0, 2,0,0,1, 0,1,0,0, 2,0,0,0],
    hat:   [2,1,1,1, 2,1,1,1, 2,1,1,1, 2,1,1,1],
    bass:  [1,0,1,0, 0,0,2,0, 1,0,0,1, 0,2,0,0],
  },
  {
    id: 'jazz',
    label: 'Jazz Swing',
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,1, 1,0,0,0],
    hat:   [2,0,0,0, 2,0,0,1, 2,0,0,0, 2,0,0,1],
    bass:  [1,0,0,0, 2,0,0,0, 1,0,0,0, 2,0,0,0],
  },
  {
    id: 'reggae',
    label: 'Reggae One-Drop',
    kick:  [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0],
    bass:  [1,0,0,0, 0,0,1,0, 2,0,0,0, 0,0,1,0],
  },
  {
    id: 'metal',
    label: 'Metal Double-Kick',
    kick:  [2,1,2,1, 0,0,2,1, 2,1,2,1, 0,0,2,1],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [2,0,2,0, 2,0,2,0, 2,0,2,0, 2,0,2,0],
    bass:  [1,1,1,1, 1,0,1,1, 1,1,1,1, 2,0,1,1],
  },
  {
    id: 'country',
    label: 'Country Train',
    kick:  [2,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,1,0, 2,0,1,0, 0,0,1,0, 2,0,1,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [1,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
  },
  {
    id: 'neosoul',
    label: 'Neo-Soul Groove',
    kick:  [2,0,0,1, 0,0,0,0, 0,1,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0],
    bass:  [1,0,0,1, 0,0,0,0, 0,2,1,0, 0,0,0,0],
  },
  {
    id: 'synthwave',
    label: 'Synthwave 80s',
    kick:  [2,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0],
  },
];

function triggerKick(ctx: AudioContext, time: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(accent ? 150 : 128, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
  gain.gain.setValueAtTime(accent ? 0.42 : 0.28, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
  osc.connect(gain).connect(getChannelInput('drums', ctx));
  osc.start(time);
  osc.stop(time + 0.24);
}

function triggerSnare(ctx: AudioContext, time: number, accent: boolean) {
  // Noise snap
  const len = Math.floor(ctx.sampleRate * 0.14);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1900, time);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(accent ? 0.22 : 0.12, time);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
  noise.connect(bp).connect(ng).connect(getChannelInput('drums', ctx));
  noise.start(time);
  noise.stop(time + 0.14);

  // Body tone
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(195, time);
  osc.frequency.exponentialRampToValueAtTime(110, time + 0.08);
  og.gain.setValueAtTime(accent ? 0.18 : 0.1, time);
  og.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
  osc.connect(og).connect(getChannelInput('drums', ctx));
  osc.start(time);
  osc.stop(time + 0.1);
}

function triggerHat(ctx: AudioContext, time: number, accent: boolean) {
  const len = Math.floor(ctx.sampleRate * 0.045);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7500, time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(accent ? 0.11 : 0.06, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  src.connect(hp).connect(g).connect(getChannelInput('drums', ctx));
  src.start(time);
  src.stop(time + 0.045);
}

function triggerBass(ctx: AudioContext, time: number, midi: number, durSec: number) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(midiToFreq(midi), time);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(520, time);
  filter.frequency.exponentialRampToValueAtTime(180, time + durSec);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.22, time + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, time + durSec);
  osc.connect(filter).connect(g).connect(getChannelInput('drums', ctx));
  osc.start(time);
  osc.stop(time + durSec + 0.02);
}

export function scheduleGrooveStep(
  grooveId: GrooveId,
  step16: number,
  rootPc: number,
  bpm: number,
  includeBass = true
): void {
  if (grooveId === 'off') return;
  const pat = GROOVE_PATTERNS.find(p => p.id === grooveId);
  if (!pat || pat.kick.length === 0) return;

  const ctx = getAudioContext();
  const t = ctx.currentTime + 0.015;
  const idx = ((step16 % 16) + 16) % 16;

  if (pat.kick[idx]) triggerKick(ctx, t, pat.kick[idx] === 2);
  if (pat.snare[idx]) triggerSnare(ctx, t, pat.snare[idx] === 2);
  if (pat.hat[idx]) triggerHat(ctx, t, pat.hat[idx] === 2);
  if (includeBass && pat.bass[idx]) {
    const bassMidi = 36 + ((rootPc % 12) + 12) % 12 + (pat.bass[idx] === 2 ? 7 : 0);
    const stepDur = (60 / bpm) * 0.45;
    triggerBass(ctx, t, bassMidi, stepDur);
  }
}
