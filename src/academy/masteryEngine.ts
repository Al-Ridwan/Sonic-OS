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
  keyPoints?: string[];
  practiceSteps?: string[];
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
  // GUITAR MASTERY PATH (6 lessons)
  {
    id: 'gtr-1',
    pathId: 'guitar',
    level: 'Beginner',
    title: 'Clean Open-Chord Transitions (Wait-Mode)',
    description: 'Play through a 4-chord folk classic with live mic chord recognition waiting on every change.',
    xpReward: 60,
    targetTab: 'waitmode',
    durationMin: 4,
    keyPoints: ['Keep fingertips arched so adjacent strings ring clearly', 'Pivot shared anchor fingers between chords'],
    practiceSteps: ['Open Wait-Mode Songs and pick House of the Rising Sun', 'Enable Mic Wait-Mode and complete 1 full pass with zero muted strings'],
  },
  {
    id: 'gtr-2',
    pathId: 'guitar',
    level: 'Beginner',
    title: 'Fretboard Landmark Fluency (60s Sprint)',
    description: 'Memorize natural notes on the Low E and A strings to unlock instant barre chord roots.',
    xpReward: 70,
    targetTab: 'sprint',
    durationMin: 3,
    keyPoints: ['3rd, 5th, 7th, 9th, and 12th fret inlays are your GPS anchors', 'B–C and E–F are 1 fret apart; all others are 2 frets'],
    practiceSteps: ['Run two 60-Second Fluency Sprints aiming for 15+ hits', 'Say each note name aloud as you find it on the neck'],
  },
  {
    id: 'gtr-3',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'Syncopated Backbeat Strumming Groove',
    description: 'Lock eighth-note offbeats within ±35ms in the Rhythm Reading Coach.',
    xpReward: 85,
    targetTab: 'rhythm',
    durationMin: 4,
    keyPoints: ['Keep your strumming wrist moving continuously like a pendulum', 'Accent beats 2 and 4 for instant pocket'],
    practiceSteps: ['Select Driving Eighth-Note Groove in Rhythm Coach', 'Achieve Grade A or S with mean offset inside ±25ms'],
  },
  {
    id: 'gtr-4',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'String Bending & Target Pitch Control',
    description: 'Master half-step (+100¢) and whole-step (+200¢) bends with zero sharp/flat guesswork.',
    xpReward: 95,
    targetTab: 'solo',
    durationMin: 5,
    keyPoints: ['Use 2–3 fingers together to push the string', 'Rotate from your wrist rather than extending fingers straight'],
    practiceSteps: ['Open Guitar Solo Lab → String Bend Trainer', 'Lock 5 whole-step bends on D4→E4 into emerald (±15¢)'],
  },
  {
    id: 'gtr-5',
    pathId: 'guitar',
    level: 'Pro',
    title: 'Chord-Tone Targeting & Call-and-Response Solos',
    description: 'Improvise melodically over live changes by targeting gold chord tones on beat 1.',
    xpReward: 120,
    targetTab: 'solo',
    durationMin: 6,
    keyPoints: ['Land on the 3rd or 7th of each chord as it changes', 'Leave breathing space between 2-bar phrases'],
    practiceSteps: ['Start Neo-Soul Pocket in D with Call & Response ON', 'Turn on Grade My Solo and hit 10+ gold chord tones'],
  },
  {
    id: 'gtr-6',
    pathId: 'guitar',
    level: 'Pro',
    title: 'Full Song Play-Along (Zero-Miss Combo)',
    description: 'Complete a full Songbook progression in Wait-Mode with 90%+ accuracy.',
    xpReward: 130,
    targetTab: 'waitmode',
    durationMin: 5,
    keyPoints: ['Look 1 chord ahead while strumming the current bar', 'Keep tempo steady through tricky transitions'],
    practiceSteps: ['Select any 8+ chord song in Wait-Mode', 'Finish with 90%+ accuracy to log a new personal high score'],
  },

  // PIANO & SIGHT-READING PATH (5 lessons)
  {
    id: 'pno-1',
    pathId: 'piano',
    level: 'Beginner',
    title: 'Treble Clef Landmarks (C4–G5)',
    description: 'Sight-read 10 treble staff notes via MIDI, mic, or on-screen keyboard.',
    xpReward: 60,
    targetTab: 'sight',
    durationMin: 3,
    keyPoints: ['Anchor Middle C (ledger line), G4 (clef curl), and C5 (3rd space)', 'Read nearby notes by step/skip instead of counting lines'],
    practiceSteps: ['Open Sight-Reading in Treble mode', 'Build a 10-note streak without missing'],
  },
  {
    id: 'pno-2',
    pathId: 'piano',
    level: 'Beginner',
    title: 'Smooth Voice Leading & Closest Inversions',
    description: 'Play Wait-Mode songs on Piano keeping shared chord tones stationary.',
    xpReward: 75,
    targetTab: 'waitmode',
    durationMin: 4,
    keyPoints: ['Keep common notes on the same keys across chord changes', 'Use curved knuckles and relaxed arm weight'],
    practiceSteps: ['Switch instrument toggle to Piano and open Wait-Mode Songs', 'Play through a 4-chord progression using close voicings'],
  },
  {
    id: 'pno-3',
    pathId: 'piano',
    level: 'Intermediate',
    title: 'Bass Clef Foundation (E2–C4)',
    description: 'Master left-hand bass clef reading using spaced-repetition weakness tracking.',
    xpReward: 85,
    targetTab: 'sight',
    durationMin: 4,
    keyPoints: ['F3 sits directly between the two dots of the bass clef', 'Spaces spell A–C–E–G ("All Cows Eat Grass")'],
    practiceSteps: ['Switch Sight-Reading to Bass Clef', 'Complete 15 drills to populate your mastery heatmap'],
  },
  {
    id: 'pno-4',
    pathId: 'piano',
    level: 'Intermediate',
    title: 'Rhythmic Comping & Dotted Subdivisions',
    description: 'Tighten two-hand groove comping on syncopated pop and neo-soul rhythms.',
    xpReward: 95,
    targetTab: 'rhythm',
    durationMin: 4,
    keyPoints: ['Count 16th-note subdivisions silently on dotted rhythms', 'Keep left-hand bass steady while right-hand syncopates'],
    practiceSteps: ['Run Syncopated Neo-Soul Push in Rhythm Coach', 'Achieve Grade A or S'],
  },
  {
    id: 'pno-5',
    pathId: 'piano',
    level: 'Pro',
    title: 'Grand Staff Rapid Fluency',
    description: 'Identify mixed Treble & Bass clef notes under 1.8s average response time.',
    xpReward: 125,
    targetTab: 'sight',
    durationMin: 5,
    keyPoints: ['Check clef symbol first before reading note height', 'Train both hands to respond reflexively via MIDI'],
    practiceSteps: ['Select Grand Staff mode in Sight-Reading', 'Score 15 correct reads in a row'],
  },

  // GOLDEN EAR PATH (5 lessons)
  {
    id: 'ear-1',
    pathId: 'ear',
    level: 'Beginner',
    title: 'Core Intervals (m3, M3, P4, P5, Octave)',
    description: 'Train your ear with adaptive spaced repetition that focuses on missed intervals.',
    xpReward: 60,
    targetTab: 'ear',
    durationMin: 4,
    keyPoints: ['Sing the interval back aloud after hearing it', 'Link each interval to a familiar melody cue from Theory Guide'],
    practiceSteps: ['Open Adaptive Ear Lab and complete 12 drills', 'Replay any missed interval 3 times to lock its color'],
  },
  {
    id: 'ear-2',
    pathId: 'ear',
    level: 'Intermediate',
    title: 'Major vs Minor vs Dominant 7th Colors',
    description: 'Recognize triad and 7th chord qualities instantly without needing an instrument.',
    xpReward: 85,
    targetTab: 'ear',
    durationMin: 4,
    keyPoints: ['maj7 sounds lush/dreamy, dom7 sounds bluesy/urgent, m7 sounds smooth/mellow', 'Listen for the top 7th rubbing against the root'],
    practiceSteps: ['Focus on the 7th-chord tiles in Adaptive Ear Lab', 'Reach 80%+ accuracy on maj7, m7, and dom7'],
  },
  {
    id: 'ear-3',
    pathId: 'ear',
    level: 'Intermediate',
    title: 'Pop & Classic Chord-Progression Dictation',
    description: 'Hear 4-chord progressions by ear and reconstruct their Roman numerals in order.',
    xpReward: 95,
    targetTab: 'dictation',
    durationMin: 5,
    keyPoints: ['Track the bass movement first (up a 4th, down a 3rd, etc.)', 'Identify where "home" (I) resolves'],
    practiceSteps: ['Open Dictation Lab and play the Mystery 4 Chords', 'Solve 3 progressions in a row'],
  },
  {
    id: 'ear-4',
    pathId: 'ear',
    level: 'Pro',
    title: 'Tritones, 6ths & Half-Diminished (m7b5)',
    description: 'Conquer the trickiest ear-training intervals and jazz tension chords.',
    xpReward: 115,
    targetTab: 'ear',
    durationMin: 5,
    keyPoints: ['Tritone splits the octave in half (6 semitones)', 'm7b5 combines a dark diminished triad with a soft minor 7th'],
    practiceSteps: ['Drill Adaptive Ear until Tritone, m6, M6, and m7b5 turn green (80%+)'],
  },
  {
    id: 'ear-5',
    pathId: 'ear',
    level: 'Pro',
    title: 'Jazz Turnaround Dictation (ii7–V7–Imaj7)',
    description: 'Recognize extended 7th turnarounds and minor-key progressions purely by ear.',
    xpReward: 130,
    targetTab: 'dictation',
    durationMin: 5,
    keyPoints: ['Listen for smooth 5th-down root motion (D → G → C)', 'Hear the bright release from V7 tension into Imaj7'],
    practiceSteps: ['Solve the Jazz Turnaround and Epic Minor progressions in Dictation Lab'],
  },

  // HARMONY & COMPOSITION PATH (5 lessons)
  {
    id: 'thy-1',
    pathId: 'theory',
    level: 'Beginner',
    title: 'Key Signatures & Relative Minors',
    description: 'Master major/minor key relationships and Circle of Fifths shortcuts.',
    xpReward: 60,
    targetTab: 'theory',
    durationMin: 3,
    keyPoints: ['Relative minor is always 3 semitones below Major (6th degree)', 'Order of sharps: F-C-G-D-A-E-B'],
    practiceSteps: ['Answer 5 Theory Quiz challenges with audio hints', 'Verify each key on the Circle of Fifths'],
  },
  {
    id: 'thy-2',
    pathId: 'theory',
    level: 'Intermediate',
    title: 'Diatonic Chord Functions & Roman Numerals',
    description: 'Understand Tonic, Subdominant, and Dominant gravity in every key.',
    xpReward: 85,
    targetTab: 'theory',
    durationMin: 4,
    keyPoints: ['I/IV/V are Major; ii/iii/vi are Minor; vii° is Diminished', 'Strong cadences move Subdominant → Dominant → Tonic'],
    practiceSteps: ['Pass the Harmony questions in Theory Quiz', 'Build a I–ii7–V7–I progression in Songwriter'],
  },
  {
    id: 'thy-3',
    pathId: 'theory',
    level: 'Intermediate',
    title: 'Secondary Dominants & Modal Interchange',
    description: 'Add pro emotional color using V7/x chords and borrowed minor-key harmony.',
    xpReward: 100,
    targetTab: 'theory',
    durationMin: 5,
    keyPoints: ['Borrowed iv and bVImaj7 add instant cinematic nostalgia', 'V7/vi (E7 in C) pulls magnetically into Am'],
    practiceSteps: ['Read Chapter 4 in Theory Guide', 'Test Reharmonize in AI Coach & Songwriter'],
  },
  {
    id: 'thy-4',
    pathId: 'theory',
    level: 'Pro',
    title: 'The 7 Modes by Brightness & Mood',
    description: 'Use Lydian, Mixolydian, Dorian, and Phrygian deliberately in melodies and solos.',
    xpReward: 115,
    targetTab: 'theory',
    durationMin: 5,
    keyPoints: ['Dorian = natural minor + raised 6th', 'Lydian = major + raised #4', 'Mixolydian = major + flat b7'],
    practiceSteps: ['Pass all Scale & Mode questions in Theory Quiz', 'Jam over Dorian Funk in Guitar Solo Lab'],
  },
  {
    id: 'thy-5',
    pathId: 'theory',
    level: 'Pro',
    title: 'Extended Jazz Voicings & Tritone Substitutions',
    description: 'Stack 9ths, 11ths, 13ths, and bII7 substitutions for rich modern arrangements.',
    xpReward: 130,
    targetTab: 'theory',
    durationMin: 6,
    keyPoints: ['bII7 (Db7) shares the exact same 3rd & 7th tritone as V7 (G7)', 'Drop the 5th first when adding 9th or 13th color tones'],
    practiceSteps: ['Complete the full 20-question Theory Quiz bank'],
  },

  // VOCAL MASTERY PATH (5 lessons)
  {
    id: 'voc-1',
    pathId: 'vocal',
    level: 'Beginner',
    title: 'Range Calibration & Diaphragmatic Breath Support',
    description: 'Measure your comfortable vocal range and complete a 5-min breath pacer warm-up.',
    xpReward: 65,
    targetTab: 'vocal',
    durationMin: 5,
    keyPoints: ['Never strain or push your chin up on high notes', 'Expand your lower ribs silently on a 4-second inhale'],
    practiceSteps: ['Run Measure My Range in Vocal Coach and save your Voice Type', 'Complete 4 cycles of the Breath Support Pacer'],
  },
  {
    id: 'voc-2',
    pathId: 'vocal',
    level: 'Beginner',
    title: 'Pitch Lock & Eliminating Scooping',
    description: 'Hear target notes mentally first and lock within ±20¢ without sliding flat.',
    xpReward: 80,
    targetTab: 'vocal',
    durationMin: 4,
    keyPoints: ['Audiate the note for half a second before singing', 'Keep airflow steady so pitch does not sag at phrase ends'],
    practiceSteps: ['Select Breath Support Sustain in Vocal Coach', 'Fill the Pitch Lock meter to 100% emerald'],
  },
  {
    id: 'voc-3',
    pathId: 'vocal',
    level: 'Intermediate',
    title: '5-Note Scale Agility & Clean Intonation',
    description: 'Sing ascending and descending 5-note scales cleanly across your transposed comfort zone.',
    xpReward: 95,
    targetTab: 'vocal',
    durationMin: 5,
    keyPoints: ['Keep vowels tall and relaxed ("ah" / "oh")', 'Check your Sharp/Flat Tendency readout after each pass'],
    practiceSteps: ['Select 5-Note Scale in Vocal Coach', 'Score 80%+ In-Tune Accuracy'],
  },
  {
    id: 'voc-4',
    pathId: 'vocal',
    level: 'Intermediate',
    title: 'Chest-to-Head Mix & Octave Siren Glides',
    description: 'Smoothly bridge your vocal break using light, forward-resonance glides.',
    xpReward: 105,
    targetTab: 'vocal',
    durationMin: 5,
    keyPoints: ['Lighten vocal weight as you ascend through your passaggio', 'Practice sirens on lip trills or "ng" before open vowels'],
    practiceSteps: ['Select Octave Siren Glide in Vocal Coach', 'Glide smoothly up and down without cracking or straining'],
  },
  {
    id: 'voc-5',
    pathId: 'vocal',
    level: 'Pro',
    title: 'Record & Review Melody Intonation',
    description: 'Record a vocal take over the pitch trace, listen back, and polish pitch drift.',
    xpReward: 130,
    targetTab: 'vocal',
    durationMin: 6,
    keyPoints: ['Listening to recordings bypasses skull-conduction bias', 'Fix one drifted note at a time rather than restarting blindly'],
    practiceSteps: ['Click Record & Review on the Major Triad Arpeggio', 'Play back your take and refine any rose-colored drift spots'],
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
