import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';

export type InstrumentMode = 'guitar' | 'piano';

function playVoice(
  freq: number,
  delaySec: number,
  durationSec: number,
  instrument: InstrumentMode,
  gainPeak: number
): void {
  const ctx = getAudioContext();
  const t0 = ctx.currentTime + delaySec;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  if (instrument === 'guitar') {
    // Plucked warm harmonic blend
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 2, t0);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, freq * 8), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.8), t0 + durationSec);
    filter.Q.setValueAtTime(1.2, t0);
  } else {
    // Warm sustained electric/acoustic piano tone
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 2, t0);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5000, freq * 10), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 2.1), t0 + durationSec);
    filter.Q.setValueAtTime(0.7, t0);
  }

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(instrument === 'guitar' ? 0.22 : 0.16, t0);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + (instrument === 'guitar' ? 0.012 : 0.016));
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.48, t0 + durationSec * 0.34);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.18, t0 + durationSec * 0.72);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

  osc1.connect(filter);
  osc2.connect(subGain);
  subGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + durationSec + 0.05);
  osc2.stop(t0 + durationSec + 0.05);
}

/**
 * Plays a chord with natural ~3.2-3.5s sustained ring-out.
 */
export function playChordAudio(
  midiNotes: number[],
  instrument: InstrumentMode,
  durationOverride?: number
): void {
  if (midiNotes.length === 0) return;
  const dur = durationOverride ?? (instrument === 'guitar' ? 3.3 : 3.5);
  const strumStep = instrument === 'guitar' ? 0.052 : 0.016;
  const perNoteGain = Math.min(0.13, 0.42 / Math.max(3, midiNotes.length));

  midiNotes.forEach((m, idx) => {
    playVoice(midiToFreq(m), idx * strumStep, dur, instrument, perNoteGain);
  });
}

export function playScaleAudio(midiNotes: number[], instrument: InstrumentMode): void {
  midiNotes.forEach((m, idx) => {
    playVoice(midiToFreq(m), idx * 0.24, 0.75, instrument, 0.14);
  });
}

export function playIntervalAudio(rootMidi: number, semitones: number, instrument: InstrumentMode): void {
  playVoice(midiToFreq(rootMidi), 0, 1.35, instrument, 0.14);
  playVoice(midiToFreq(rootMidi + semitones), 0.55, 1.6, instrument, 0.14);
}

export function playReferenceTone(freq: number, durationSec = 2.2): void {
  playVoice(freq, 0, durationSec, 'guitar', 0.14);
}
