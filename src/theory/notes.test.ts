import { describe, it, expect } from 'vitest';
import {
  normalizePitchClass,
  pitchClassToName,
  midiToFreq,
  freqToNoteInfo,
  shouldUseFlatsForKey,
} from './notes';

describe('notes theory core', () => {
  it('normalizes sharp, flat, and enharmonic note names to 0..11', () => {
    expect(normalizePitchClass('C')).toBe(0);
    expect(normalizePitchClass('C#')).toBe(1);
    expect(normalizePitchClass('Db')).toBe(1);
    expect(normalizePitchClass('Bb')).toBe(10);
    expect(normalizePitchClass('E#')).toBe(5);
    expect(normalizePitchClass('Cb')).toBe(11);
    expect(normalizePitchClass('X')).toBe(-1);
  });

  it('spells pitch classes with sharps or flats accurately', () => {
    expect(pitchClassToName(1, false)).toBe('C#');
    expect(pitchClassToName(1, true)).toBe('Db');
    expect(pitchClassToName(10, true)).toBe('Bb');
    expect(pitchClassToName(-2, true)).toBe('Bb');
  });

  it('converts MIDI to frequency with configurable A4 calibration', () => {
    expect(midiToFreq(69, 440)).toBeCloseTo(440, 4);
    expect(midiToFreq(69, 432)).toBeCloseTo(432, 4);
    expect(midiToFreq(40, 440)).toBeCloseTo(82.4069, 2);
  });

  it('maps frequencies back to note, octave, and cents', () => {
    const lowE = freqToNoteInfo(82.41, 440);
    expect(lowE.note).toBe('E');
    expect(lowE.octave).toBe(2);
    expect(Math.abs(lowE.cents)).toBeLessThan(1);

    const sharpA4 = freqToNoteInfo(445, 440);
    expect(sharpA4.note).toBe('A');
    expect(sharpA4.octave).toBe(4);
    expect(sharpA4.cents).toBeGreaterThan(15);
  });

  it('identifies flat keys accurately for enharmonic spelling', () => {
    expect(shouldUseFlatsForKey(5, false)).toBe(true);  // F Major
    expect(shouldUseFlatsForKey(10, false)).toBe(true); // Bb Major
    expect(shouldUseFlatsForKey(7, false)).toBe(false); // G Major
    expect(shouldUseFlatsForKey(2, true)).toBe(true);   // D minor
  });
});
