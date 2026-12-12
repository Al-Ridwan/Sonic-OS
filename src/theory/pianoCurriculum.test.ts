import { describe, it, expect } from 'vitest';
import { PIANO_CURRICULUM, TIER_META, type CurriculumTier } from './pianoCurriculum';

describe('Conservatory 6-Tier Piano Curriculum Integrity', () => {
  it('contains 24 structured lessons spanning all 6 tiers (4 per tier)', () => {
    expect(PIANO_CURRICULUM.length).toBe(24);
    for (const tier of [1, 2, 3, 4, 5, 6] as CurriculumTier[]) {
      expect(TIER_META[tier]).toBeDefined();
      const tierLessons = PIANO_CURRICULUM.filter(l => l.tier === tier);
      expect(tierLessons.length).toBe(4);
    }
  });

  it('verifies every lesson step has valid 88-key MIDI notes (21..108) and matching fingerings', () => {
    for (const lesson of PIANO_CURRICULUM) {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(4);
      expect(lesson.techniqueFocus.length).toBeGreaterThan(5);
      expect(lesson.tip.length).toBeGreaterThan(10);
      for (const step of lesson.steps) {
        expect(step.midiNotes.length).toBeGreaterThanOrEqual(1);
        expect(step.fingers.length).toBe(step.midiNotes.length);
        for (const m of step.midiNotes) {
          expect(m).toBeGreaterThanOrEqual(21);
          expect(m).toBeLessThanOrEqual(108);
        }
      }
    }
  });
});
