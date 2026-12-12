import { describe, it, expect } from 'vitest';
import { detectPitchFromBuffer } from './audio/pitch';
import {
  BUILTIN_PROGRESSIONS,
  DEFAULT_STORE,
  exportBackupJson,
  importBackupJson,
  restoreDefaultProgressions,
} from './storage/store';
import {
  CHORD_QUALITIES,
  getChordData,
  getGuitarVoicings,
  getPianoInversions,
  identifyChords,
  parseChordSymbol,
} from './theory/chords';
import { CIRCLE_OF_FIFTHS } from './theory/circle';
import { freqToNoteInfo, midiToFreq, normalizePitchClass, pitchClassToName } from './theory/notes';
import { COMMON_PROGRESSIONS, realizeProgression } from './theory/reference';
import { getFretboardScalePositions, getScaleNotes, SCALE_DEFINITIONS } from './theory/scales';
import { calculateCapoOptions, transposeText } from './theory/transpose';

function makeSine(freq: number, sr: number, len: number, amp = 0.45): Float32Array {
  const b = new Float32Array(len);
  for (let i = 0; i < len; i++) b[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return b;
}

describe('SONIC.OS Full App Stress Tests', () => {
  it('stress-tests MIDI <-> Frequency round-trip across full piano range (A0..C8) and A4 430-450Hz', () => {
    for (const a4 of [430, 432, 440, 444, 450]) {
      for (let midi = 21; midi <= 108; midi++) {
        const hz = midiToFreq(midi, a4);
        expect(Number.isFinite(hz)).toBe(true);
        const info = freqToNoteInfo(hz, a4);
        expect(info.midi).toBe(midi);
        expect(Math.abs(info.cents)).toBeLessThan(0.2);
      }
    }
  });

  it('stress-tests all 480 chord combinations (12 roots x 40 qualities): data, parse, guitar voicings & piano inversions', () => {
    expect(CHORD_QUALITIES.length).toBe(40);
    let totalVoicings = 0;

    for (let root = 0; root < 12; root++) {
      for (const q of CHORD_QUALITIES) {
        const data = getChordData(root, q.id, false);
        expect(data.noteNames.length).toBeGreaterThanOrEqual(2);
        expect(data.midiNotes.length).toBe(q.intervals.length);

        const reparsed = parseChordSymbol(data.symbol);
        expect(reparsed).not.toBeNull();
        expect(reparsed!.rootPc).toBe(root);
        expect(reparsed!.qualityId).toBe(q.id);

        const gVoicings = getGuitarVoicings(root, q.id);
        expect(gVoicings.length).toBeGreaterThanOrEqual(3);
        for (const v of gVoicings) {
          totalVoicings++;
          const fretted = v.frets.filter(f => f > 0);
          if (fretted.length > 0) {
            expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(4);
          }
          expect(v.midiNotes.length).toBeGreaterThanOrEqual(2);
        }

        const pInvs = getPianoInversions(root, q.id);
        expect(pInvs.length).toBeGreaterThanOrEqual(2);
        for (const inv of pInvs) {
          for (let i = 1; i < inv.midiNotes.length; i++) {
            expect(inv.midiNotes[i]).toBeGreaterThanOrEqual(inv.midiNotes[i - 1]);
          }
        }
      }
    }
    expect(totalVoicings).toBeGreaterThanOrEqual(1440);
  });

  it('stress-tests Reverse Chord Finder across all 12 roots and edge inputs', () => {
    expect(identifyChords([])).toEqual([]);
    expect(identifyChords([0])).toEqual([]);
    for (let root = 0; root < 12; root++) {
      const maj = identifyChords([root, root + 4, root + 7], root, false);
      expect(maj[0].symbol).toBe(pitchClassToName(root, false));
      const add9 = identifyChords([root, root + 4, root + 7, root + 2], root, false);
      expect(add9.some(m => m.qualityId === 'add9')).toBe(true);
    }
  });

  it('stress-tests all 240 scale combinations (12 roots x 20 scales) across 15 frets', () => {
    const scaleKeys = Object.keys(SCALE_DEFINITIONS);
    expect(scaleKeys.length).toBe(20);
    for (let root = 0; root < 12; root++) {
      for (const sk of scaleKeys) {
        const s = getScaleNotes(root, sk, false);
        expect(s.noteNames.length).toBeGreaterThanOrEqual(5);
        const pos = getFretboardScalePositions(root, sk, 15);
        expect(pos.length).toBeGreaterThan(20);
        expect(pos.some(p => p.isRoot)).toBe(true);
      }
    }
  });

  it('stress-tests Circle of Fifths and Common Progressions across all 12 keys', () => {
    expect(CIRCLE_OF_FIFTHS.length).toBe(12);
    for (const k of CIRCLE_OF_FIFTHS) {
      expect(k.diatonicMajor.length).toBe(7);
      expect(k.diatonicMinor.length).toBe(7);
      expect(normalizePitchClass(k.majorName)).toBe(k.rootPc);
    }
    for (let root = 0; root < 12; root++) {
      for (const tpl of COMMON_PROGRESSIONS) {
        const chords = realizeProgression(tpl, root);
        expect(chords.length).toBe(tpl.degrees.length);
        for (const sym of chords) {
          expect(parseChordSymbol(sym)).not.toBeNull();
        }
      }
    }
  });

  it('stress-tests Transposer and Capo Calculator across all 16 jam tracks x 23 shifts + 200-line lyric sheet', () => {
    expect(BUILTIN_PROGRESSIONS.length).toBe(16);
    for (const track of BUILTIN_PROGRESSIONS) {
      for (let shift = -11; shift <= 11; shift++) {
        const res = transposeText(track.content, shift, 'auto');
        expect(res.chords.length).toBeGreaterThanOrEqual(4);
        const capos = calculateCapoOptions(res.chords);
        expect(capos.length).toBe(10);
        expect(capos[0].score).toBeGreaterThanOrEqual(capos[capos.length - 1].score);
      }
    }

    // 200-line mixed bracketed lyric sheet with English trap words ("A", "Am", "Be")
    const bigSheet = Array.from({ length: 200 }, (_, i) =>
      `[C]A song line ${i} I am [G]here to [Am]Be [F]free`
    ).join('\n');
    const bigRes = transposeText(bigSheet, 3, 'flats');
    expect(bigRes.chords.length).toBe(800);
    expect(bigRes.output.includes('[Eb]A song line 0 I am [Bb]here to [Cm]Be [Ab]free')).toBe(true);
  });

  it('stress-tests YIN pitch detector across 16 instrument frequencies, silence, and noise', () => {
    const freqs = [
      41.2, 55, 73.42, 82.41, 98, 110, 146.83, 196,
      246.94, 261.63, 293.66, 329.63, 392, 440, 523.25, 659.25,
    ];
    for (const f of freqs) {
      const buf = makeSine(f, 44100, 4096);
      const res = detectPitchFromBuffer(buf, 44100);
      expect(res.freq).not.toBeNull();
      expect(Math.abs(res.freq! - f)).toBeLessThan(Math.max(1.5, f * 0.008));
    }

    // Pure silence
    expect(detectPitchFromBuffer(new Float32Array(4096), 44100).freq).toBeNull();

    // Deterministic pseudo-random noise should never throw or return NaN
    const noise = new Float32Array(4096);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.sin(i * 12.9898) * 0.2;
    const noiseRes = detectPitchFromBuffer(noise, 44100);
    if (noiseRes.freq !== null) expect(Number.isFinite(noiseRes.freq)).toBe(true);
  });

  it('stress-tests offline JSON backup with 100 songs, restore, and fuzz corruption', () => {
    const bigStore = {
      ...DEFAULT_STORE,
      songs: Array.from({ length: 100 }, (_, i) => ({
        id: `s-${i}`,
        title: `Song ${i}`,
        artist: 'Artist',
        key: 'C Major',
        bpm: 100 + (i % 60),
        capo: i % 6,
        content: '[C]Line one [G]line two',
        updatedAt: Date.now(),
      })),
    };
    const json = exportBackupJson(bigStore);
    const back = importBackupJson(json);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.data.songs.length).toBe(100);

    // Restore from empty array recovers all 16 built-in jam tracks
    expect(restoreDefaultProgressions([]).length).toBe(16);

    // Corrupt inputs never throw
    for (const bad of ['', 'null', '[]', '123', '{"songs":[]}', '{bad']) {
      expect(importBackupJson(bad).ok).toBe(false);
    }
  });
});
