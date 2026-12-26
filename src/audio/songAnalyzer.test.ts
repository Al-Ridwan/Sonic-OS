import { describe, it, expect } from 'vitest';
import { midiToFreq } from '../theory/notes';
import { analyzePcmChords } from './songAnalyzer';
import { buildMusicologyReport, deconstructPcm, dissectSoloPcm } from './songDeconstructor';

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

  it('deconstructs sections, Roman numerals, solo scale/bends, and grounded musicology cards', () => {
    const sr = 22050;
    const c = synthesizeChordSection([48, 52, 55, 60], sr, 2.0);
    const g = synthesizeChordSection([55, 59, 62, 67], sr, 2.0);
    const am = synthesizeChordSection([57, 60, 64, 69], sr, 2.0);
    const f = synthesizeChordSection([53, 57, 60, 65], sr, 2.0);

    const full = new Float32Array(c.length + g.length + am.length + f.length);
    full.set(c, 0);
    full.set(g, c.length);
    full.set(am, c.length + g.length);
    full.set(f, c.length + g.length + am.length);

    const deconstructed = deconstructPcm(full, sr, false);
    expect(deconstructed.detectedKey).toBe('C Major');
    expect(deconstructed.bpm).toBeGreaterThanOrEqual(65);
    expect(deconstructed.sections.length).toBeGreaterThanOrEqual(3);
    expect(deconstructed.waveformPeaks.length).toBe(120);
    expect(deconstructed.chordTimeline[0]?.roman).toBe('I');
    expect(deconstructed.signatureMoments.length).toBeGreaterThanOrEqual(1);
    expect(deconstructed.structuralArchetype.length).toBeGreaterThan(3);
    expect(deconstructed.dynamicContrastPct).toBeGreaterThanOrEqual(0);

    // Synthesize a clean solo sine melody (C5 -> E5 -> G5) for solo dissector test
    const soloPcm = new Float32Array(sr * 3);
    const soloNotes = [72, 76, 79];
    for (let n = 0; n < soloNotes.length; n++) {
      const freq = midiToFreq(soloNotes[n]);
      for (let i = 0; i < sr; i++) {
        soloPcm[n * sr + i] = 0.4 * Math.sin((2 * Math.PI * freq * i) / sr);
      }
    }
    const solo = dissectSoloPcm(soloPcm, sr, 0, 3, 0, false, deconstructed.chordTimeline, 110);
    expect(solo.noteCount).toBeGreaterThanOrEqual(2);
    expect(solo.detectedScale).toContain('C');

    const report = buildMusicologyReport(deconstructed, solo, 'Test Anthem', 'Recorded in 1979.');
    expect(report.length).toBeGreaterThanOrEqual(4);
    expect(report.some(r => r.id === 'song-history')).toBe(true);
  });

  it('distinguishes compressed verses from louder choruses using relative energy & MIR novelty', () => {
    const sr = 22050;
    const makeBlock = (midis: number[], dur: number, gain: number) => {
      const buf = synthesizeChordSection(midis, sr, dur);
      for (let i = 0; i < buf.length; i++) buf[i] *= gain;
      return buf;
    };
    // Verse 1 (quiet-moderate, Am -> F) -> Chorus 1 (loud, C -> G) -> Verse 2 -> Chorus 2
    const v1a = makeBlock([45, 52, 57, 60], 3.0, 0.78); // Am at 78% (would have tripped old 0.72 Chorus bug!)
    const v1b = makeBlock([41, 48, 53, 57], 3.0, 0.78); // F
    const c1a = makeBlock([48, 55, 60, 64], 3.0, 1.0); // C loud
    const c1b = makeBlock([43, 50, 55, 59], 3.0, 1.0); // G loud
    const v2a = makeBlock([45, 52, 57, 60], 3.0, 0.78); // Am
    const v2b = makeBlock([41, 48, 53, 57], 3.0, 0.78); // F
    const c2a = makeBlock([48, 55, 60, 64], 3.0, 1.0); // C loud
    const c2b = makeBlock([43, 50, 55, 59], 3.0, 1.0); // G loud

    const parts = [v1a, v1b, c1a, c1b, v2a, v2b, c2a, c2b];
    const totalLen = parts.reduce((s, p) => s + p.length, 0);
    const full = new Float32Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      full.set(p, offset);
      offset += p.length;
    }

    const res = deconstructPcm(full, sr, false);
    // Opening compressed verse must NOT be labeled Chorus!
    expect(res.sections[0]?.label).not.toBe('Chorus');
    // At least one section must be labeled Chorus
    expect(res.sections.some(s => s.label === 'Chorus')).toBe(true);
    // All 4 chords (Am, F, C, G) should be accurately detected with bass weighting
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['Am', 'F', 'C', 'G']));
  });

  it('never collapses to a single chord on noisy, distorted real-world mixes', () => {
    const sr = 22050;
    const addNoise = (buf: Float32Array, amount: number) => {
      let seed = 42;
      for (let i = 0; i < buf.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const rnd = (seed / 0xffffffff) * 2 - 1;
        buf[i] = Math.tanh((buf[i] + rnd * amount) * 1.6);
      }
      return buf;
    };
    const em = addNoise(synthesizeChordSection([40, 47, 52, 55, 59], sr, 2.0), 0.14);
    const c = addNoise(synthesizeChordSection([48, 52, 55, 60], sr, 2.0), 0.14);
    const g = addNoise(synthesizeChordSection([43, 47, 50, 55], sr, 2.0), 0.14);
    const d = addNoise(synthesizeChordSection([50, 54, 57, 62], sr, 2.0), 0.14);

    const full = new Float32Array(em.length + c.length + g.length + d.length);
    full.set(em, 0);
    full.set(c, em.length);
    full.set(g, em.length + c.length);
    full.set(d, em.length + c.length + g.length);

    const res = analyzePcmChords(full, sr, 1.5, false);
    expect(res.segments.length).toBeGreaterThanOrEqual(4);
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['Em', 'C', 'G', 'D']));
  });

  it('accurately detects chords on the Bm -> A -> G -> Em -> D -> A -> C -> G ballad demo without half-semitone shift', () => {
    const sr = 22050;
    const parts = [
      synthesizeChordSection([47, 54, 59, 62], sr, 2.0), // Bm
      synthesizeChordSection([45, 52, 57, 61], sr, 2.0), // A
      synthesizeChordSection([43, 50, 55, 59], sr, 2.0), // G
      synthesizeChordSection([40, 47, 52, 55], sr, 2.0), // Em
      synthesizeChordSection([50, 57, 62, 66], sr, 2.0), // D
      synthesizeChordSection([45, 52, 57, 61], sr, 2.0), // A
      synthesizeChordSection([48, 55, 60, 64], sr, 2.0), // C
      synthesizeChordSection([43, 50, 55, 59], sr, 2.0), // G
    ];
    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const res = deconstructPcm(full, sr, false);
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['Bm', 'A', 'G', 'Em', 'D', 'C']));
    expect(res.uniqueChords).not.toContain('A#dim');
    expect(res.uniqueChords).not.toContain('Emaj7');
  });

  it('prunes vocal/drum outlier chords on a long 4-chord pop song (Demons Eb-Bb-Cm-Ab) to <= 8 unique chords', () => {
    const sr = 22050;
    const makeBarWithVocalAndNoise = (chordMidis: number[], vocalMidi: number, dur: number) => {
      const buf = synthesizeChordSection(chordMidis, sr, dur);
      const vFreq = midiToFreq(vocalMidi);
      let seed = chordMidis[0] * 1337 + vocalMidi;
      for (let i = 0; i < buf.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const rnd = (seed / 0xffffffff) * 2 - 1;
        // Loud passing vocal note + drum/reverb broadband noise
        buf[i] += 0.22 * Math.sin((2 * Math.PI * vFreq * i) / sr) + rnd * 0.12;
      }
      return buf;
    };

    // 4 cycles of Eb -> Bb -> Cm -> Ab (32 seconds, 20+ windows — triggers Pass-2 Core Vocabulary Pruning!)
    const parts: Float32Array[] = [];
    for (let cycle = 0; cycle < 4; cycle++) {
      parts.push(makeBarWithVocalAndNoise([39, 51, 55, 58], 65, 2.0)); // Eb + F vocal passing note
      parts.push(makeBarWithVocalAndNoise([46, 53, 58, 62], 67, 2.0)); // Bb + G vocal passing note
      parts.push(makeBarWithVocalAndNoise([48, 55, 60, 63], 62, 2.0)); // Cm + D vocal passing note
      parts.push(makeBarWithVocalAndNoise([44, 51, 56, 60], 65, 2.0)); // Ab + F vocal passing note
    }

    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const res = deconstructPcm(full, sr, false);
    expect(res.detectedKey).toBe('Eb Major');
    expect(res.uniqueChords.length).toBeLessThanOrEqual(8);
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['Eb', 'Bb', 'Cm', 'Ab']));
  });
});
