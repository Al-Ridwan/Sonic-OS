import { describe, it, expect } from 'vitest';
import { SCALE_DEFINITIONS, getScaleNotes, getFretboardScalePositions } from './scales';

describe('scales theory core', () => {
  it('defines at least 12 scales and modes', () => {
    expect(Object.keys(SCALE_DEFINITIONS).length).toBeGreaterThanOrEqual(12);
  });

  it('spells F Major scale using Bb instead of A#', () => {
    const fMajor = getScaleNotes(5, 'Major', true);
    expect(fMajor.noteNames).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
    expect(fMajor.pitchClasses).toEqual([5, 7, 9, 10, 0, 2, 4]);
  });

  it('generates fretboard scale positions across 15 frets with root flags', () => {
    const positions = getFretboardScalePositions(0, 'Minor Pentatonic', 15);
    expect(positions.length).toBeGreaterThan(30);
    expect(positions.some(p => p.isRoot && p.pitchClass === 0)).toBe(true);
    expect(positions.every(p => p.fret >= 0 && p.fret <= 15)).toBe(true);
  });
});
