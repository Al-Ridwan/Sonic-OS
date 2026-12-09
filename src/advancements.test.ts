import { describe, it, expect } from 'vitest';
import { detectChordFromSpectrum } from './audio/chromagram';
import { GROOVE_PATTERNS } from './audio/drums';
import { getChordSubstitutions, identifyChords } from './theory/chords';
import { buildMidiFileBytes } from './theory/midiExport';
import { FRETBOARD_TUNINGS, getFretboardScalePositions } from './theory/scales';
import { chordToNumberSymbol, detectKeyFromChords, transposeText } from './theory/transpose';

describe('SONIC.OS Phase A/B/C Advancements', () => {
  it('identifies omitted-5th guitar chords in fuzzy Reverse Chord Finder', () => {
    // Cmaj7 without the 5th (C, E, B = [0, 4, 11])
    const matches = identifyChords([0, 4, 11], 0, false);
    expect(matches.some(m => m.symbol === 'Cmaj7' && m.formula.includes('no 5'))).toBe(true);
  });

  it('suggests musically valid chord substitutions', () => {
    const subs = getChordSubstitutions(7, '7', false); // G7
    expect(subs.some(s => s.reason.includes('Tritone'))).toBe(true);
    expect(subs.some(s => s.symbol === 'C#7')).toBe(true);
  });

  it('supports CAGED Box filters and 9 multi-instrument tunings on Scale Fretboard', () => {
    expect(FRETBOARD_TUNINGS.length).toBeGreaterThanOrEqual(9);
    const full = getFretboardScalePositions(0, 'Major', 15);
    const box1 = getFretboardScalePositions(0, 'Major', 15, undefined, false, 'box1');
    expect(box1.length).toBeGreaterThan(6);
    expect(box1.length).toBeLessThan(full.length);
  });

  it('detects key and converts chords to Roman and Nashville numbers', () => {
    const res = transposeText('C G Am F', 0, 'auto');
    const key = detectKeyFromChords(res.chords);
    expect(key?.label).toBe('C Major');
    expect(res.chords.map(c => chordToNumberSymbol(c, key!.rootPc, 'roman'))).toEqual([
      'I',
      'V',
      'vi',
      'IV',
    ]);
    expect(res.chords.map(c => chordToNumberSymbol(c, key!.rootPc, 'nashville'))).toEqual([
      '1',
      '5',
      '6m',
      '4',
    ]);
  });

  it('builds a valid Standard MIDI File (.mid) binary with MThd and MTrk headers', () => {
    const bytes = buildMidiFileBytes(
      [
        { midiNotes: [60, 64, 67], beats: 4 },
        { midiNotes: [67, 71, 74], beats: 4 },
      ],
      120
    );
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('MThd');
    expect(String.fromCharCode(...bytes.slice(14, 18))).toBe('MTrk');
    expect(bytes.length).toBeGreaterThan(40);
  });

  it('defines 12+ procedural backing band drum+bass grooves', () => {
    expect(GROOVE_PATTERNS.length).toBeGreaterThanOrEqual(13);
    const active = GROOVE_PATTERNS.filter(g => g.id !== 'off');
    for (const g of active) {
      expect(g.kick.length).toBe(16);
      expect(g.snare.length).toBe(16);
      expect(g.hat.length).toBe(16);
      expect(g.bass.length).toBe(16);
    }
  });

  it('detects a C Major chord from a synthetic FFT spectrum chromagram', () => {
    const sampleRate = 44100;
    const binCount = 2048;
    const nyquist = sampleRate / 2;
    const spectrum = new Uint8Array(binCount);
    // Inject strong bins at C4 (261.63), E4 (329.63), G4 (392.0)
    for (const hz of [261.63, 329.63, 392.0]) {
      const idx = Math.round((hz / nyquist) * binCount);
      spectrum[idx] = 240;
    }
    const match = detectChordFromSpectrum(spectrum, sampleRate, 440, false);
    expect(match).not.toBeNull();
    expect(match!.symbol).toBe('C');
  });
});
