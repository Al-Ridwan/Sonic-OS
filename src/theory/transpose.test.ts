import { describe, it, expect } from 'vitest';
import { transposeText, calculateCapoOptions } from './transpose';

describe('Chord Transposer & Capo Calculator', () => {
  it('transposes plain chord progressions cleanly', () => {
    const res = transposeText('C G Am F', 2, 'sharps');
    expect(res.output).toBe('D A Bm G');
    expect(res.chords.length).toBe(4);
  });

  it('does not mangle English words like A or Am inside bracketed lyric sheets', () => {
    const res = transposeText('[C]A day in the [G]life, I am [Am]here', 2, 'sharps');
    expect(res.output).toBe('[D]A day in the [A]life, I am [Bm]here');
    expect(res.chords.map(c => c.symbol)).toEqual(['D', 'A', 'Bm']);
  });

  it('uses flats automatically when target key is a flat key', () => {
    const res = transposeText('C G Am F', 5, 'auto'); // C -> F Major
    expect(res.output).toBe('F C Dm Bb');
  });

  it('recommends Capo 3 (G D Em C) for Bb F Gm Eb', () => {
    const res = transposeText('Bb F Gm Eb', 0, 'flats');
    const capos = calculateCapoOptions(res.chords);
    expect(capos[0].capo).toBe(3);
    expect(capos[0].shapes).toEqual(['G', 'D', 'Em', 'C']);
  });
});
