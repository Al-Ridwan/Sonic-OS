import { describe, it, expect } from 'vitest';
import {
  CHORD_QUALITIES,
  getChordData,
  parseChordSymbol,
  getGuitarVoicings,
  getPianoInversions,
  identifyChords,
} from './chords';

describe('chords library, voicings, and reverse finder', () => {
  it('includes at least 35 chord qualities including add9 and altered dominants', () => {
    expect(CHORD_QUALITIES.length).toBeGreaterThanOrEqual(35);
    expect(CHORD_QUALITIES.some(q => q.id === 'add9')).toBe(true);
    expect(CHORD_QUALITIES.some(q => q.id === 'm7b5')).toBe(true);
    expect(CHORD_QUALITIES.some(q => q.id === '7#9')).toBe(true);
    expect(CHORD_QUALITIES.some(q => q.id === '13')).toBe(true);
  });

  it('computes Cadd9 intervals and notes accurately', () => {
    const data = getChordData(0, 'add9', false);
    expect(data.symbol).toBe('Cadd9');
    expect(data.intervals).toEqual([0, 4, 7, 14]);
    expect(data.noteNames).toEqual(['C', 'E', 'G', 'D']);
  });

  it('parses complex chord symbols and slash chords', () => {
    expect(parseChordSymbol('Cadd9')).toEqual({ rootPc: 0, qualityId: 'add9' });
    expect(parseChordSymbol('F#m7b5')).toEqual({ rootPc: 6, qualityId: 'm7b5' });
    expect(parseChordSymbol('G7#9')).toEqual({ rootPc: 7, qualityId: '7#9' });
    expect(parseChordSymbol('C/E')).toEqual({ rootPc: 0, qualityId: 'Major', bassPc: 4 });
  });

  it('generates playable guitar voicings with max non-open fret span <= 4 for all qualities', () => {
    for (const q of CHORD_QUALITIES) {
      for (const root of [0, 4, 7, 10]) {
        const voicings = getGuitarVoicings(root, q.id);
        expect(voicings.length).toBeGreaterThanOrEqual(3);
        for (const v of voicings) {
          const fretted = v.frets.filter(f => f > 0);
          if (fretted.length > 0) {
            const span = Math.max(...fretted) - Math.min(...fretted);
            expect(span).toBeLessThanOrEqual(4);
          }
          expect(v.frets.filter(f => f >= 0).length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('generates 4 piano inversions for 4-note chords', () => {
    const invs = getPianoInversions(0, 'maj7');
    expect(invs.length).toBe(4);
    expect(invs[0].label).toBe('Root Position');
    expect(invs[1].label).toBe('1st Inversion');
  });

  it('identifies Cadd9 and slash chords in Reverse Chord Finder', () => {
    const matches = identifyChords([0, 4, 7, 2], 0, false);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].symbol).toBe('Cadd9');

    const slashMatches = identifyChords([0, 4, 7], 4, false);
    expect(slashMatches.some(m => m.symbol === 'C/E')).toBe(true);
  });
});
