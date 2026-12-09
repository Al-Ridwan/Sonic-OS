import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';

export type InstrumentMode = 'guitar' | 'piano';
export type StrumMode = 'down' | 'up' | 'arpeggio' | 'block';

let sharedReverbInput: GainNode | null = null;

function getMasterBus(ctx: AudioContext): AudioNode {
  if (sharedReverbInput && sharedReverbInput.context === ctx) {
    return sharedReverbInput;
  }
  const input = ctx.createGain();
  const dry = ctx.createGain();
  dry.gain.value = 0.86;

  // Lightweight procedural stereo room reverb via dual feedback delays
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

  input.connect(dry).connect(ctx.destination);
  input.connect(d1).connect(damp);
  input.connect(d2).connect(damp);
  d1.connect(fb1).connect(d2);
  d2.connect(fb2).connect(d1);
  damp.connect(wet).connect(ctx.destination);

  sharedReverbInput = input;
  return input;
}

/**
 * Procedural Karplus-Strong plucked string synthesis in Web Audio (zero external samples).
 */
function playKarplusStrongPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number
): void {
  const sr = ctx.sampleRate;
  const periodSamples = Math.max(8, Math.round(sr / freq));
  const totalSamples = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(1, totalSamples, sr);
  const out = buffer.getChannelData(0);

  // Warm filtered noise burst for initial pick excitation
  const ring = new Float32Array(periodSamples);
  let last = 0;
  for (let i = 0; i < periodSamples; i++) {
    const white = Math.random() * 2 - 1;
    // Slight low-pass smoothing on pick excitation for warm acoustic tone
    last = 0.55 * white + 0.45 * last;
    ring[i] = last;
  }

  // Decay factor tuned for ~3.2-3.5s natural ring-out
  const decay = Math.min(0.9978, Math.pow(0.004, periodSamples / totalSamples));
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

  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(Math.min(5200, freq * 10), ctx.currentTime + delaySec);
  bodyFilter.frequency.exponentialRampToValueAtTime(
    Math.max(480, freq * 2.2),
    ctx.currentTime + delaySec + durationSec
  );

  const gain = ctx.createGain();
  const t0 = ctx.currentTime + delaySec;
  gain.gain.setValueAtTime(gainPeak * 1.45, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

  src.connect(bodyFilter).connect(gain).connect(dest);
  src.start(t0);
  src.stop(t0 + durationSec + 0.04);
}

function playPianoVoice(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  delaySec: number,
  durationSec: number,
  gainPeak: number
): void {
  const t0 = ctx.currentTime + delaySec;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc3 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc3.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);
  osc2.frequency.setValueAtTime(freq * 2, t0);
  osc3.frequency.setValueAtTime(freq * 3, t0);

  const g2 = ctx.createGain();
  const g3 = ctx.createGain();
  g2.gain.value = 0.22;
  g3.gain.value = 0.08;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(5400, freq * 11), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 2.1), t0 + durationSec);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.014);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.5, t0 + durationSec * 0.34);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.18, t0 + durationSec * 0.72);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  osc3.connect(g3).connect(filter);
  filter.connect(gain).connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc3.start(t0);
  osc1.stop(t0 + durationSec + 0.05);
  osc2.stop(t0 + durationSec + 0.05);
  osc3.stop(t0 + durationSec + 0.05);
}

export function playSingleNote(
  midi: number,
  instrument: InstrumentMode,
  durationSec = 2.4,
  gainPeak = 0.15
): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const freq = midiToFreq(midi);
  if (instrument === 'guitar') {
    playKarplusStrongPluck(ctx, bus, freq, 0, durationSec, gainPeak);
  } else {
    playPianoVoice(ctx, bus, freq, 0, durationSec, gainPeak);
  }
}

/**
 * Plays a chord with natural ~3.3-3.5s sustained ring-out and selectable strum direction.
 */
export function playChordAudio(
  midiNotes: number[],
  instrument: InstrumentMode,
  durationOverride?: number,
  strumMode: StrumMode = 'down'
): void {
  if (midiNotes.length === 0) return;
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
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
  const perNoteGain = Math.min(0.14, 0.45 / Math.max(3, ordered.length));

  ordered.forEach((m, idx) => {
    const freq = midiToFreq(m);
    if (instrument === 'guitar') {
      playKarplusStrongPluck(ctx, bus, freq, idx * step, dur, perNoteGain);
    } else {
      playPianoVoice(ctx, bus, freq, idx * step, dur, perNoteGain);
    }
  });
}

export function playScaleAudio(midiNotes: number[], instrument: InstrumentMode): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  midiNotes.forEach((m, idx) => {
    const freq = midiToFreq(m);
    if (instrument === 'guitar') {
      playKarplusStrongPluck(ctx, bus, freq, idx * 0.24, 0.85, 0.14);
    } else {
      playPianoVoice(ctx, bus, freq, idx * 0.24, 0.85, 0.14);
    }
  });
}

export function playIntervalAudio(rootMidi: number, semitones: number, instrument: InstrumentMode): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  const play = instrument === 'guitar' ? playKarplusStrongPluck : playPianoVoice;
  play(ctx, bus, midiToFreq(rootMidi), 0, 1.45, 0.15);
  play(ctx, bus, midiToFreq(rootMidi + semitones), 0.55, 1.75, 0.15);
}

export function playReferenceTone(freq: number, durationSec = 2.4): void {
  const ctx = getAudioContext();
  const bus = getMasterBus(ctx);
  playKarplusStrongPluck(ctx, bus, freq, 0, durationSec, 0.16);
}
