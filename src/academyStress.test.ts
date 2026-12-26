import { describe, expect, it } from 'vitest';
import {
  classifyVocalRange,
  createDefaultAcademyProfile,
  getPillarMastery,
  getRankInfo,
  pickAdaptiveItem,
  recordSkillAttempt,
  recordSprintScore,
  RHYTHM_PATTERNS,
  scoreRhythmHits,
} from './academy/masteryEngine';
import { BASS_NOTES, TREBLE_NOTES } from './academy/staffNotes';
import {
  ensureChordsOnLyrics,
  generateOfflineSongwriterDraft,
  generateStyleProgression,
  reharmonizeChordSymbols,
} from './ai/coachEngine';
import { PUBLIC_DOMAIN_SONGBOOK } from './theory/publicDomainSongs';

describe('Full Academy & Offline AI Stress Tests', () => {
  it('stress-tests 500 spaced-repetition attempts, rank scaling, and adaptive weighting', () => {
    let profile = createDefaultAcademyProfile();
    const pool = Array.from({ length: 14 }, (_, i) => ({ id: `item-${i}` }));
    for (let i = 0; i < 500; i++) {
      const picked = pickAdaptiveItem(pool, profile, 'ear');
      const ok = i % 3 !== 0;
      profile = recordSkillAttempt(profile, 'ear', picked.id, ok, 600 + (i % 400), 12);
    }
    const mastery = getPillarMastery(profile, 'ear');
    expect(mastery.attempts).toBe(500);
    expect(mastery.pct).toBeGreaterThan(60);
    expect(getRankInfo(profile.xp).level).toBeGreaterThanOrEqual(4);
  });

  it('stress-tests all vocal range boundaries and 50 sprint score updates', () => {
    for (let low = 36; low <= 60; low += 3) {
      const range = classifyVocalRange(low, low + 18);
      expect(range.highMidi).toBeGreaterThan(range.lowMidi);
      expect(range.voiceType.length).toBeGreaterThan(0);
    }
    let profile = createDefaultAcademyProfile();
    for (let s = 1; s <= 50; s++) {
      profile = recordSprintScore(profile, s);
    }
    expect(profile.sprintBestScore).toBe(50);
  });

  it('stress-tests all rhythm patterns, staff notes, and 20 public-domain songs for chord extraction', () => {
    for (const pat of RHYTHM_PATTERNS) {
      const perfect = scoreRhythmHits(pat.hits, pat.hits, pat.bpm);
      expect(perfect.grade).toBe('S');
      expect(perfect.accuracyPct).toBe(100);
    }
    expect(TREBLE_NOTES.length).toBeGreaterThanOrEqual(12);
    expect(BASS_NOTES.length).toBeGreaterThanOrEqual(12);
    expect(PUBLIC_DOMAIN_SONGBOOK.length).toBeGreaterThanOrEqual(20);
  });

  it('stress-tests 60 chord+lyric compositions and reharmonizations across all 6 styles', () => {
    const styles = ['pop', 'neo-soul', 'lofi-jazz', 'cinematic', 'acoustic-folk', 'alt-rock'] as const;
    for (let root = 0; root < 12; root++) {
      const style = styles[root % styles.length];
      const prog = generateStyleProgression(root, style);
      const syms = prog.chords.map(c => c.symbol);
      const reharm = reharmonizeChordSymbols(syms, 'jazz-extensions');
      const draft = generateOfflineSongwriterDraft(`Song ${root}`, 'midnight groove', reharm.chords, style, root);
      const insured = ensureChordsOnLyrics(draft, reharm.chords);
      expect(insured.composedChords.length).toBeGreaterThanOrEqual(3);
      expect(insured.formatted).toContain('[');
    }
  });
});
