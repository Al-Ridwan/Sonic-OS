import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';
import { recordSessionEvent } from '../studio/sessionRecorder';

export type SubtractiveWave = OscillatorType;
export type SubtractiveFilter = BiquadFilterType;

export interface SubtractiveParams {
  wave: SubtractiveWave;
  cutoff: number;
  resonance: number;
  filterType: SubtractiveFilter;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  detune: number;
}

export const DEFAULT_SUBTRACTIVE: SubtractiveParams = {
  wave: 'sawtooth',
  cutoff: 1800,
  resonance: 4,
  filterType: 'lowpass',
  attack: 0.02,
  decay: 0.18,
  sustain: 0.62,
  release: 0.28,
  detune: 8,
};

const PARAMS_KEY = 'sonic-os-subtractive-v1';
const voices = new Map<number, { stop: () => void }>();
let cachedParams: SubtractiveParams | null = null;

export function loadSubtractiveParams(): SubtractiveParams {
  if (cachedParams) return cachedParams;
  try {
    const raw = localStorage.getItem(PARAMS_KEY);
    cachedParams = raw
      ? { ...DEFAULT_SUBTRACTIVE, ...(JSON.parse(raw) as Partial<SubtractiveParams>) }
      : { ...DEFAULT_SUBTRACTIVE };
  } catch {
    cachedParams = { ...DEFAULT_SUBTRACTIVE };
  }
  return cachedParams;
}

export function saveSubtractiveParams(params: SubtractiveParams): void {
  cachedParams = params;
  try {
    localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
  } catch {
    // ignore
  }
}

function applyEnvelope(gain: GainNode, t0: number, peak: number, params: SubtractiveParams, holdSec: number): number {
  const attack = Math.max(0.004, params.attack);
  const decay = Math.max(0.01, params.decay);
  const sustain = Math.max(0.0001, peak * params.sustain);
  const release = Math.max(0.02, params.release);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  gain.gain.exponentialRampToValueAtTime(sustain, t0 + attack + decay);
  const releaseAt = t0 + Math.max(attack + decay, holdSec);
  gain.gain.setValueAtTime(sustain, releaseAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, releaseAt + release);
  return releaseAt + release;
}

export function playSubtractiveNote(
  midi: number,
  durationSec = 1.2,
  velocity = 100,
  params = loadSubtractiveParams(),
  delaySec = 0,
  a4Hz = 440
): void {
  recordSessionEvent({ track: 'synth', kind: 'note', midi: [midi], durationMs: durationSec * 1000 });
  const ctx = getAudioContext();
  const dest = getChannelInput('synth', ctx);
  const t0 = ctx.currentTime + Math.max(0, delaySec);
  const freq = midiToFreq(midi, a4Hz);
  const clampedVel = Math.max(1, Math.min(127, velocity));
  const peak = Math.max(0.04, (clampedVel / 127) * 0.2);

  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  oscA.type = params.wave;
  oscB.type = params.wave;
  oscA.frequency.setValueAtTime(freq, t0);
  oscB.frequency.setValueAtTime(freq, t0);
  oscB.detune.setValueAtTime(params.detune, t0);
  filter.type = params.filterType;
  filter.frequency.setValueAtTime(params.cutoff, t0);
  filter.Q.setValueAtTime(params.resonance, t0);
  const stopAt = applyEnvelope(gain, t0, peak, params, durationSec);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain).connect(dest);
  oscA.start(t0);
  oscB.start(t0);
  oscA.stop(stopAt + 0.02);
  oscB.stop(stopAt + 0.02);
}

export function subtractiveNoteOn(
  midi: number,
  velocity = 100,
  params = loadSubtractiveParams(),
  a4Hz = 440
): void {
  recordSessionEvent({ track: 'synth', kind: 'note', midi: [midi], durationMs: 400 });
  subtractiveNoteOff(midi);
  const ctx = getAudioContext();
  const dest = getChannelInput('synth', ctx);
  const t0 = ctx.currentTime;
  const freq = midiToFreq(midi, a4Hz);
  const clampedVel = Math.max(1, Math.min(127, velocity));
  const peak = Math.max(0.04, (clampedVel / 127) * 0.2);
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  oscA.type = params.wave;
  oscB.type = params.wave;
  oscA.frequency.setValueAtTime(freq, t0);
  oscB.frequency.setValueAtTime(freq, t0);
  oscB.detune.setValueAtTime(params.detune, t0);
  filter.type = params.filterType;
  filter.frequency.setValueAtTime(params.cutoff, t0);
  filter.Q.value = params.resonance;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + Math.max(0.004, params.attack));
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * params.sustain), t0 + params.attack + params.decay);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain).connect(dest);
  oscA.start(t0);
  oscB.start(t0);
  voices.set(midi, {
    stop: () => {
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.setTargetAtTime(0.0001, now, Math.max(0.02, params.release) / 3);
        oscA.stop(now + params.release + 0.05);
        oscB.stop(now + params.release + 0.05);
      } catch {
        // already stopped
      }
    },
  });
}

export function subtractiveNoteOff(midi: number): void {
  const voice = voices.get(midi);
  if (!voice) return;
  voice.stop();
  voices.delete(midi);
}

export function allSubtractiveNotesOff(): void {
  voices.forEach(v => v.stop());
  voices.clear();
}
