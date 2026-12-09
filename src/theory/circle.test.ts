import { describe, it, expect } from 'vitest';
import { CIRCLE_OF_FIFTHS } from './circle';

describe('Circle of Fifths', () => {
  it('contains all 12 keys with accurate diatonic chords and flat spelling for F Major', () => {
    expect(CIRCLE_OF_FIFTHS.length).toBe(12);
    const fKey = CIRCLE_OF_FIFTHS.find(k => k.majorName === 'F');
    expect(fKey).toBeDefined();
    expect(fKey!.preferFlats).toBe(true);
    expect(fKey!.accidentals).toBe('1♭');
    expect(fKey!.diatonicMajor[3].symbol).toBe('Bb'); // IV chord in F Major
  });
});
