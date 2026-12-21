import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';

export type InstrumentMode = 'guitar' | 'piano';
export type StrumMode = 'down' | 'up' | 'arpeggio' | 'block';
export type SoundVoice =
  | 'acoustic-guitar'
  | 'electric-guitar'
  | 'nylon-guitar'
  | 'grand-piano'
  | 'epiano'
  | 'kalimba'
  | 'synth-pad'
  | 'organ'
  | 'bass';

export const SOUND_VOICE_OPTIONS: { id: SoundVoice; label: string }[] = [
  { id: 'acoustic-guitar', label: 'Acoustic Guitar' },
  { id: 'electric-guitar', label: 'Electric Guitar' },
  { id: 'nylon-guitar', label: 'Nylon Guitar' },
  { id: 'grand-piano', label: 'Grand Piano' },
  { id: 'epiano', label: 'Electric Piano' },
  { id: 'kalimba', label: 'Kalimba (Thumb Piano)' },
  { id: 'synth-pad', label: 'Neon Synth Pad' },
  { id: 'organ', label: 'B3 Organ' },
  { id: 'bass', label: 'Electric Bass' },
];

let activeGlobalVoice: SoundVoice | null = null;
let globalA4Hz = 440;

export function setGlobalSoundVoice(v: SoundVoice | null): void {
  activeGlobalVoice = v;
}

export function setGlobalA4Hz(hz: number): void {
  globalA4Hz = Math.max(430, Math.min(450, Math.round(hz)));
}

let sharedReverbInput: GainNode | null = null;
let sharedMasterGain: GainNode | null = null;
let masterSynthVolume = 0.85;

export function setMasterSynthVolume(vol: number): void {
  masterSynthVolume = Math.max(0, Math.min(1, vol));
  if (sharedMasterGain) {
    try {
      sharedMasterGain.gain.setTargetAtTime(
        masterSynthVolume,
        sharedMasterGain.context.currentTime,
        0.04
      );
    } catch {
      sharedMasterGain.gain.value = masterSynthVolume;
    }
  }
}

export function getMasterSynthVolume(): number {
  return masterSynthVolume;
}

function getMasterBus(ctx: AudioContext): AudioNode {
  if (sharedReverbInput && sharedReverbInput.context === ctx) {
    return sharedReverbInput;
  }
  const input = ctx.createGain();
  const dry = ctx.createGain();
  dry.gain.value = 0.86;

  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  const d1 = ctx.createDelay(0.5);
  const d2 = ctx.createDelay(0.5);
  d1.delayTime.value = 0.037;
  d2.delayTime.value = 0.061;
  const fb1 = ctx.createGain();
  const fb2 = ctx.createGain();
  fb1.gain.value = 0.32;
  fb2.gain.value = 0.28;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2600;

  // Master soft-knee limiter + volume fader prevents clipping when Drone + Metronome + Backing Band + Chords stack
  const masterOut = ctx.createGain();
  masterOut.gain.value = masterSynthVolume;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 12;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  masterOut.connect(limiter).connect(ctx.destination);

  input.connect(dry).connect(masterOut);
  input.connect(d1).connect(damp);
  input.connect(d2).connect(damp);
  d1.connect(fb1).connect(d2);
  d2.connect(fb2).connect(d1);
  damp.connect(wet).connect(masterOut);

  sharedReverbInput = input;
  sharedMasterGain = masterOut;
  return input;
}

function playKarplusStrongPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number,
  brightness = 0.55,
  maxCutoff = 5600
): void {
  const sr = ctx.sampleRate;
  // Exact Karplus-Strong tuning: 2-point average 0.5*(cur+next) adds a 0.5-sample phase delay,
  // so effective resonant period is (periodSamples + 0.5) samples. Compensate via playbackRate for 0.0-cent accuracy!
  const exactPeriod = sr / freq;
  const periodSamples = Math.max(8, Math.round(exactPeriod - 0.5));
  const rateComp = (periodSamples + 0.5) / exactPeriod;
  const totalSamples = Math.floor(sr * durationSec * Math.max(1, rateComp));
  const buffer = ctx.createBuffer(1, totalSamples, sr);
  const out = buffer.getChannelData(0);

  // Excitation burst: lowpass-shaped noise with DC removal & peak normalization for full, consistent loudness
  const ring = new Float32Array(periodSamples);
  let last = 0;
  let sum = 0;
  for (let i = 0; i < periodSamples; i++) {
    const white = Math.random() * 2 - 1;
    last = brightness * white + (1 - brightness) * last;
    ring[i] = last;
    sum += last;
  }
  const mean = sum / periodSamples;
  let maxAbs = 0.001;
  for (let i = 0; i < periodSamples; i++) {
    ring[i] -= mean;
    const a = Math.abs(ring[i]);
    if (a > maxAbs) maxAbs = a;
  }
  const normScale = 0.95 / maxAbs;
  for (let i = 0; i < periodSamples; i++) {
    ring[i] *= normScale;
  }

  // Natural string decay (single decay curve — no double-attenuation from gain ramp)
  const decay = Math.min(0.9986, Math.pow(0.018, periodSamples / totalSamples));
  let ptr = 0;
  for (let i = 0; i < totalSamples; i++) {
    const cur = ring[ptr];
    const next = ring[(ptr + 1) % periodSamples];
    out[i] = cur;
    ring[ptr] = 0.5 * (cur + next) * decay;
    ptr = (ptr + 1) % periodSamples;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rateComp;

  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(Math.min(maxCutoff, freq * 12), ctx.currentTime + delaySec);
  bodyFilter.frequency.exponentialRampToValueAtTime(
    Math.max(580, freq * 2.4),
    ctx.currentTime + delaySec + durationSec
  );

  const gain = ctx.createGain();
  const t0 = ctx.currentTime + delaySec;
  const targetGain = gainPeak * 2.35;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(targetGain, t0 + 0.004);
  gain.gain.setValueAtTime(targetGain, t0 + durationSec * 0.72);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

  src.connect(bodyFilter).connect(gain).connect(dest);
  src.start(t0);
  src.stop(t0 + durationSec + 0.04);
}

function playOscVoice(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number,
  voice: SoundVoice
): void {
  const t0 = ctx.currentTime + delaySec;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  const actualFreq = voice === 'bass' ? freq * 0.5 : freq;

  if (voice === 'epiano') {
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(actualFreq, t0);
    osc2.frequency.setValueAtTime(actualFreq * 3, t0);
    g2.gain.value = 0.14;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, t0);
    filter.frequency.exponentialRampToValueAtTime(650, t0 + durationSec);
  } else if (voice === 'synth-pad') {
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(actualFreq, t0);
    osc2.frequency.setValueAtTime(actualFreq, t0);
    osc1.detune.setValueAtTime(-7, t0);
    osc2.detune.setValueAtTime(7, t0);
    g2.gain.value = 0.7;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, t0);
    filter.frequency.exponentialRampToValueAtTime(520, t0 + durationSec);
  } else if (voice === 'organ') {
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(actualFreq, t0);
    osc2.frequency.setValueAtTime(actualFreq * 2, t0);
    g2.gain.value = 0.35;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, t0);
  } else if (voice === 'bass') {
    osc1.type = 'sawtooth';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(actualFreq, t0);
    osc2.frequency.setValueAtTime(actualFreq, t0);
    g2.gain.value = 0.6;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, t0);
    filter.frequency.exponentialRampToValueAtTime(190, t0 + durationSec);
  } else {
    // Grand piano default
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(actualFreq, t0);
    osc2.frequency.setValueAtTime(actualFreq * 2, t0);
    g2.gain.value = 0.24;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5400, actualFreq * 11), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(460, actualFreq * 2.1), t0 + durationSec);
  }

  const attack = voice === 'synth-pad' ? 0.14 : 0.014;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.5, t0 + durationSec * 0.38);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  filter.connect(gain).connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + durationSec + 0.05);
  osc2.stop(t0 + durationSec + 0.05);
}

function resolveVoice(instrument: InstrumentMode): SoundVoice {
  if (activeGlobalVoice) return activeGlobalVoice;
  return instrument === 'guitar' ? 'acoustic-guitar' : 'grand-piano';
}

function playKalimbaPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number
): void {
  const t0 = ctx.currentTime + delaySec;
  // Pure singing sine fundamental (resonant hollow wood body)
  const fund = ctx.createOscillator();
  const fundGain = ctx.createGain();
  fund.type = 'sine';
  fund.frequency.setValueAtTime(freq, t0);
  fundGain.gain.setValueAtTime(0.0001, t0);
  fundGain.gain.exponentialRampToValueAtTime(gainPeak * 1.15, t0 + 0.006);
  fundGain.gain.exponentialRampToValueAtTime(gainPeak * 0.45, t0 + 0.35);
  fundGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(2.8, durationSec));
  fund.connect(fundGain).connect(dest);

  // Characteristic metallic tine overtone (~2.76x inharmonic cantilever mode, decays fast)
  const chime = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  chime.type = 'sine';
  chime.frequency.setValueAtTime(freq * 2.76, t0);
  chimeGain.gain.setValueAtTime(0.0001, t0);
  chimeGain.gain.exponentialRampToValueAtTime(gainPeak * 0.34, t0 + 0.003);
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
  chime.connect(chimeGain).connect(dest);

  // Warm 2nd harmonic body shimmer
  const h2 = ctx.createOscillator();
  const h2Gain = ctx.createGain();
  h2.type = 'triangle';
  h2.frequency.setValueAtTime(freq * 2, t0);
  h2Gain.gain.setValueAtTime(0.0001, t0);
  h2Gain.gain.exponentialRampToValueAtTime(gainPeak * 0.14, t0 + 0.005);
  h2Gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
  h2.connect(h2Gain).connect(dest);

  fund.start(t0);
  chime.start(t0);
  h2.start(t0);
  const stopAt = t0 + Math.min(2.85, durationSec + 0.05);
  fund.stop(stopAt);
  chime.stop(t0 + 0.18);
  h2.stop(t0 + 0.5);
}

function triggerVoice(
  ctx: AudioContext,
  bus: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number,
  voice: SoundVoice
): void {
  if (voice === 'acoustic-guitar') {
    playKarplusStrongPluck(ctx, bus, freq, delaySec, durationSec, gainPeak, 0.55, 5200);
  } else if (voice === 'electric-guitar') {
    playKarplusStrongPluck(ctx, bus, freq, delaySec, durationSec, gainPeak, 0.78, 6500);
  } else if (voice === 'nylon-guitar') {
    playKarplusStrongPluck(ctx, bus, freq, delaySec, durationSec, gainPeak, 0.32, 2900);
  } else if (voice === 'kalimba') {
    playKalimbaPluck(ctx, bus, freq, delaySec, durationSec, gainPeak);
  } else {
    playOscVoice(ctx, bus, freq, delaySec, durationSec, gainPeak, voice);
  }
}

export function playKalimbaNotes(midiNotes: number[], glideMs = 45): void {
  if (midiNotes.length === 0) return;
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const perNoteGain = Math.min(0.18, 0.52 / Math.max(2, midiNotes.length));
  midiNotes.forEach((m, idx) => {
    playKalimbaPluck(ctx, bus, midiToFreq(m, globalA4Hz), (idx * glideMs) / 1000, 2.5, perNoteGain);
  });
}

// Polyphonic real-time MIDI noteOn / noteOff voice pool (respects key hold & sustain pedal)
const activeMidiVoices = new Map<number, { stop: () => void }>();

export function midiNoteOn(
  midi: number,
  instrument: InstrumentMode,
  velocity = 100
): void {
  // Retrigger cleanly if already held
  const existing = activeMidiVoices.get(midi);
  if (existing) {
    existing.stop();
    activeMidiVoices.delete(midi);
  }
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const t0 = ctx.currentTime;
  const freq = midiToFreq(midi, globalA4Hz);
  const voice = resolveVoice(instrument);
  const gainPeak = Math.max(0.05, (velocity / 127) * 0.22);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = voice === 'synth-pad' || voice === 'organ' ? 'sawtooth' : 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);
  osc2.frequency.setValueAtTime(voice === 'kalimba' ? freq * 2.76 : freq * 2, t0);
  g2.gain.value = voice === 'epiano' ? 0.3 : voice === 'kalimba' ? 0.25 : 0.22;

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(5400, freq * 9), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.4), t0 + 1.8);

  const attack = voice === 'synth-pad' ? 0.12 : 0.008;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.62, t0 + 0.55);

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  filter.connect(gain).connect(bus);

  osc1.start(t0);
  osc2.start(t0);

  let stopped = false;
  activeMidiVoices.set(midi, {
    stop: () => {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.055);
        osc1.stop(now + 0.25);
        osc2.stop(now + 0.25);
      } catch {
        // ignore already-stopped oscillators
      }
    },
  });
}

export function midiNoteOff(midi: number): void {
  const voice = activeMidiVoices.get(midi);
  if (voice) {
    voice.stop();
    activeMidiVoices.delete(midi);
  }
}

export function allMidiNotesOff(): void {
  activeMidiVoices.forEach(v => v.stop());
  activeMidiVoices.clear();
}

export function playSingleNote(
  midi: number,
  instrument: InstrumentMode,
  durationSec = 2.4,
  gainPeak = 0.15
): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  triggerVoice(ctx, bus, midiToFreq(midi, globalA4Hz), 0, durationSec, gainPeak, resolveVoice(instrument));
}

export function playChordAudio(
  midiNotes: number[],
  instrument: InstrumentMode,
  durationOverride?: number,
  strumMode: StrumMode = 'down'
): void {
  if (midiNotes.length === 0) return;
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const voice = resolveVoice(instrument);
  const dur = durationOverride ?? (instrument === 'guitar' ? 3.3 : 3.5);
  const ordered = strumMode === 'up' ? [...midiNotes].reverse() : midiNotes;
  const step =
    strumMode === 'block'
      ? 0.005
      : strumMode === 'arpeggio'
        ? 0.16
        : instrument === 'guitar'
          ? 0.048
          : 0.016;
  const perNoteGain = Math.min(0.2, 0.72 / Math.max(3, ordered.length));

  ordered.forEach((m, idx) => {
    triggerVoice(ctx, bus, midiToFreq(m, globalA4Hz), idx * step, dur, perNoteGain, voice);
  });
}

export function playScaleAudio(midiNotes: number[], instrument: InstrumentMode): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const voice = resolveVoice(instrument);
  midiNotes.forEach((m, idx) => {
    triggerVoice(ctx, bus, midiToFreq(m, globalA4Hz), idx * 0.24, 0.85, 0.14, voice);
  });
}

export function playIntervalAudio(rootMidi: number, semitones: number, instrument: InstrumentMode): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const voice = resolveVoice(instrument);
  triggerVoice(ctx, bus, midiToFreq(rootMidi, globalA4Hz), 0, 1.45, 0.15, voice);
  triggerVoice(ctx, bus, midiToFreq(rootMidi + semitones, globalA4Hz), 0.55, 1.75, 0.15, voice);
}

export function playReferenceTone(freq: number, durationSec = 2.4): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  playKarplusStrongPluck(ctx, bus, freq, 0, durationSec, 0.16);
}
