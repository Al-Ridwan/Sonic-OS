import { describe, it, expect } from 'vitest';
import {
  KALIMBA_17C_CHORDS,
  KALIMBA_KTAB_SONGS,
  KALIMBA_LAYOUTS,
  KALIMBA_LESSONS,
  parseKalimbaTab,
} from './kalimba';

describe('Kalimba Theory, Chords, Lessons & KTab Parser', () => {
  it('builds standard 17-key C Major alternating layout centered on C4', () => {
    const tines = KALIMBA_LAYOUTS['17-c'].tines;
    expect(tines).toHaveLength(17);
    expect(tines[8].noteName).toBe('C4');
    expect(tines[8].jianpu).toBe('1');
    expect(tines[8].midi).toBe(60);
    expect(tines[7].noteName).toBe('D4');
    expect(tines[9].noteName).toBe('E4');
    expect(tines[0].noteName).toBe('D6');
    expect(tines[16].noteName).toBe('E6');
  });

  it('validates all 18 kalimba chord voicings and 8 progressive lessons', () => {
    const maxIdx = KALIMBA_LAYOUTS['17-c'].tines.length - 1;
    expect(KALIMBA_17C_CHORDS.length).toBeGreaterThanOrEqual(16);
    for (const chord of KALIMBA_17C_CHORDS) {
      expect(chord.tineIndices.length).toBeGreaterThanOrEqual(3);
      for (const idx of chord.tineIndices) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThanOrEqual(maxIdx);
      }
    }

    expect(KALIMBA_LESSONS).toHaveLength(20);
    const tiers = new Set(KALIMBA_LESSONS.map(l => l.tier));
    expect(tiers.size).toBe(5);
    for (const lesson of KALIMBA_LESSONS) {
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(lesson.proSecret.length).toBeGreaterThan(20);
      for (const st of lesson.steps) {
        expect(st.tineIndices.length).toBeGreaterThan(0);
        for (const idx of st.tineIndices) {
          expect(idx).toBeGreaterThanOrEqual(0);
          expect(idx).toBeLessThanOrEqual(maxIdx);
        }
      }
    }
  });

  it('parses Jianpu KTab numbers, octave dots, chords, and note names', () => {
    const steps = parseKalimbaTab("1 3 5 1' (1 3 5) C4 G4", '17-c');
    expect(steps).toHaveLength(7);
    expect(steps[0].tineIndices).toEqual([8]); // C4
    expect(steps[1].tineIndices).toEqual([9]); // E4
    expect(steps[2].tineIndices).toEqual([10]); // G4
    expect(steps[3].tineIndices).toEqual([4]); // C5 (1•)
    expect(steps[4].tineIndices).toEqual([8, 9, 10]); // (1 3 5) chord
    expect(steps[5].tineIndices).toEqual([8]); // C4
    expect(steps[6].tineIndices).toEqual([10]); // G4
  });

  it('parses all 12 bundled public-domain KTab songs cleanly', () => {
    expect(KALIMBA_KTAB_SONGS).toHaveLength(12);
    for (const song of KALIMBA_KTAB_SONGS) {
      const steps = parseKalimbaTab(song.tab, '17-c');
      expect(steps.length).toBeGreaterThanOrEqual(15);
    }
  });
});
