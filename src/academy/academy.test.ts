import { describe, expect, it } from 'vitest';
import {
  classifyVocalRange,
  completeCurriculumLesson,
  createDefaultAcademyProfile,
  CURRICULUM_LESSONS,
  getPillarMastery,
  getRankInfo,
  pickAdaptiveItem,
  recordSkillAttempt,
  recordSprintScore,
  RHYTHM_PATTERNS,
  scoreRhythmHits,
  THEORY_QUIZ_BANK,
} from './masteryEngine';
import { KNOWLEDGE_BASE_CHAPTERS } from './knowledgeBase';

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

  it('scores rhythm hits with millisecond precision and penalizes spacebar-mash spam', () => {
    const perfect = scoreRhythmHits([0, 1, 2, 3], [0.01, 1.0, 1.99, 3.01], 100);
    expect(perfect.grade).toBe('S');
    expect(perfect.accuracyPct).toBeGreaterThanOrEqual(90);

    const missed = scoreRhythmHits([0, 1, 2, 3], [0.5], 100);
    expect(missed.grade).toBe('C');

    const spammed = scoreRhythmHits(
      [0, 1, 2, 3],
      [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5],
      100
    );
    expect(spammed.grade).toBe('C');
    expect(spammed.accuracyPct).toBeLessThan(20);
  });

  it('blocks infinite XP farming on manual completion while tracking verified badges', () => {
    let profile = createDefaultAcademyProfile();
    profile = completeCurriculumLesson(profile, 'gtr-2', 60, false);
    expect(profile.xp).toBe(60);
    expect(profile.verifiedLessonIds).toEqual([]);

    profile = completeCurriculumLesson(profile, 'gtr-2', 60, false);
    expect(profile.xp).toBe(60);

    profile = completeCurriculumLesson(profile, 'gtr-2', 60, true);
    expect(profile.xp).toBe(75);
    expect(profile.verifiedLessonIds).toEqual(['gtr-2']);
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

  it('ships comprehensive knowledge base chapters, 26 study-backed lessons, 6 rhythm patterns, and 16 theory quizzes', () => {
    expect(KNOWLEDGE_BASE_CHAPTERS.length).toBe(8);
    for (const ch of KNOWLEDGE_BASE_CHAPTERS) {
      expect(ch.sections.length).toBeGreaterThanOrEqual(2);
      for (const sec of ch.sections) {
        expect(sec.heading.length).toBeGreaterThan(2);
        expect(sec.body.length).toBeGreaterThan(10);
        expect(sec.drill.length).toBeGreaterThan(10);
      }
    }

    expect(CURRICULUM_LESSONS.length).toBe(144);
    for (const pid of ['guitar', 'vocal', 'piano', 'kalimba', 'ear', 'theory'] as const) {
      expect(CURRICULUM_LESSONS.filter(l => l.pathId === pid).length).toBe(24);
    }
    for (const lesson of CURRICULUM_LESSONS) {
      expect(lesson.keyPoints && lesson.keyPoints.length).toBeGreaterThanOrEqual(1);
      expect(lesson.practiceSteps && lesson.practiceSteps.length).toBeGreaterThanOrEqual(1);
      expect(lesson.drillConfig).toBeDefined();
      if (lesson.drillConfig?.rhythmPatternId) {
        expect(RHYTHM_PATTERNS.some(p => p.id === lesson.drillConfig?.rhythmPatternId)).toBe(true);
      }
    }

    expect(RHYTHM_PATTERNS.length).toBeGreaterThanOrEqual(14);
    expect(THEORY_QUIZ_BANK.length).toBeGreaterThanOrEqual(28);
    for (const q of THEORY_QUIZ_BANK) {
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
    }
  });
});
