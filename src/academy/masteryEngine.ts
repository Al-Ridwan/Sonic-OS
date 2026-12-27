import { CONSERVATORY_LESSONS } from './conservatoryCurriculum';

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
  verifiedLessonIds?: string[];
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

export interface LessonDrillConfig {
  bpm?: number;
  keyRootPc?: number;
  chords?: string[];            // Wait-Mode exact chord sequence
  rhythmPatternId?: string;     // Rhythm Coach pattern ID
  clef?: 'treble' | 'bass' | 'grand';
  chromatic?: boolean;          // Enables sharps/flats in Sight-Reading
  requiredAccuracyPct?: number; // Default 85
  requiredStreak?: number;      // Default 8
}

export interface CurriculumLesson {
  id: string;
  pathId: 'guitar' | 'piano' | 'ear' | 'theory' | 'vocal' | 'kalimba';
  tier?: 1 | 2 | 3 | 4 | 5 | 6;
  level: 'Beginner' | 'Intermediate' | 'Pro';
  title: string;
  description: string;
  xpReward: number;
  targetTab: 'waitmode' | 'sight' | 'rhythm' | 'vocal' | 'ear' | 'theory' | 'solo' | 'dictation' | 'sprint' | 'workout' | 'kalimba';
  durationMin: number;
  keyPoints?: string[];
  practiceSteps?: string[];
  drillConfig?: LessonDrillConfig;
}

export interface RhythmPatternDef {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Pro';
  bpm: number;
  /** Beat count per bar (defaults to 4; supports 3, 5, 6, 7 for odd/compound meters) */
  beatsPerBar?: number;
  /** Beat offsets within a bar (0 = beat 1, 0.5 = & of 1, 1 = beat 2, etc.) */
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
  id: 'guitar' | 'piano' | 'ear' | 'theory' | 'vocal' | 'kalimba';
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
  {
    id: 'kalimba',
    title: 'Kalimba Mastery Path',
    subtitle: 'Zero to Mastery: 17/21-key tine map, thumb alternation, glissandos, chords & KTabs',
    accent: 'text-teal-300 border-teal-500/35',
  },
];

export const CURRICULUM_LESSONS: CurriculumLesson[] = CONSERVATORY_LESSONS;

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
  {
    id: 'rhy-offbeat-skank',
    title: 'Offbeat Reggae / Funk Anticipation',
    level: 'Intermediate',
    bpm: 94,
    hits: [0.5, 1.5, 2.5, 3.5],
    tokens: [
      { beat: 0, kind: 'rest' },
      { beat: 0.5, kind: 'eighth' },
      { beat: 1.5, kind: 'eighth' },
      { beat: 2.5, kind: 'eighth' },
      { beat: 3.5, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-bossa',
    title: 'Bossa Nova Clave Pulse',
    level: 'Pro',
    bpm: 104,
    hits: [0, 1.5, 2.5, 3.5],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 1.5, kind: 'quarter' },
      { beat: 2.5, kind: 'quarter' },
      { beat: 3.5, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-waltz-34',
    title: '3/4 Waltz Pulse',
    level: 'Beginner',
    bpm: 96,
    beatsPerBar: 3,
    hits: [0, 1, 2],
    tokens: [
      { beat: 0, kind: 'quarter' },
      { beat: 1, kind: 'quarter' },
      { beat: 2, kind: 'quarter' },
    ],
  },
  {
    id: 'rhy-68-compound',
    title: '6/8 Compound Sway (2 Big Beats)',
    level: 'Intermediate',
    bpm: 112,
    beatsPerBar: 6,
    hits: [0, 2, 3, 5],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 2, kind: 'eighth' },
      { beat: 3, kind: 'dotted' },
      { beat: 5, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-16th-funk',
    title: '16th-Note Funk Ghost Pocket',
    level: 'Intermediate',
    bpm: 88,
    beatsPerBar: 4,
    hits: [0, 0.75, 1, 1.5, 2.25, 3, 3.75],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 0.75, kind: 'eighth' },
      { beat: 1, kind: 'eighth' },
      { beat: 1.5, kind: 'eighth' },
      { beat: 2.25, kind: 'eighth' },
      { beat: 3, kind: 'dotted' },
      { beat: 3.75, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-triplet-shuffle',
    title: 'Blues Triplet Shuffle (1 - a 2 - a)',
    level: 'Intermediate',
    bpm: 92,
    beatsPerBar: 4,
    hits: [0, 0.67, 1, 1.67, 2, 2.67, 3, 3.67],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 0.67, kind: 'eighth' },
      { beat: 1, kind: 'dotted' },
      { beat: 1.67, kind: 'eighth' },
      { beat: 2, kind: 'dotted' },
      { beat: 2.67, kind: 'eighth' },
      { beat: 3, kind: 'dotted' },
      { beat: 3.67, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-charleston',
    title: 'Jazz Charleston Comping',
    level: 'Intermediate',
    bpm: 116,
    beatsPerBar: 4,
    hits: [0, 1.5],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 1.5, kind: 'quarter' },
      { beat: 2.5, kind: 'rest' },
    ],
  },
  {
    id: 'rhy-54-takefive',
    title: '5/4 Odd-Meter Groove (3 + 2)',
    level: 'Pro',
    bpm: 118,
    beatsPerBar: 5,
    hits: [0, 1.5, 3, 4],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 1.5, kind: 'dotted' },
      { beat: 3, kind: 'quarter' },
      { beat: 4, kind: 'quarter' },
    ],
  },
  {
    id: 'rhy-78-balkan',
    title: '7/8 Asymmetrical Riff (2 + 2 + 3)',
    level: 'Pro',
    bpm: 132,
    beatsPerBar: 7,
    hits: [0, 2, 4, 6],
    tokens: [
      { beat: 0, kind: 'quarter' },
      { beat: 2, kind: 'quarter' },
      { beat: 4, kind: 'dotted' },
      { beat: 6, kind: 'eighth' },
    ],
  },
  {
    id: 'rhy-3over4-poly',
    title: '3-Against-4 Polyrhythmic Push',
    level: 'Pro',
    bpm: 94,
    beatsPerBar: 4,
    hits: [0, 1.33, 2.67],
    tokens: [
      { beat: 0, kind: 'dotted' },
      { beat: 1.33, kind: 'dotted' },
      { beat: 2.67, kind: 'dotted' },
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
  {
    id: 'q-tritone-sub',
    topic: 'Harmony',
    prompt: 'What is the tritone substitution for G7 resolving to Cmaj7?',
    audioMidi: [61, 65, 68, 71],
    options: ['Db7', 'Bb7', 'Eb7', 'F#7'],
    answerIndex: 0,
    explanation: 'Db7 is a tritone (6 semitones) away from G7 and shares the exact same guide-tone tritone (B and F), creating smooth chromatic bass Db → C.',
  },
  {
    id: 'q-mixolydian',
    topic: 'Scales',
    prompt: 'Which mode is a Major scale with a lowered 7th (b7), ideal for blues-rock and dominant 7th vamps?',
    audioMidi: [67, 69, 71, 72, 74, 76, 77, 79],
    options: ['Mixolydian', 'Lydian', 'Dorian', 'Phrygian'],
    answerIndex: 0,
    explanation: 'Mixolydian (1 – 2 – 3 – 4 – 5 – 6 – b7) is built on the 5th degree of a major scale and fits V7 grooves perfectly.',
  },
  {
    id: 'q-borrowed-iv',
    topic: 'Harmony',
    prompt: 'Playing Fm inside the key of C Major is an example of what harmonic technique?',
    audioMidi: [65, 68, 72],
    options: ['Modal Interchange (Borrowed Minor iv)', 'Secondary Dominant', 'Deceptive Cadence', 'Quartal Voicing'],
    answerIndex: 0,
    explanation: 'Borrowing the minor iv chord (Fm) from C parallel minor adds a bittersweet nostalgic pull back to C major.',
  },
  {
    id: 'q-shell-voicing',
    topic: 'Chords',
    prompt: 'Which two notes in a 7th chord are called "guide tones" because they define its quality and voice-lead smoothly?',
    audioMidi: [64, 70],
    options: ['3rd and 7th', 'Root and 5th', 'Root and 9th', '5th and 11th'],
    answerIndex: 0,
    explanation: 'The 3rd determines major/minor quality and the 7th determines maj7 vs dom7/m7 tension—leaving out the 5th creates clean shell voicings.',
  },
  {
    id: 'q-key-3sharps',
    topic: 'Keys',
    prompt: 'Which Major key has 3 sharps (F#, C#, G#)?',
    audioMidi: [69, 73, 76],
    options: ['A Major', 'E Major', 'D Major', 'B Major'],
    answerIndex: 0,
    explanation: 'The last sharp (G#) is always a half-step below the Major tonic: G# + 1 semitone = A Major.',
  },
  {
    id: 'q-phrygian',
    topic: 'Scales',
    prompt: 'Which minor mode features a dark, Spanish/flamenco flattened 2nd degree (b2)?',
    audioMidi: [64, 65, 67, 69, 71],
    options: ['Phrygian', 'Dorian', 'Aeolian', 'Mixolydian'],
    answerIndex: 0,
    explanation: 'Phrygian (1 – b2 – b3 – 4 – 5 – b6 – b7) gets its dramatic tension from the half-step between degrees 1 and b2.',
  },
  {
    id: 'q-m6-interval',
    topic: 'Intervals',
    prompt: 'How many semitones are in a Major 6th (M6) interval (e.g., C up to A)?',
    audioMidi: [60, 69],
    options: ['9 semitones', '8 semitones', '7 semitones', '10 semitones'],
    answerIndex: 0,
    explanation: 'C → A spans 9 semitones (Major 6th), while C → Ab is 8 semitones (Minor 6th).',
  },
  {
    id: 'q-deceptive',
    topic: 'Harmony',
    prompt: 'When a Dominant V7 chord resolves unexpectedly to vi instead of I (e.g., G7 → Am in C Major), what is it called?',
    audioMidi: [69, 72, 76],
    options: ['Deceptive Cadence', 'Plagal Cadence', 'Half Cadence', 'Picardy Third'],
    answerIndex: 0,
    explanation: 'A V → vi resolution delays the feeling of final arrival while still resolving smoothly because vi shares two notes (C and E) with I.',
  },
  {
    id: 'q-backdoor-iivi',
    topic: 'Harmony',
    prompt: 'In C Major, which progression is a classic "Backdoor II–V" resolution?',
    audioMidi: [65, 68, 72, 75],
    options: ['Fm7 – Bb7 – Cmaj7', 'Dm7 – G7 – Cmaj7', 'Em7 – A7 – Dm7', 'Bm7b5 – E7 – Am7'],
    answerIndex: 0,
    explanation: 'Borrowing iv7 (Fm7) and bVII7 (Bb7) from parallel minor resolves smoothly up a whole step into Imaj7.',
  },
  {
    id: 'q-upper-structure',
    topic: 'Chords',
    prompt: 'Stacking an Ab Major triad over a G7 shell (F–B) creates which altered dominant colors?',
    audioMidi: [55, 59, 65, 68, 72, 75],
    options: ['G7(b9, #5 / b13)', 'G13(#11)', 'G9sus4', 'Gmaj9'],
    answerIndex: 0,
    explanation: 'Ab = b9, C = natural 4/11 (or omit), Eb = #5/b13 over G7, giving instant modern jazz altered tension.',
  },
  {
    id: 'q-contrary-motion',
    topic: 'Harmony',
    prompt: 'In counterpoint, which voice-leading motion gives two lines maximum independence?',
    options: ['Contrary motion (moving in opposite directions)', 'Parallel octaves', 'Parallel fifths', 'Static unison'],
    answerIndex: 0,
    explanation: 'When the melody ascends while the bass descends (or vice versa), both voices remain clear and distinct.',
  },
  {
    id: 'q-pivot-mod',
    topic: 'Harmony',
    prompt: 'Which chord acts as a smooth diatonic pivot chord to modulate from C Major to G Major?',
    audioMidi: [69, 72, 76],
    options: ['Am (vi in C, ii in G)', 'F (IV in C)', 'Bb (bVII in C)', 'Db (bII in C)'],
    answerIndex: 0,
    explanation: 'Am belongs to both keys, letting you pivot seamlessly into Am – D7 – G.',
  },
  {
    id: 'q-avoid-note',
    topic: 'Chords',
    prompt: 'Which natural extension is typically avoided on a Major 7th chord and raised to #11 instead?',
    audioMidi: [60, 64, 67, 71, 78],
    options: ['Natural 11th (4th)', 'Major 9th (2nd)', 'Major 13th (6th)', 'Perfect 5th'],
    answerIndex: 0,
    explanation: 'The natural 11th (F) clashes by a minor 9th against the major 3rd (E); raising it to #11 (F#) creates lush Lydian color.',
  },
  {
    id: 'q-harmonic-minor',
    topic: 'Scales',
    prompt: 'What single change turns Natural Minor into Harmonic Minor?',
    audioMidi: [69, 71, 72, 74, 76, 77, 80],
    options: ['Raise the 7th degree by 1 semitone', 'Raise the 6th degree', 'Lower the 2nd degree', 'Raise the 4th degree'],
    answerIndex: 0,
    explanation: 'Raising the 7th creates a strong leading tone (G# → A) and turns minor v into dominant V7.',
  },
  {
    id: 'q-locrian',
    topic: 'Scales',
    prompt: 'Which mode is built on the 7th degree of a Major scale and features both b2 and b5?',
    audioMidi: [59, 60, 62, 64, 65, 67, 69],
    options: ['Locrian', 'Phrygian', 'Dorian', 'Aeolian'],
    answerIndex: 0,
    explanation: 'Locrian (1 – b2 – b3 – 4 – b5 – b6 – b7) is the darkest mode and naturally fits m7b5 chords.',
  },
  {
    id: 'q-key-4flats',
    topic: 'Keys',
    prompt: 'Which Major key has 4 flats (Bb, Eb, Ab, Db)?',
    audioMidi: [68, 72, 75],
    options: ['Ab Major', 'Eb Major', 'Db Major', 'Bb Major'],
    answerIndex: 0,
    explanation: 'For flat keys, the second-to-last flat names the Major key: Bb, Eb, [Ab], Db → Ab Major.',
  },
  {
    id: 'q-hendrix-chord',
    topic: 'Chords',
    prompt: 'The iconic "Hendrix chord" (7#9) blends which two clashing intervals over a dominant 7th?',
    audioMidi: [64, 68, 70, 74, 79],
    options: ['Major 3rd and Minor 3rd (#9)', 'Major 7th and Minor 7th', 'Perfect 4th and Tritone', 'Major 6th and Minor 6th'],
    answerIndex: 0,
    explanation: 'The #9 is enharmonically a minor 3rd placed an octave above the major 3rd, creating raw blues-rock grit.',
  },
  {
    id: 'q-bebop-dom',
    topic: 'Scales',
    prompt: 'Which passing tone does the Bebop Dominant scale add to Mixolydian so chord tones land on downbeats?',
    audioMidi: [67, 69, 71, 72, 74, 76, 77, 78, 79],
    options: ['Natural Major 7th', 'Flat 5th', 'Flat 2nd', 'Sharp 5th'],
    answerIndex: 0,
    explanation: 'Adding the natural 7th between b7 and root turns the 7-note scale into an 8-note symmetrical grid.',
  },
  {
    id: 'q-quartal-voicing',
    topic: 'Chords',
    prompt: 'A "So What" / quartal jazz piano voicing stacks intervals primarily in:',
    audioMidi: [62, 67, 72, 77, 81],
    options: ['Perfect 4ths (with a Major 3rd on top)', 'Major 3rds only', 'Minor 2nds only', 'Octaves and 5ths'],
    answerIndex: 0,
    explanation: 'Stacking 4–4–4–3 (e.g., D–G–C–F–A) produces an open, modern modal sound popularized by Bill Evans and McCoy Tyner.',
  },
  {
    id: 'q-compound-68',
    topic: 'Intervals',
    prompt: 'In 6/8 time, how are the six eighth notes felt in a standard groove?',
    options: ['Two big dotted-quarter beats (3 + 3)', 'Three quarter-note beats (2 + 2 + 2)', 'Six slow quarter beats', 'Four beats with a rest'],
    answerIndex: 0,
    explanation: '6/8 is a compound duple meter—two main beats, each subdivided into three eighth notes.',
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
    verifiedLessonIds: [],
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
      verifiedLessonIds: Array.isArray(parsed.verifiedLessonIds) ? parsed.verifiedLessonIds : [],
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

export function completeCurriculumLesson(
  profile: AcademyProfile,
  lessonId: string,
  xpReward: number,
  verified = true
): AcademyProfile {
  const alreadyCompleted = profile.completedLessonIds.includes(lessonId);
  const prevVerified = profile.verifiedLessonIds ?? [];
  const alreadyVerified = prevVerified.includes(lessonId);

  // Manual clicks earn XP only once; verified audio/MIDI replays still earn 25% practice XP
  const earned = alreadyCompleted ? (verified ? Math.round(xpReward * 0.25) : 0) : xpReward;

  const next: AcademyProfile = {
    ...profile,
    xp: profile.xp + earned,
    dailyXp: profile.dailyXp + earned,
    lastDateIso: localDateIso(),
    completedLessonIds: alreadyCompleted ? profile.completedLessonIds : [...profile.completedLessonIds, lessonId],
    verifiedLessonIds:
      verified && !alreadyVerified ? [...prevVerified, lessonId] : prevVerified,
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

  const extraTaps = Math.max(0, actualBeats.length - expectedBeats.length);
  const spamPenalty = extraTaps * 12; // -12% per extra spacebar mash
  const rawPct = Math.round((totalScore / expectedBeats.length) * 100);
  const accuracyPct = Math.max(0, rawPct - spamPenalty);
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
