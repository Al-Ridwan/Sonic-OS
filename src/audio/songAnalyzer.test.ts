import { describe, it, expect } from 'vitest';
import { midiToFreq } from '../theory/notes';
import { analyzePcmChords } from './songAnalyzer';
import { buildMusicologyReport, chordToRoman, deconstructPcm, dissectSoloPcm } from './songDeconstructor';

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

/**
 * Synthesizes a realistic acoustic/electric instrument chord with strong natural overtones (1f..6f),
 * heavy sub-bass root, kick/snare/hi-hat drum kit transients, optional vocal melody, and mastering compression.
 */
function synthesizeRealisticBandBar(opts: {
  bassMidi: number;
  chordMidis: number[];
  vocalMidis?: number[];
  sampleRate: number;
  bpm: number;
  bars: number;
  drumsGain: number;
  bandGain: number;
  masterDrive?: number;
}): Float32Array {
  const {
    bassMidi,
    chordMidis,
    vocalMidis = [],
    sampleRate,
    bpm,
    bars,
    drumsGain,
    bandGain,
    masterDrive = 1.3,
  } = opts;
  const beatSec = 60 / bpm;
  const totalBeats = bars * 4;
  const durSec = totalBeats * beatSec;
  const len = Math.floor(sampleRate * durSec);
  const out = new Float32Array(len);

  const bassFreq = midiToFreq(bassMidi);
  const chordFreqs = chordMidis.map(m => midiToFreq(m));
  // Rich overtones: 3rd harmonic (+19 st = 5th!) and 5th harmonic (+28 st = Major 3rd!) test overtone deconvolution!
  const overtoneAmps = [1.0, 0.62, 0.45, 0.28, 0.22, 0.14];

  let seed = (bassMidi * 7919 + chordMidis[0] * 104729) >>> 0;
  let kickPhase = 0;
  let lastBeat = -1;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    let sig = 0;

    // 1. Bass guitar with strong 2nd & 3rd harmonics
    sig +=
      bandGain *
      0.34 *
      (Math.sin(2 * Math.PI * bassFreq * t) +
        0.55 * Math.sin(4 * Math.PI * bassFreq * t) +
        0.35 * Math.sin(6 * Math.PI * bassFreq * t));

    // 2. Multi-harmonic piano / guitar chord voicings (1f..6f)
    const chordScale = (bandGain * 0.42) / Math.max(1, chordFreqs.length);
    for (let c = 0; c < chordFreqs.length; c++) {
      const f0 = chordFreqs[c];
      let noteSample = 0;
      for (let h = 1; h <= overtoneAmps.length; h++) {
        const fh = f0 * h;
        if (fh < sampleRate * 0.45) {
          noteSample += overtoneAmps[h - 1] * Math.sin(2 * Math.PI * fh * t);
        }
      }
      sig += chordScale * noteSample;
    }

    // 3. Lead vocal melody moving across passing tones
    if (vocalMidis.length > 0) {
      const vIdx = Math.min(vocalMidis.length - 1, Math.floor((t / durSec) * vocalMidis.length));
      const vf = midiToFreq(vocalMidis[vIdx]);
      sig +=
        bandGain *
        0.22 *
        (Math.sin(2 * Math.PI * vf * t) + 0.4 * Math.sin(4 * Math.PI * vf * t));
    }

    // 4. Kick (beats 1 & 3), Tonal + Noise Snare (beats 2 & 4), and 8th-note Hi-Hats
    if (drumsGain > 0) {
      const beatFloat = t / beatSec;
      const beatIdx = Math.floor(beatFloat);
      const beatPos = beatFloat - beatIdx;
      if (beatIdx !== lastBeat) {
        lastBeat = beatIdx;
        kickPhase = 0;
      }
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const noise = (seed / 0xffffffff) * 2 - 1;

      if (beatIdx % 2 === 0 && beatPos < 0.18) {
        const kf = 130 * Math.exp(-beatPos * 24) + 52;
        kickPhase += (2 * Math.PI * kf) / sampleRate;
        sig += drumsGain * 0.55 * Math.sin(kickPhase) * Math.exp(-beatPos * 16);
      } else if (beatIdx % 2 === 1 && beatPos < 0.2) {
        // Snare drum: 195 Hz body thump + broadband snare wire crack
        const snareEnv = Math.exp(-beatPos * 20);
        sig += drumsGain * (0.35 * Math.sin(2 * Math.PI * 195 * t) + 0.48 * noise) * snareEnv;
      }

      const eighthPos = (beatFloat * 2) % 1;
      if (eighthPos < 0.08) {
        sig += drumsGain * 0.16 * noise * Math.exp(-eighthPos * 35);
      }
    }

    // Brickwall mastering saturation
    out[i] = Math.tanh(sig * masterDrive);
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
    const v1a = makeBlock([45, 52, 57, 60], 3.0, 0.78);
    const v1b = makeBlock([41, 48, 53, 57], 3.0, 0.78);
    const c1a = makeBlock([48, 55, 60, 64], 3.0, 1.0);
    const c1b = makeBlock([43, 50, 55, 59], 3.0, 1.0);
    const v2a = makeBlock([45, 52, 57, 60], 3.0, 0.78);
    const v2b = makeBlock([41, 48, 53, 57], 3.0, 0.78);
    const c2a = makeBlock([48, 55, 60, 64], 3.0, 1.0);
    const c2b = makeBlock([43, 50, 55, 59], 3.0, 1.0);

    const parts = [v1a, v1b, c1a, c1b, v2a, v2b, c2a, c2b];
    const totalLen = parts.reduce((s, p) => s + p.length, 0);
    const full = new Float32Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      full.set(p, offset);
      offset += p.length;
    }

    const res = deconstructPcm(full, sr, false);
    expect(res.sections[0]?.label).not.toBe('Chorus');
    expect(res.sections.some(s => s.label === 'Chorus')).toBe(true);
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

  it('decodes a 48 kHz realistic full-band Demons mix (overtones 1f..6f + low bass + drums + vocals + same-chord Verse/Chorus)', () => {
    const sr = 48000;
    const bpm = 90;
    const prog: Array<{ bass: number; midis: number[]; vocals: number[] }> = [
      { bass: 39, midis: [51, 55, 58], vocals: [67, 65] }, // Eb (Eb2 bass = 77.78 Hz!)
      { bass: 34, midis: [46, 50, 53, 58], vocals: [67, 62] }, // Bb (Bb1 bass = 58.27 Hz!)
      { bass: 36, midis: [48, 51, 55, 60], vocals: [63, 62] }, // Cm (C2 bass = 65.41 Hz + 5f E4 overtone!)
      { bass: 32, midis: [44, 48, 51, 56], vocals: [65, 63] }, // Ab (Ab1 bass = 51.91 Hz!)
    ];

    const parts: Float32Array[] = [];
    // Verse (piano + soft bass, light drums, 4 bars @ 90 BPM = 10.67s)
    for (const bar of prog) {
      parts.push(
        synthesizeRealisticBandBar({
          bassMidi: bar.bass,
          chordMidis: bar.midis,
          vocalMidis: bar.vocals,
          sampleRate: sr,
          bpm,
          bars: 1,
          drumsGain: 0.15,
          bandGain: 0.52,
          masterDrive: 1.15,
        })
      );
    }
    // Chorus (SAME Eb-Bb-Cm-Ab chords, full drums + loud compressed master, 4 bars = 10.67s)
    for (const bar of prog) {
      parts.push(
        synthesizeRealisticBandBar({
          bassMidi: bar.bass,
          chordMidis: bar.midis,
          vocalMidis: bar.vocals,
          sampleRate: sr,
          bpm,
          bars: 1,
          drumsGain: 0.85,
          bandGain: 0.95,
          masterDrive: 1.65,
        })
      );
    }
    // Verse 2 (quiet drop back down) + Chorus 2 (loud payoff)
    for (const bar of prog) {
      parts.push(
        synthesizeRealisticBandBar({
          bassMidi: bar.bass,
          chordMidis: bar.midis,
          vocalMidis: bar.vocals,
          sampleRate: sr,
          bpm,
          bars: 1,
          drumsGain: 0.15,
          bandGain: 0.52,
          masterDrive: 1.15,
        })
      );
    }
    for (const bar of prog) {
      parts.push(
        synthesizeRealisticBandBar({
          bassMidi: bar.bass,
          chordMidis: bar.midis,
          vocalMidis: bar.vocals,
          sampleRate: sr,
          bpm,
          bars: 1,
          drumsGain: 0.85,
          bandGain: 0.95,
          masterDrive: 1.65,
        })
      );
    }

    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const res = deconstructPcm(full, sr, false);
    expect(res.detectedKey).toBe('Eb Major');
    expect(res.bpm).toBeGreaterThanOrEqual(87);
    expect(res.bpm).toBeLessThanOrEqual(93);
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['Eb', 'Bb', 'Cm', 'Ab']));
    expect(res.uniqueChords.length).toBeLessThanOrEqual(6);
    // Must NOT misclassify Cm as C Major due to C2's 5th harmonic!
    expect(res.uniqueChords).not.toContain('C');
    // Same-chord quiet Verse -> loud Chorus must segment properly!
    expect(res.sections[0]?.label).not.toBe('Chorus');
    expect(res.sections.some(s => s.label === 'Chorus')).toBe(true);
    // Capo 3 (C Major open shapes) should be automatically suggested for Eb Major!
    expect(res.capoSuggestion?.capoFret).toBe(3);
  });

  it('prevents 3rd & 5th acoustic guitar overtones and snare drums from turning minor chords (Am -> Dm -> G -> C) into major at 44.1 kHz', () => {
    const sr = 44100;
    const bpm = 100;
    const bars = [
      { bass: 33, midis: [45, 52, 57, 60, 64] }, // Am (A1 = 55 Hz)
      { bass: 38, midis: [50, 57, 62, 65] }, // Dm (D2 = 73.4 Hz)
      { bass: 31, midis: [43, 47, 50, 55, 59] }, // G (G1 = 49.0 Hz)
      { bass: 36, midis: [48, 52, 55, 60, 64] }, // C (C2 = 65.4 Hz)
    ];

    const parts = bars.map(b =>
      synthesizeRealisticBandBar({
        bassMidi: b.bass,
        chordMidis: b.midis,
        sampleRate: sr,
        bpm,
        bars: 1,
        drumsGain: 0.7,
        bandGain: 0.85,
      })
    );
    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const beatBarSec = (60 / bpm) * 4;
    const res = analyzePcmChords(full, sr, beatBarSec, false);
    expect(res.segments.map(s => s.symbol)).toEqual(['Am', 'Dm', 'G', 'C']);
  });

  it('extracts lead guitar solo notes and bends over full backing chords & drums at 44.1 kHz', () => {
    const sr = 44100;
    const backing = synthesizeRealisticBandBar({
      bassMidi: 35, // B1
      chordMidis: [47, 54, 59, 62], // Bm
      sampleRate: sr,
      bpm: 120,
      bars: 2, // 4 seconds
      drumsGain: 0.55,
      bandGain: 0.55,
      masterDrive: 1.1,
    });

    // Layer an overdriven B Minor Pentatonic solo (B4 -> D5->E5 bend -> F#5 -> D5) over the backing band!
    const soloPhrases = [
      { s: 0.1, e: 0.9, m0: 71, m1: 71 }, // B4
      { s: 1.0, e: 1.9, m0: 74, m1: 76 }, // D5 -> E5 whole-step bend!
      { s: 2.0, e: 2.9, m0: 78, m1: 78 }, // F#5 climax
      { s: 3.0, e: 3.8, m0: 74, m1: 74 }, // D5
    ];
    let phase = 0;
    for (let i = 0; i < backing.length; i++) {
      const t = i / sr;
      const ph = soloPhrases.find(p => t >= p.s && t < p.e);
      if (ph) {
        const frac = (t - ph.s) / (ph.e - ph.s);
        const curM = ph.m0 + (ph.m1 - ph.m0) * Math.min(1, frac * 1.3);
        const f = midiToFreq(curM);
        phase += (2 * Math.PI * f) / sr;
        const lead = Math.tanh((Math.sin(phase) + 0.5 * Math.sin(2 * phase)) * 1.7) * 0.42;
        backing[i] = Math.max(-0.98, Math.min(0.98, backing[i] * 0.65 + lead));
      }
    }

    const solo = dissectSoloPcm(
      backing,
      sr,
      0,
      4,
      11, // B
      true,
      [{ startSec: 0, endSec: 4, rootPc: 11, qualityId: 'Minor' }],
      120
    );
    expect(solo.noteCount).toBeGreaterThanOrEqual(3);
    expect(solo.bendsDetected).toBeGreaterThanOrEqual(1);
    expect(solo.detectedScale).toContain('B ');
    expect(solo.scaleConfidencePct).toBeGreaterThanOrEqual(80);
  });

  it('recognizes power-chord riffs (E5 -> G5 -> A5 -> D5) with amp drive and maps non-borrowed Roman numerals', () => {
    const sr = 22050;
    const makePowerChord = (rootMidi: number, durSec: number) => {
      const len = Math.floor(sr * durSec);
      const out = new Float32Array(len);
      const fRoot = midiToFreq(rootMidi);
      const fFifth = midiToFreq(rootMidi + 7);
      const fOct = midiToFreq(rootMidi + 12);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const raw =
          0.42 * Math.sin(2 * Math.PI * fRoot * t) +
          0.36 * Math.sin(2 * Math.PI * fFifth * t) +
          0.22 * Math.sin(2 * Math.PI * fOct * t);
        out[i] = Math.tanh(raw * 2.1);
      }
      return out;
    };

    const parts = [
      makePowerChord(40, 2.0), // E5
      makePowerChord(43, 2.0), // G5
      makePowerChord(45, 2.0), // A5
      makePowerChord(50, 2.0), // D5
    ];
    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const res = analyzePcmChords(full, sr, 0.35, false);
    expect(res.segments.map(s => s.symbol)).toEqual(['E5', 'G5', 'A5', 'D5']);
    expect(chordToRoman(4, '5', 4, true)).toEqual({ roman: 'I5', isBorrowed: false });
    expect(chordToRoman(7, '5', 4, true)).toEqual({ roman: 'bIII5', isBorrowed: false });
  });

  it('keeps piano ballads free of phantom power chords and preserves 7ths & inversions (Imagine-style)', () => {
    const sr = 22050;
    const makePianoChord = (bassMidi: number, chordMidis: number[], durSec: number) => {
      const len = Math.floor(sr * durSec);
      const out = new Float32Array(len);
      const overtoneAmps = [1.0, 0.38, 0.22, 0.12];
      const all = [{ m: bassMidi, w: 0.42 }, ...chordMidis.map(m => ({ m, w: 0.58 / chordMidis.length }))];
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = 0.72 + 0.28 * Math.exp(-t * 2.2);
        let sig = 0;
        for (const n of all) {
          const f0 = midiToFreq(n.m);
          let v = 0;
          for (let h = 1; h <= overtoneAmps.length; h++) {
            v += overtoneAmps[h - 1] * Math.sin(2 * Math.PI * f0 * h * t);
          }
          sig += n.w * v;
        }
        out[i] = Math.tanh(sig * env * 1.15);
      }
      return out;
    };

    const parts = [
      makePianoChord(47, [59, 63, 66], 1.8), // B
      makePianoChord(47, [59, 63, 66, 70], 1.2), // Bmaj7 (A# soft passing tone)
      makePianoChord(40, [52, 56, 59], 2.0), // E
      makePianoChord(40, [56, 59, 64], 1.6), // E
      makePianoChord(51, [56, 59, 63], 1.8), // G#m/D# inversion!
      makePianoChord(49, [56, 61, 64], 1.8), // C#m
      makePianoChord(42, [54, 58, 61], 1.6), // F#
      makePianoChord(42, [54, 58, 61, 64], 1.8), // F#7
      makePianoChord(51, [55, 58, 61, 63], 1.8), // D#7
    ];
    const full = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      full.set(p, off);
      off += p.length;
    }

    const res = analyzePcmChords(full, sr, 0.35, false);
    // Gentle piano chords must never be misclassified as rock power chords ('5')
    expect(res.uniqueChords.filter(c => c.endsWith('5'))).toEqual([]);
    // Must detect B, E, G#m, C#m, F#7, D#7 (and Bmaj7 where A# rings)
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['B', 'E', 'G#m', 'C#m']));
    expect(res.uniqueChords).toEqual(expect.arrayContaining(['F#7', 'D#7']));
  });
});
