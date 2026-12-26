import { describe, expect, it } from 'vitest';
import {
  classifyVocalRange,
  completeCurriculumLesson,
  createDefaultAcademyProfile,
  getPillarMastery,
  getRankInfo,
  pickAdaptiveItem,
  recordSkillAttempt,
  recordSprintScore,
  scoreRhythmHits,
} from './masteryEngine';

describe('SONIC.OS Music Academy Engine', () => {
  it('computes ranks and XP progress accurately', () => {
    expect(getRankInfo(0).title).toBe('Apprentice');
    expect(getRankInfo(600).title).toBe('Stage Musician');
    expect(getRankInfo(6000).title).toBe('Academy Maestro');
    expect(getRankInfo(6000).progressPct).toBe(100);
  });

  it('tracks per-pillar mastery and spaced-repetition attempts', () => {
    let profile = createDefaultAcademyProfile();
    profile = recordSkillAttempt(profile, 'ear', 'm3', true, 800, 15);
    profile = recordSkillAttempt(profile, 'ear', 'TT', false, 1500, 15);
    const mastery = getPillarMastery(profile, 'ear');
    expect(mastery.attempts).toBe(2);
    expect(mastery.pct).toBe(50);
    expect(profile.xp).toBeGreaterThan(15);

    const items = [{ id: 'm3' }, { id: 'TT' }, { id: 'P5' }];
    const picked = pickAdaptiveItem(items, profile, 'ear', 'm3');
    expect(['TT', 'P5']).toContain(picked.id);
  });

  it('completes curriculum lessons idempotently while awarding bonus XP', () => {
    let profile = createDefaultAcademyProfile();
    profile = completeCurriculumLesson(profile, 'gtr-1', 60);
    expect(profile.completedLessonIds).toEqual(['gtr-1']);
    expect(profile.xp).toBe(60);

    profile = completeCurriculumLesson(profile, 'gtr-1', 60);
    expect(profile.completedLessonIds).toEqual(['gtr-1']);
    expect(profile.xp).toBe(75);
  });

  it('scores rhythm hits with millisecond precision and letter grades', () => {
    const perfect = scoreRhythmHits([0, 1, 2, 3], [0.01, 1.0, 1.99, 3.01], 100);
    expect(perfect.grade).toBe('S');
    expect(perfect.accuracyPct).toBeGreaterThanOrEqual(90);

    const missed = scoreRhythmHits([0, 1, 2, 3], [0.5], 100);
    expect(missed.grade).toBe('C');
  });

  it('classifies vocal range voice types and records sprint high scores', () => {
    const baritone = classifyVocalRange(45, 62); // A2..D4
    expect(baritone.voiceType).toBe('Baritone');
    const soprano = classifyVocalRange(60, 81); // C4..A5
    expect(soprano.voiceType).toBe('Soprano');

    let profile = createDefaultAcademyProfile();
    profile = recordSprintScore(profile, 22);
    expect(profile.sprintBestScore).toBe(22);
    expect(profile.xp).toBe(66);
  });
});
