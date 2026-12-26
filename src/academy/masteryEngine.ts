export const ACADEMY_STORAGE_KEY = 'sonic-os-academy-v1';

export type AcademyPillar =
  | 'ear'
  | 'sight'
  | 'rhythm'
  | 'songs'
  | 'vocal'
  | 'theory'
  | 'solo'
  | 'dictation'
  | 'sprint';

export interface VocalRangeProfile {
  lowMidi: number;
  highMidi: number;
  voiceType: 'Bass' | 'Baritone' | 'Tenor' | 'Alto' | 'Mezzo-Soprano' | 'Soprano';
  measuredAt: number;
}

export interface SkillStat {
  attempts: number;
  correct: number;
  streak: number;
  lastSeenAt: number;
  avgLatencyMs: number;
}

export interface SongHighScore {
  songId: string;
  bestAccuracy: number;
  bestCombo: number;
  completedAt: number;
}

export interface AcademyProfile {
  xp: number;
  dailyXp: number;
  dailyGoalXp: number;
  lastDateIso: string;
  completedLessonIds: string[];
  skillStats: Record<string, SkillStat>; // key: `${pillar}:${itemId}`
  songScores: Record<string, SongHighScore>;
  vocalRange?: VocalRangeProfile;
  sprintBestScore?: number;
}

export interface RankInfo {
  title: string;
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export interface CurriculumLesson {
  id: string;
  pathId: 'guitar' | 'piano' | 'ear' | 'theory' | 'vocal';
  level: 'Beginner' | 'Intermediate' | 'Pro';
  title: string;
  description: string;
  xpReward: number;
  targetTab: 'waitmode' | 'sight' | 'rhythm' | 'vocal' | 'ear' | 'theory' | 'solo' | 'dictation' | 'sprint' | 'workout';
  durationMin: number;
}

export interface RhythmPatternDef {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Pro';
  bpm: number;
  /** Beat offsets within a 4-beat bar (0 = beat 1, 0.5 = & of 1, 1 = beat 2, etc.) */
  hits: number[];
  /** Visual tokens for SVG notation */
  tokens: Array<{ beat: number; kind: 'quarter' | 'eighth' | 'rest' | 'dotted' }>;
}

export interface TheoryQuizQuestion {
  id: string;
  topic: 'Intervals' | 'Chords' | 'Keys' | 'Scales' | 'Harmony';
  prompt: string;
  audioMidi?: number[];
  options: string[];
  answerIndex: number;
  explanation: string;
}

const RANKS: { title: string; minXp: number }[] = [
  { title: 'Apprentice', minXp: 0 },
  { title: 'Bedroom Jammer', minXp: 200 },
  { title: 'Stage Musician', minXp: 550 },
  { title: 'Session Player', minXp: 1100 },
  { title: 'Studio Arranger', minXp: 2000 },
  { title: 'Virtuoso', minXp: 3400 },
  { title: 'Academy Maestro', minXp: 5500 },
];

export const CURRICULUM_PATHS: {
  id: 'guitar' | 'piano' | 'ear' | 'theory' | 'vocal';
  title: string;
  subtitle: string;
  accent: string;
}[] = [
  {
    id: 'guitar',
    title: 'Guitar Mastery Path',
    subtitle: 'Open chords, live mic Wait-Mode songs, rhythm pocket & CAGED fluency',
    accent: 'text-cyan-300 border-cyan-500/35',
  },
  {
    id: 'piano',
    title: 'Piano & Sight-Reading Path',
    subtitle: 'Treble & Bass clef fluency, grand staff drills, and chord voicings',
    accent: 'text-fuchsia-300 border-fuchsia-500/35',
  },
  {
    id: 'ear',
    title: 'Golden Ear & Vocal Pitch',
    subtitle: 'Spaced-repetition intervals, chord qualities, and live pitch-contour intonation',
    accent: 'text-emerald-300 border-emerald-500/35',
  },
  {
    id: 'theory',
    title: 'Harmony & Composition',
    subtitle: 'Key signatures, Roman numerals, modes, and functional reharmonization',
    accent: 'text-amber-300 border-amber-500/35',
  },
  {
    id: 'vocal',
    title: 'Vocal Mastery Path',
    subtitle: 'Range calibration, breath control, pitch lock, interval singing & melody review',
    accent: 'text-rose-300 border-rose-500/35',
  },
];

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  {
    id: 'gtr-1',
    pathId: 'guitar',
    level: 'Beginner',
    title: 'Clean Open-Chord Transitions (Wait-Mode)',
    description: 'Play through a 4-chord folk classic with live mic chord recognition waiting on every change.',
    xpReward: 60,
    targetTab: 'waitmode',
    durationMin: 4,
  },
  {
    id: 'gtr-2',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'Syncopated Backbeat Strumming Groove',
    description: 'Lock eighth-note offbeats within ±35ms in the Rhythm Reading Coach.',
    xpReward: 80,
    targetTab: 'rhythm',
    durationMin: 4,
  },
  {
    id: 'gtr-3',
    pathId: 'guitar',
    level: 'Pro',
    title: 'Full Song Play-Along (Zero-Miss Combo)',
    description: 'Complete a full Songbook progression in Wait-Mode with 90%+ accuracy.',
    xpReward: 120,
    targetTab: 'waitmode',
    durationMin: 5,
  },
  {
    id: 'pno-1',
    pathId: 'piano',
    level: 'Beginner',
    title: 'Treble Clef Landmarks (C4–G5)',
    description: 'Sight-read 10 treble staff notes via MIDI, mic, or on-screen keyboard.',
    xpReward: 60,
    targetTab: 'sight',
    durationMin: 3,
  },
  {
    id: 'pno-2',
    pathId: 'piano',
    level: 'Intermediate',
    title: 'Bass Clef Foundation (E2–C4)',
    description: 'Master left-hand bass clef reading using spaced-repetition weakness tracking.',
    xpReward: 80,
    targetTab: 'sight',
    durationMin: 4,
  },
  {
    id: 'pno-3',
    pathId: 'piano',
    level: 'Pro',
    title: 'Grand Staff Rapid Fluency',
    description: 'Identify mixed Treble & Bass clef notes under 1.8s average response time.',
    xpReward: 120,
    targetTab: 'sight',
    durationMin: 5,
  },
  {
    id: 'ear-1',
    pathId: 'ear',
    level: 'Beginner',
    title: 'Core Intervals (m3, M3, P4, P5, Octave)',
    description: 'Train your ear with adaptive spaced repetition that focuses on missed intervals.',
    xpReward: 60,
    targetTab: 'ear',
    durationMin: 4,
  },
  {
    id: 'ear-2',
    pathId: 'ear',
    level: 'Intermediate',
    title: 'Vocal & Melodic Intonation Trace',
    description: 'Sing or play a Major Scale on the live pitch-contour graph within ±20 cents.',
    xpReward: 85,
    targetTab: 'vocal',
    durationMin: 4,
  },
  {
    id: 'ear-3',
    pathId: 'ear',
    level: 'Pro',
    title: '7th Chord Quality Recognition',
    description: 'Distinguish maj7, m7, dom7, and half-diminished (m7b5) by ear.',
    xpReward: 120,
    targetTab: 'ear',
    durationMin: 5,
  },
  {
    id: 'thy-1',
    pathId: 'theory',
    level: 'Beginner',
    title: 'Key Signatures & Relative Minors',
    description: 'Pass interactive audio-backed theory challenges on major/minor key relationships.',
    xpReward: 60,
    targetTab: 'theory',
    durationMin: 3,
  },
  {
    id: 'thy-2',
    pathId: 'theory',
    level: 'Intermediate',
    title: 'Roman Numerals & Diatonic Harmony',
    description: 'Identify ii–V–I, vi–IV–I–V, and borrowed chords in real progressions.',
    xpReward: 90,
    targetTab: 'theory',
    durationMin: 4,
  },
  {
    id: 'thy-3',
    pathId: 'theory',
    level: 'Pro',
    title: 'Modes & Jazz Chord Construction',
    description: 'Master Dorian, Mixolydian, Lydian, and extended chord formulas.',
    xpReward: 120,
    targetTab: 'theory',
    durationMin: 5,
  },
  {
    id: 'voc-1',
    pathId: 'vocal',
    level: 'Beginner',
    title: 'Range Calibration & Breath Support',
    description: 'Measure your comfortable range and complete a 5-min breath + siren warm-up.',
    xpReward: 65,
    targetTab: 'vocal',
    durationMin: 5,
  },
  {
    id: 'voc-2',
    pathId: 'vocal',
    level: 'Intermediate',
    title: 'Pitch Lock & No-Scooping Control',
    description: 'Hit and hold 5 target notes in your range within ±20¢ without sliding flat.',
    xpReward: 90,
    targetTab: 'vocal',
    durationMin: 4,
  },
  {
    id: 'voc-3',
    pathId: 'vocal',
    level: 'Pro',
    title: 'Record & Review Melody Intonation',
    description: 'Record a vocal phrase over the pitch trace and achieve 80%+ intonation accuracy.',
    xpReward: 120,
    targetTab: 'vocal',
    durationMin: 5,
  },
];

export const RHYTHM_PATTERNS: RhythmPatternDef[] = [
  {
    id: 'rhy-quarters',
    title: 'Four on the Floor (Quarter Pulse)',
    level: 'Beginner',
    bpm: 88,
    hits: [0, 1, 2, 3],
    tokens: [
      { beat: 0, kind: 'quarter' },
      { beat: 1, kind: 'quarter' },
      { beat: 2, kind: 'quarter' },
      { beat: 3, kind: 'quarter' },
    ],
  },
  {
    id: 'rhy-backbeat',
    title: 'Pop Backbeat & Rest',
    level: 'Beginner',
    bpm: 92,
    hits: [0, 1, 2.5, 3],
    tokens: [
      { beat: 0, kind: 'quarter' },
      { beat: 1, kind: 'quarter' },
      { beat: 2, kind: 'rest' },
      { beat: 2.5, kind: 'eighth' },
      { beat: 3, kind: 'quarter' },
    ],
  },
  {
    id: 'rhy-eighths',
    title: 'Driving Eighth-Note Groove',
    level: 'Intermediate',
    bpm: 96,
    hits: [0, 0.5, 1, 2, 2.5, 3],
    tokens: [
      { beat: 0, kind: 'eighth' },
      { beat: 0.5, kind: 'eighth' },
      { beat: 1, kind: 'quarter' },
      { beat: 2, kind: 'eighth' },
      { beat: 2.5, kind: 'eighth' },
      { beat: 3, kind: 'quarter' },
    ],
  },
  {
    id: 'rhy-syncopated',
    title: 'Syncopated Neo-Soul Push',
    level: 'Pro',
    bpm: 90,
    hits: [0, 0.75, 1.5, 2, 3, 3.5],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 0.75, kind: 'eighth' },
      { beat: 1.5, kind: 'eighth' },
      { beat: 2, kind: 'quarter' },
      { beat: 3, kind: 'eighth' },
      { beat: 3.5, kind: 'eighth' },
    ],
  },
];

export const THEORY_QUIZ_BANK: TheoryQuizQuestion[] = [
  {
    id: 'q-rel-min',
    topic: 'Keys',
    prompt: 'What is the relative minor of G Major?',
    audioMidi: [64, 67, 71],
    options: ['E Minor', 'D Minor', 'B Minor', 'A Minor'],
    answerIndex: 0,
    explanation: 'The relative minor is always the 6th degree of the major scale (3 semitones down): G → E Minor.',
  },
  {
    id: 'q-maj7-formula',
    topic: 'Chords',
    prompt: 'Which scale degrees build a Major 7th (maj7) chord?',
    audioMidi: [60, 64, 67, 71],
    options: ['1 – 3 – 5 – 7', '1 – 3 – 5 – b7', '1 – b3 – 5 – b7', '1 – 3 – #5 – 7'],
    answerIndex: 0,
    explanation: 'A maj7 chord stacks a major triad (1–3–5) plus the natural major 7th (11 semitones above the root).',
  },
  {
    id: 'q-dorian',
    topic: 'Scales',
    prompt: 'How does the Dorian mode differ from Natural Minor (Aeolian)?',
    audioMidi: [62, 64, 65, 67, 69, 71, 72],
    options: ['Raised 6th (natural 6)', 'Raised 7th', 'Lowered 2nd', 'Raised 4th'],
    answerIndex: 0,
    explanation: 'Dorian is a minor mode with a bright natural 6th (1 – 2 – b3 – 4 – 5 – 6 – b7), iconic in funk and jazz.',
  },
  {
    id: 'q-tritone',
    topic: 'Intervals',
    prompt: 'How many semitones span a Tritone (augmented 4th / diminished 5th)?',
    audioMidi: [60, 66],
    options: ['6 semitones', '5 semitones', '7 semitones', '8 semitones'],
    answerIndex: 0,
    explanation: 'A tritone splits the 12-semitone octave exactly in half (6 semitones) and drives dominant 7th tension.',
  },
  {
    id: 'q-ii-v-i',
    topic: 'Harmony',
    prompt: 'In the key of C Major, what chords form a classic ii7 – V7 – Imaj7 turnaround?',
    audioMidi: [62, 65, 69, 72],
    options: ['Dm7 – G7 – Cmaj7', 'Em7 – A7 – Dmaj7', 'Am7 – D7 – Gmaj7', 'Fm7 – Bb7 – Ebmaj7'],
    answerIndex: 0,
    explanation: 'In C Major: ii = D (Dm7), V = G (G7), I = C (Cmaj7).',
  },
  {
    id: 'q-m7b5',
    topic: 'Chords',
    prompt: 'Which chord quality naturally occurs on the 7th degree (vii) of a Major scale?',
    audioMidi: [59, 62, 65, 69],
    options: ['Half-diminished (m7b5)', 'Dominant 7th (7)', 'Major 7th (maj7)', 'Minor 7th (m7)'],
    answerIndex: 0,
    explanation: 'Stacking diatonic thirds from scale degree 7 (B–D–F–A in C Major) produces B half-diminished (Bm7b5).',
  },
  {
    id: 'q-lydian',
    topic: 'Scales',
    prompt: 'Which mode creates a dreamy, cinematic sound by raising the 4th degree (#4)?',
    audioMidi: [65, 67, 69, 71, 72],
    options: ['Lydian', 'Mixolydian', 'Phrygian', 'Locrian'],
    answerIndex: 0,
    explanation: 'Lydian (1 – 2 – 3 – #4 – 5 – 6 – 7) removes the half-step tension between 3 and 4 for a floating film-score feel.',
  },
  {
    id: 'q-sec-dom',
    topic: 'Harmony',
    prompt: 'In C Major, what is the secondary dominant (V7/vi) that pulls strongly into Am?',
    audioMidi: [64, 68, 71, 74],
    options: ['E7', 'D7', 'A7', 'B7'],
    answerIndex: 0,
    explanation: 'The dominant 7th chord a 5th above A is E7 (its G# leads up a half-step into A).',
  },
];

function localDateIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultAcademyProfile(): AcademyProfile {
  return {
    xp: 0,
    dailyXp: 0,
    dailyGoalXp: 120,
    lastDateIso: localDateIso(),
    completedLessonIds: [],
    skillStats: {},
    songScores: {},
  };
}

export function loadAcademyProfile(): AcademyProfile {
  try {
    const raw = localStorage.getItem(ACADEMY_STORAGE_KEY);
    if (!raw) return createDefaultAcademyProfile();
    const parsed = JSON.parse(raw) as Partial<AcademyProfile>;
    const today = localDateIso();
    const sameDay = parsed.lastDateIso === today;
    return {
      xp: Math.max(0, Number(parsed.xp ?? 0)),
      dailyXp: sameDay ? Math.max(0, Number(parsed.dailyXp ?? 0)) : 0,
      dailyGoalXp: Math.max(40, Number(parsed.dailyGoalXp ?? 120)),
      lastDateIso: today,
      completedLessonIds: Array.isArray(parsed.completedLessonIds) ? parsed.completedLessonIds : [],
      skillStats: parsed.skillStats && typeof parsed.skillStats === 'object' ? parsed.skillStats : {},
      songScores: parsed.songScores && typeof parsed.songScores === 'object' ? parsed.songScores : {},
      vocalRange: parsed.vocalRange,
      sprintBestScore: typeof parsed.sprintBestScore === 'number' ? parsed.sprintBestScore : 0,
    };
  } catch {
    return createDefaultAcademyProfile();
  }
}

export function saveAcademyProfile(profile: AcademyProfile): void {
  try {
    localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function getRankInfo(xp: number): RankInfo {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) idx = i;
  }
  const current = RANKS[idx];
  const next = RANKS[Math.min(RANKS.length - 1, idx + 1)];
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = idx === RANKS.length - 1 ? 100 : Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return {
    title: current.title,
    level: idx + 1,
    currentXp: xp,
    nextLevelXp: next.minXp,
    progressPct,
  };
}

export function recordSkillAttempt(
  profile: AcademyProfile,
  pillar: AcademyPillar,
  itemId: string,
  correct: boolean,
  latencyMs = 1200,
  xpGain = 10
): AcademyProfile {
  const key = `${pillar}:${itemId}`;
  const prev = profile.skillStats[key] ?? {
    attempts: 0,
    correct: 0,
    streak: 0,
    lastSeenAt: 0,
    avgLatencyMs: latencyMs,
  };
  const nextAttempts = prev.attempts + 1;
  const nextStat: SkillStat = {
    attempts: nextAttempts,
    correct: prev.correct + (correct ? 1 : 0),
    streak: correct ? prev.streak + 1 : 0,
    lastSeenAt: Date.now(),
    avgLatencyMs: Math.round((prev.avgLatencyMs * prev.attempts + latencyMs) / nextAttempts),
  };
  const earned = correct ? xpGain : Math.max(2, Math.floor(xpGain / 4));
  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + earned,
    dailyXp: profile.dailyXp + earned,
    lastDateIso: localDateIso(),
    skillStats: {
      ...profile.skillStats,
      [key]: nextStat,
    },
  };
  saveAcademyProfile(next);
  return next;
}

export function completeCurriculumLesson(profile: AcademyProfile, lessonId: string, xpReward: number): AcademyProfile {
  const already = profile.completedLessonIds.includes(lessonId);
  const earned = already ? Math.round(xpReward * 0.25) : xpReward;
  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + earned,
    dailyXp: profile.dailyXp + earned,
    lastDateIso: localDateIso(),
    completedLessonIds: already ? profile.completedLessonIds : [...profile.completedLessonIds, lessonId],
  };
  saveAcademyProfile(next);
  return next;
}

export function recordSongScore(
  profile: AcademyProfile,
  songId: string,
  accuracy: number,
  combo: number
): AcademyProfile {
  const prev = profile.songScores[songId];
  const earned = Math.round(25 + accuracy * 0.6 + combo * 2);
  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + earned,
    dailyXp: profile.dailyXp + earned,
    lastDateIso: localDateIso(),
    songScores: {
      ...profile.songScores,
      [songId]: {
        songId,
        bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
        bestCombo: Math.max(prev?.bestCombo ?? 0, combo),
        completedAt: Date.now(),
      },
    },
  };
  saveAcademyProfile(next);
  return next;
}

/**
 * Spaced-repetition weighted selector: prioritizes unseen items and weak-accuracy items.
 */
export function pickAdaptiveItem<T extends { id: string }>(
  items: T[],
  profile: AcademyProfile,
  pillar: AcademyPillar,
  excludeId?: string
): T {
  const pool = items.length > 1 && excludeId ? items.filter(i => i.id !== excludeId) : items;
  const weights = pool.map(item => {
    const stat = profile.skillStats[`${pillar}:${item.id}`];
    if (!stat || stat.attempts === 0) return 3.2; // Unseen items get high priority
    const acc = stat.correct / stat.attempts;
    const weakness = 1 - acc;
    const ageHours = Math.min(72, (Date.now() - stat.lastSeenAt) / 3_600_000);
    return 0.6 + weakness * 4.5 + (ageHours / 24) * 0.5;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

export function getPillarMastery(profile: AcademyProfile, pillar: AcademyPillar): { pct: number; attempts: number } {
  const prefix = `${pillar}:`;
  let attempts = 0;
  let correct = 0;
  Object.entries(profile.skillStats).forEach(([k, s]) => {
    if (k.startsWith(prefix)) {
      attempts += s.attempts;
      correct += s.correct;
    }
  });
  return {
    pct: attempts > 0 ? Math.round((correct / attempts) * 100) : 0,
    attempts,
  };
}

export function scoreRhythmHits(
  expectedBeats: number[],
  actualBeats: number[],
  bpm: number
): { accuracyPct: number; meanOffsetMs: number; grade: 'S' | 'A' | 'B' | 'C'; matched: number } {
  if (expectedBeats.length === 0) {
    return { accuracyPct: 0, meanOffsetMs: 0, grade: 'C', matched: 0 };
  }
  const secPerBeat = 60 / Math.max(40, bpm);
  let totalScore = 0;
  let offsetSum = 0;
  let matched = 0;

  for (const exp of expectedBeats) {
    let bestErrBeats = Infinity;
    let signedErrBeats = 0;
    for (const act of actualBeats) {
      const diff = act - exp;
      if (Math.abs(diff) < Math.abs(bestErrBeats)) {
        bestErrBeats = Math.abs(diff);
        signedErrBeats = diff;
      }
    }
    const errMs = bestErrBeats * secPerBeat * 1000;
    if (errMs <= 160) {
      matched++;
      offsetSum += signedErrBeats * secPerBeat * 1000;
      totalScore += Math.max(0, 1 - errMs / 160);
    }
  }

  const accuracyPct = Math.round((totalScore / expectedBeats.length) * 100);
  const meanOffsetMs = matched > 0 ? Math.round(offsetSum / matched) : 0;
  const grade: 'S' | 'A' | 'B' | 'C' =
    accuracyPct >= 90 ? 'S' : accuracyPct >= 75 ? 'A' : accuracyPct >= 55 ? 'B' : 'C';

  return { accuracyPct, meanOffsetMs, grade, matched };
}

export function classifyVocalRange(lowMidi: number, highMidi: number): VocalRangeProfile {
  const low = Math.min(lowMidi, highMidi);
  const high = Math.max(lowMidi, highMidi);
  const mid = (low + high) / 2;
  let voiceType: VocalRangeProfile['voiceType'];
  if (mid < 50) voiceType = 'Bass';
  else if (mid < 55) voiceType = 'Baritone';
  else if (mid < 60) voiceType = 'Tenor';
  else if (mid < 65) voiceType = 'Alto';
  else if (mid < 69) voiceType = 'Mezzo-Soprano';
  else voiceType = 'Soprano';
  return { lowMidi: low, highMidi: high, voiceType, measuredAt: Date.now() };
}

export function saveVocalRange(profile: AcademyProfile, lowMidi: number, highMidi: number): AcademyProfile {
  const range = classifyVocalRange(lowMidi, highMidi);
  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + 35,
    dailyXp: profile.dailyXp + 35,
    vocalRange: range,
  };
  saveAcademyProfile(next);
  return next;
}

export function recordSprintScore(profile: AcademyProfile, score: number): AcademyProfile {
  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + Math.max(15, score * 3),
    dailyXp: profile.dailyXp + Math.max(15, score * 3),
    sprintBestScore: Math.max(profile.sprintBestScore ?? 0, score),
  };
  saveAcademyProfile(next);
  return next;
}
