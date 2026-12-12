import { describe, it, expect } from 'vitest';
import { midiToFreq } from '../theory/notes';
import { analyzePcmChords } from './songAnalyzer';

function synthesizeChordSection(
  midiNotes: number[],
  sampleRate: number,
  durationSec: number
): Float32Array {
  const len = Math.floor(sampleRate * durationSec);
  const out = new Float32Array(len);
  for (const m of midiNotes) {
    const f = midiToFreq(m);
    for (let i = 0; i < len; i++) {
      out[i] += (0.28 / midiNotes.length) * Math.sin((2 * Math.PI * f * i) / sampleRate);
    }
  }
  return out;
}

describe('Offline MP3/WAV Audio-to-Chord Song Analyzer', () => {
  it('extracts a 4-chord progression (C -> G -> Am -> F) and detects C Major key offline', () => {
    const sr = 22050;
    const c = synthesizeChordSection([48, 52, 55, 60], sr, 1.5); // C
    const g = synthesizeChordSection([55, 59, 62, 67], sr, 1.5); // G
    const am = synthesizeChordSection([57, 60, 64, 69], sr, 1.5); // Am
    const f = synthesizeChordSection([53, 57, 60, 65], sr, 1.5); // F

    const full = new Float32Array(c.length + g.length + am.length + f.length);
    full.set(c, 0);
    full.set(g, c.length);
    full.set(am, c.length + g.length);
    full.set(f, c.length + g.length + am.length);

    const res = analyzePcmChords(full, sr, 1.5, false);
    expect(res.segments.map(s => s.symbol)).toEqual(['C', 'G', 'Am', 'F']);
    expect(res.detectedKey).toBe('C Major');
    expect(res.uniqueChords).toEqual(['C', 'G', 'Am', 'F']);
  });
});
