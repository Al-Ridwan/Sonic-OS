import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';
import { recordSessionEvent } from '../studio/sessionRecorder';

export type DrumKitId = 'acoustic' | '808' | 'lofi' | 'house';

export type DrumPadId =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'closedHat'
  | 'openHat'
  | 'tom'
  | 'rim'
  | 'crash';

export interface DrumPadMeta {
  id: DrumPadId;
  label: string;
  short: string;
  keyHint: string;
  color: string;
}

export const DRUM_PADS: DrumPadMeta[] = [
  { id: 'kick', label: 'Kick Drum', short: 'KICK', keyHint: '1', color: '#00f0ff' },
  { id: 'snare', label: 'Snare Drum', short: 'SNARE', keyHint: '2', color: '#d078ff' },
  { id: 'clap', label: 'Hand Clap', short: 'CLAP', keyHint: '3', color: '#f472b6' },
  { id: 'closedHat', label: 'Closed Hi-Hat', short: 'CHH', keyHint: '4', color: '#00ff9d' },
  { id: 'openHat', label: 'Open Hi-Hat', short: 'OHH', keyHint: '5', color: '#38bdf8' },
  { id: 'tom', label: 'Rack / Floor Tom', short: 'TOM', keyHint: '6', color: '#fbbf24' },
  { id: 'rim', label: 'Rimshot / Ride', short: 'RIM', keyHint: '7', color: '#a78bfa' },
  { id: 'crash', label: 'Crash Cymbal', short: 'CRASH', keyHint: '8', color: '#fb7185' },
];

export const DRUM_KITS: { id: DrumKitId; label: string }[] = [
  { id: 'acoustic', label: 'Acoustic Studio Kit' },
  { id: '808', label: '808 Trap / Sub' },
  { id: 'lofi', label: 'Lo-Fi Boom Bap' },
  { id: 'house', label: 'Electronic House' },
];

// 0 = off, 1 = normal, 2 = accent
export type DrumGrid = Record<DrumPadId, number[]>;

export interface DrumPreset {
  id: string;
  name: string;
  kit: DrumKitId;
  bpm: number;
  swing: number;
  grid: DrumGrid;
}

function emptyRow(): number[] {
  return Array(16).fill(0);
}

export function createEmptyGrid(): DrumGrid {
  return {
    kick: emptyRow(),
    snare: emptyRow(),
    clap: emptyRow(),
    closedHat: emptyRow(),
    openHat: emptyRow(),
    tom: emptyRow(),
    rim: emptyRow(),
    crash: emptyRow(),
  };
}

function makeGrid(partial: Partial<Record<DrumPadId, number[]>>): DrumGrid {
  return { ...createEmptyGrid(), ...partial };
}

export const DRUM_PRESETS: DrumPreset[] = [
  {
    id: 'boom-bap',
    name: 'Hip-Hop Boom Bap',
    kit: 'lofi',
    bpm: 90,
    swing: 22,
    grid: makeGrid({
      kick:      [2,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
      snare:     [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
      closedHat: [2,0,1,0, 2,0,1,0, 2,0,1,0, 2,0,1,0],
      openHat:   [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    }),
  },
  {
    id: 'trap-808',
    name: 'Trap 808',
    kit: '808',
    bpm: 136,
    swing: 0,
    grid: makeGrid({
      kick:      [2,0,0,0, 0,0,1,0, 0,0,2,0, 0,1,0,0],
      clap:      [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
      snare:     [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
      closedHat: [1,1,1,1, 1,1,2,1, 1,1,1,1, 2,1,1,1],
      openHat:   [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0],
    }),
  },
  {
    id: 'classic-rock',
    name: 'Classic Acoustic Rock',
    kit: 'acoustic',
    bpm: 116,
    swing: 0,
    grid: makeGrid({
      kick:      [2,0,0,0, 0,0,0,0, 2,0,1,0, 0,0,0,0],
      snare:     [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
      closedHat: [2,0,1,0, 2,0,1,0, 2,0,1,0, 2,0,1,0],
      crash:     [2,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    }),
  },
  {
    id: 'funk-pocket',
    name: 'Funky Pocket',
    kit: 'acoustic',
    bpm: 104,
    swing: 14,
    grid: makeGrid({
      kick:      [2,0,0,1, 0,0,1,0, 0,0,2,0, 0,0,0,0],
      snare:     [0,0,0,0, 2,0,0,1, 0,1,0,0, 2,0,0,0],
      closedHat: [2,1,1,1, 2,1,1,0, 2,1,1,1, 2,1,1,0],
      openHat:   [0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,0,1],
    }),
  },
  {
    id: 'house-4x4',
    name: 'Electronic House (4-on-Floor)',
    kit: 'house',
    bpm: 124,
    swing: 8,
    grid: makeGrid({
      kick:      [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
      clap:      [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
      closedHat: [1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,0,1],
      openHat:   [0,0,2,0, 0,0,2,0, 0,0,2,0, 0,0,2,0],
    }),
  },
  {
    id: 'lofi-chill',
    name: 'Lo-Fi Study Chill',
    kit: 'lofi',
    bpm: 78,
    swing: 28,
    grid: makeGrid({
      kick:      [2,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
      snare:     [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
      closedHat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      rim:       [0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,1,0],
    }),
  },
  {
    id: 'reggae-one-drop',
    name: 'Reggae One-Drop',
    kit: 'acoustic',
    bpm: 86,
    swing: 18,
    grid: makeGrid({
      kick:      [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
      rim:       [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
      closedHat: [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0],
      tom:       [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,1],
    }),
  },
  {
    id: 'bossa-nova',
    name: 'Bossa Nova Groove',
    kit: 'acoustic',
    bpm: 122,
    swing: 0,
    grid: makeGrid({
      kick:      [2,0,0,1, 2,0,0,1, 2,0,0,1, 2,0,0,1],
      rim:       [2,0,0,2, 0,0,2,0, 0,0,2,0, 0,2,0,0],
      closedHat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    }),
  },
  {
    id: 'afrobeat',
    name: 'Afrobeat Dance',
    kit: 'house',
    bpm: 112,
    swing: 10,
    grid: makeGrid({
      kick:      [2,0,0,0, 0,0,1,0, 2,0,0,0, 0,0,1,0],
      rim:       [0,0,0,2, 0,0,2,0, 0,0,0,2, 0,0,2,0],
      closedHat: [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1],
      tom:       [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,1],
    }),
  },
  {
    id: 'metal-double',
    name: 'Metal Double-Kick',
    kit: 'acoustic',
    bpm: 144,
    swing: 0,
    grid: makeGrid({
      kick:      [2,1,2,1, 0,0,2,1, 2,1,2,1, 0,0,2,1],
      snare:     [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
      crash:     [2,0,0,0, 1,0,0,0, 2,0,0,0, 1,0,0,0],
    }),
  },
];

let cachedNoiseBuf: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) return cachedNoiseBuf;
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  cachedNoiseBuf = buf;
  return buf;
}

export function triggerDrumPad(
  pad: DrumPadId,
  kit: DrumKitId = 'acoustic',
  volume = 0.85,
  accent = false,
  scheduledTime?: number
): void {
  const ctx = getAudioContext();
  const dest = getChannelInput('drums', ctx);
  const t = scheduledTime ?? ctx.currentTime;
  const v = Math.max(0.05, Math.min(1.2, volume * (accent ? 1.18 : 0.86)));
  recordSessionEvent({ track: 'drums', kind: 'drum', pad });

  if (pad === 'kick') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const startHz = kit === '808' ? 125 : kit === 'house' ? 165 : kit === 'lofi' ? 115 : 150;
    const endHz = kit === '808' ? 38 : kit === 'lofi' ? 46 : 42;
    const decay = kit === '808' ? 0.55 : kit === 'lofi' ? 0.24 : 0.28;
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.085);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.75 * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + decay + 0.03);
    return;
  }

  if (pad === 'snare') {
    // Noise wire snap
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = kit === 'lofi' ? 'bandpass' : 'highpass';
    hp.frequency.setValueAtTime(kit === 'lofi' ? 1200 : 1600, t);
    const ng = ctx.createGain();
    const dur = kit === 'lofi' ? 0.14 : 0.2;
    ng.gain.setValueAtTime(0.38 * v, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(hp).connect(ng).connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.02);

    // Drum shell tone
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(kit === '808' ? 210 : 185, t);
    body.frequency.exponentialRampToValueAtTime(110, t + 0.09);
    bg.gain.setValueAtTime(0.35 * v, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    body.connect(bg).connect(dest);
    body.start(t);
    body.stop(t + 0.14);
    return;
  }

  if (pad === 'clap') {
    // 3 rapid micro-bursts for authentic hand clap
    [0, 0.012, 0.024].forEach((offset, idx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(kit === 'house' ? 1450 : 1200, t + offset);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      const dur = idx === 2 ? 0.18 : 0.035;
      g.gain.setValueAtTime(0.34 * v, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      noise.connect(bp).connect(g).connect(dest);
      noise.start(t + offset);
      noise.stop(t + offset + dur + 0.02);
    });
    return;
  }

  if (pad === 'closedHat' || pad === 'openHat') {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(kit === 'lofi' ? 5200 : 7400, t);
    const g = ctx.createGain();
    const dur = pad === 'openHat' ? 0.34 : 0.055;
    g.gain.setValueAtTime((pad === 'openHat' ? 0.24 : 0.2) * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(hp).connect(g).connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.02);
    return;
  }

  if (pad === 'tom') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kit === '808' ? 160 : 195, t);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.22);
    g.gain.setValueAtTime(0.5 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + 0.3);
    return;
  }

  if (pad === 'rim') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.035);
    g.gain.setValueAtTime(0.32 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + 0.07);
    return;
  }

  // crash cymbal
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4800, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.28 * v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
  noise.connect(hp).connect(g).connect(dest);
  noise.start(t);
  noise.stop(t + 0.9);
}
