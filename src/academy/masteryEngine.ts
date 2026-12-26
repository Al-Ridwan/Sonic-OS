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
  pathId: 'guitar' | 'piano' | 'ear' | 'theory' | 'vocal' | 'kalimba';
  level: 'Beginner' | 'Intermediate' | 'Pro';
  title: string;
  description: string;
  xpReward: number;
  targetTab: 'waitmode' | 'sight' | 'rhythm' | 'vocal' | 'ear' | 'theory' | 'solo' | 'dictation' | 'sprint' | 'workout' | 'kalimba';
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
  {
    id: 'gtr-7',
    pathId: 'guitar',
    level: 'Beginner',
    title: 'Barre Chord Leverage & Clean E/A-Shape Grips',
    description: 'Eliminate fret buzz on F major and Bm barre shapes using arm-pull physics.',
    xpReward: 75,
    targetTab: 'waitmode',
    durationMin: 5,
    keyPoints: ['Roll your index finger slightly onto its bony thumb-side edge', 'Pull gently back with your fretting arm instead of pinching'],
    practiceSteps: ['Fret F major, pluck all 6 strings individually, release, repeat 10x', 'Switch smoothly between F and Bm at 70 BPM'],
  },
  {
    id: 'gtr-8',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'CAGED Neck Connection & Octave Maps',
    description: 'Link all 5 CAGED shapes across the 12-fret neck in one continuous key.',
    xpReward: 100,
    targetTab: 'sprint',
    durationMin: 6,
    keyPoints: ['Every CAGED shape shares root notes with the adjacent shape', 'Learn the 2-string octave jumps to locate roots instantly'],
    practiceSteps: ['Play C major across C, A, G, E, and D shapes up to fret 12', 'Run a 60s Fretboard Sprint focusing on G and B strings'],
  },
  {
    id: 'gtr-9',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'Fingerstyle Travis Picking & Thumb Independence',
    description: 'Keep an alternating bass thumb steady while melody fingers syncopate on top.',
    xpReward: 105,
    targetTab: 'rhythm',
    durationMin: 6,
    keyPoints: ['Assign P to strings 6–4, I to G, M to B, A to high E', 'Lock the alternating bass on beats 1–2–3–4 before adding melody'],
    practiceSteps: ['Loop C and Am with steady alternating thumb bass at 76 BPM', 'Add syncopated index/middle finger plucks on the "&" of beat 2'],
  },
  {
    id: 'gtr-10',
    pathId: 'guitar',
    level: 'Pro',
    title: 'Expressive Vibrato, Slides & Motif Development',
    description: 'Turn a 3-note idea into a vocal, singing guitar solo with wide, in-tune vibrato.',
    xpReward: 140,
    targetTab: 'solo',
    durationMin: 7,
    keyPoints: ['Pivot vibrato from the wrist joint rather than stiff finger wiggles', 'Repeat a rhythmic motif 3 times, then resolve on the 4th'],
    practiceSteps: ['Solo over 12-Bar Blues in A using only 4 notes for 2 full choruses', 'Record and check bend + vibrato pitch stability in Guitar Solo Lab'],
  },
  {
    id: 'gtr-11',
    pathId: 'guitar',
    level: 'Intermediate',
    title: 'Open C (CGCGCE) & Angelic Drone Voicings',
    description: 'Tune to Open C and unlock massive orchestral acoustic chords with 1–2 fingers.',
    xpReward: 110,
    targetTab: 'waitmode',
    durationMin: 6,
    keyPoints: ['Open strings ring a huge C Major chord (C2–G2–C3–G3–C4–E4)', 'Fret 0–0–2–0–0–0 (Cmaj7/E), 0–2–0–0–0–0 (Am7), 5–5–5–5–5–5 (F), 7–7–7–7–7–7 (G)'],
    practiceSteps: ['Open Tuner → select Guitar Open C (CGCGCE) and tune all 6 strings', 'Slide a single 2-finger shape (x–2–0–2–0–0 → x–4–0–4–0–0 → x–5–0–5–0–0) letting open C & G strings ring'],
  },
  {
    id: 'gtr-12',
    pathId: 'guitar',
    level: 'Pro',
    title: 'Ethereal Tunings: FACGCE, DAEAC#E & Orkney (CGDGAD)',
    description: 'Compose shimmering, harp-like fingerstyle passages and 12th-fret harmonics in unconventional tunings.',
    xpReward: 135,
    targetTab: 'solo',
    durationMin: 7,
    keyPoints: ['FACGCE rings a lush Fmaj9 chord open—ideal for sparkling hammer-ons and tapping', 'Orkney (CGDGAD) stacks pure 5ths and 2nds so almost any 2-finger shape sounds cinematic'],
    practiceSteps: ['Tune to FACGCE or Angelic Cmaj9 (CGDGBE) in Tuner & Live Chord', 'Arpeggiate open strings + 5th/7th/12th-fret natural harmonics and record a loop in 4-Track Looper'],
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
  {
    id: 'pno-6',
    pathId: 'piano',
    level: 'Beginner',
    title: 'Major & Minor Scale Fingering (Thumb-Under)',
    description: 'Play 2-octave C, G, and D major scales smoothly with zero wrist bump.',
    xpReward: 70,
    targetTab: 'waitmode',
    durationMin: 5,
    keyPoints: ['Pass thumb smoothly under finger 3 on degree 4 (RH)', 'Keep forearm level and shoulders dropped'],
    practiceSteps: ['Practice RH 1–2–3–1–2–3–4–5 at 72 BPM', 'Mirror LH 5–4–3–2–1–3–2–1, then play hands together'],
  },
  {
    id: 'pno-7',
    pathId: 'piano',
    level: 'Intermediate',
    title: 'Left-Hand Shell Voicings (Root + 3rd + 7th)',
    description: 'Comp jazz and neo-soul progressions effortlessly using 3-note shell grips.',
    xpReward: 95,
    targetTab: 'waitmode',
    durationMin: 5,
    keyPoints: ['3rd and 7th define the entire chord quality', 'Move the 7th down by 1 semitone to become the next chord’s 3rd'],
    practiceSteps: ['Play Dm7 → G7 → Cmaj7 using only 1–3–7 shells in LH', 'Add simple RH melody notes on top'],
  },
  {
    id: 'pno-8',
    pathId: 'piano',
    level: 'Intermediate',
    title: 'Sustain Pedal Half-Pedaling & Syncopated Clearing',
    description: 'Eliminate muddy chords by lifting and re-depressing the pedal right after each change.',
    xpReward: 90,
    targetTab: 'rhythm',
    durationMin: 4,
    keyPoints: ['Press the new chord first, then lift-and-catch the pedal a split second later', 'Listen carefully for clashing bass notes'],
    practiceSteps: ['Play C – G – Am – F slowly focusing strictly on clean pedal clears', 'Gradually bring tempo up to 96 BPM'],
  },
  {
    id: 'pno-9',
    pathId: 'piano',
    level: 'Pro',
    title: 'Rootless Bill Evans Voicings (Type A & B)',
    description: 'Voice 9th and 13th jazz chords in your left hand for solo piano and band comping.',
    xpReward: 125,
    targetTab: 'theory',
    durationMin: 6,
    keyPoints: ['Type A starts on the 3rd (3–5–7–9); Type B starts on the 7th (7–9–3–5)', 'Let the bass player or LH octave handle the root'],
    practiceSteps: ['Map Dm9 (F–A–C–E) → G13 (F–A–B–E) → Cmaj9 (E–G–B–D)', 'Transpose into F and Bb major'],
  },
  {
    id: 'pno-10',
    pathId: 'piano',
    level: 'Pro',
    title: 'Two-Hand Polyrhythmic Independence (3 Against 2)',
    description: 'Play triplets in the right hand cleanly against eighth notes in the left.',
    xpReward: 135,
    targetTab: 'rhythm',
    durationMin: 6,
    keyPoints: ['Count the mnemonic "Nice Cup of Tea" (Together – Right – Left – Right)', 'Start hands on tabletop before moving to the keys'],
    practiceSteps: ['Tap 3:2 slowly at 66 BPM for 2 minutes', 'Apply to a Cmaj7 broken arpeggio pattern'],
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
  {
    id: 'ear-6',
    pathId: 'ear',
    level: 'Beginner',
    title: 'Scale-Degree Gravity (Hearing Do–Re–Mi Over a Drone)',
    description: 'Feel how each of the 7 major scale degrees wants to resolve back to tonic.',
    xpReward: 70,
    targetTab: 'ear',
    durationMin: 4,
    keyPoints: ['Degree 7 pulls strongly up to 1; degree 4 pulls gently down to 3', 'Anchor your ear to a constant root drone'],
    practiceSteps: ['Turn on the global C Drone (Alt+D)', 'Sing and identify degrees 1, 3, 5, 6, and 7 over the drone'],
  },
  {
    id: 'ear-7',
    pathId: 'ear',
    level: 'Beginner',
    title: 'Descending Intervals & Melodic Direction',
    description: 'Identify intervals going DOWN just as accurately as going UP.',
    xpReward: 75,
    targetTab: 'ear',
    durationMin: 4,
    keyPoints: ['Descending P5 sounds like the Flintstones / Star Wars opening drop', 'Descending m3 sounds like "Hey Jude"'],
    practiceSteps: ['Complete 12 Adaptive Ear drills focusing on interval width', 'Sing both ascending and descending versions of each answer'],
  },
  {
    id: 'ear-8',
    pathId: 'ear',
    level: 'Intermediate',
    title: 'Chord Inversions & Bass-Note Tracking',
    description: 'Distinguish root position, 1st inversion (3rd in bass), and 2nd inversion (5th in bass).',
    xpReward: 95,
    targetTab: 'dictation',
    durationMin: 5,
    keyPoints: ['1st inversion sounds lighter and stepping; root position sounds grounded', 'Hum the lowest note you hear first'],
    practiceSteps: ['Play C, C/E, and C/G in Chord Dictionary and memorize their bass weight', 'Run 4 Dictation progressions tracking bass motion'],
  },
  {
    id: 'ear-9',
    pathId: 'ear',
    level: 'Intermediate',
    title: 'Modal Color Recognition (Dorian vs Mixolydian vs Lydian)',
    description: 'Spot the single signature note that distinguishes each musical mode by ear.',
    xpReward: 105,
    targetTab: 'theory',
    durationMin: 5,
    keyPoints: ['Lydian = dreamy #4; Mixolydian = bluesy b7; Dorian = cool major 6th over minor'],
    practiceSteps: ['Audition each mode in Scale Dictionary over the same C root', 'Pass the modal questions in Theory Quiz'],
  },
  {
    id: 'ear-10',
    pathId: 'ear',
    level: 'Pro',
    title: 'Real-Song Melody Transcription by Ear',
    description: 'Lift vocal hooks and guitar riffs directly from recordings without looking up tabs.',
    xpReward: 140,
    targetTab: 'dictation',
    durationMin: 7,
    keyPoints: ['Loop 2-bar phrases at 70% speed in Audio Slowdowner', 'Find the tonic first, then sing each note before finding it on your instrument'],
    practiceSteps: ['Slow down a track to 75% in Slowdowner', 'Transcribe a 4-bar vocal or guitar melody by ear'],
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
    practiceSteps: ['Complete the full Theory Quiz bank'],
  },
  {
    id: 'thy-6',
    pathId: 'theory',
    level: 'Beginner',
    title: 'Triad Construction (Major, Minor, Diminished, Augmented)',
    description: 'Build any of the 4 triad types from any root note using semitone math.',
    xpReward: 65,
    targetTab: 'theory',
    durationMin: 4,
    keyPoints: ['Major = 4+3 semitones; Minor = 3+4; Diminished = 3+3; Augmented = 4+4', 'Changing just one note transforms the entire mood'],
    practiceSteps: ['Build all 4 triads from C, F, and G on your instrument', 'Verify shapes in Chord Dictionary'],
  },
  {
    id: 'thy-7',
    pathId: 'theory',
    level: 'Beginner',
    title: 'Rhythm Notation, Time Signatures & Syncopation Math',
    description: 'Decode 4/4, 3/4, 6/8, dotted notes, and ties so you can read any chart.',
    xpReward: 75,
    targetTab: 'rhythm',
    durationMin: 4,
    keyPoints: ['A dot adds half the note’s value (dotted quarter = 1.5 beats)', '6/8 feels like two groups of three (ONE-two-three FOUR-five-six)'],
    practiceSteps: ['Complete the Dotted Syncopation and Bossa patterns in Rhythm Lab'],
  },
  {
    id: 'thy-8',
    pathId: 'theory',
    level: 'Intermediate',
    title: 'Harmonic & Melodic Minor Scales in Songwriting',
    description: 'Use the raised 7th (V7 in minor keys) to create dramatic tension and neoclassical hooks.',
    xpReward: 100,
    targetTab: 'theory',
    durationMin: 5,
    keyPoints: ['Harmonic minor raises the 7th degree to create a strong V7 → i pull', 'E7 → Am is the signature sound of dramatic minor songs'],
    practiceSteps: ['Play A Harmonic Minor (A–B–C–D–E–F–G#) in Scale Dictionary', 'Write a 4-bar minor progression using V7 → i'],
  },
  {
    id: 'thy-9',
    pathId: 'theory',
    level: 'Intermediate',
    title: 'Song Form, Contrast & Hook Architecture',
    description: 'Structure Verse, Pre-Chorus, Chorus, and Bridge with melodic lift and harmonic contrast.',
    xpReward: 105,
    targetTab: 'theory',
    durationMin: 5,
    keyPoints: ['Start Verse lower/sparser and lift the Chorus pitch by a 3rd–5th', 'Use a Bridge starting on IV or vi to reset listener ear fatigue'],
    practiceSteps: ['Read Chapter 8 (Songwriting) in Theory Guide', 'Generate and edit a 3-section chart in AI Coach & Songwriter'],
  },
  {
    id: 'thy-10',
    pathId: 'theory',
    level: 'Pro',
    title: 'Modulation & Smooth Key Changes',
    description: 'Shift keys mid-song using pivot chords, direct step-ups, or secondary dominants.',
    xpReward: 135,
    targetTab: 'theory',
    durationMin: 6,
    keyPoints: ['A pivot chord belongs to both the old key and the new key', 'Use the new key’s V7sus4 → V7 to launch a dramatic final chorus key change'],
    practiceSteps: ['Test a C Major → D Major lift using A7 as the bridge chord in Songwriter'],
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
  {
    id: 'voc-6',
    pathId: 'vocal',
    level: 'Beginner',
    title: 'Lip Trills & SOVT Tension Release',
    description: 'Use semi-occluded vocal tract (SOVT) exercises to free throat tightness before singing.',
    xpReward: 70,
    targetTab: 'vocal',
    durationMin: 4,
    keyPoints: ['Back-pressure from lip trills or straw humming balances vocal fold closure', 'Keep jaw loose and cheeks relaxed'],
    practiceSteps: ['Select Lip Trill Passaggio Bridge in Vocal Coach', 'Glide up and down 5 notes with steady, effortless airflow'],
  },
  {
    id: 'voc-7',
    pathId: 'vocal',
    level: 'Beginner',
    title: 'Vowel Modification & Forward Mask Resonance',
    description: 'Shape pure vowels ("ah", "eh", "ee", "oh", "oo") so high notes ring without shouting.',
    xpReward: 85,
    targetTab: 'vocal',
    durationMin: 5,
    keyPoints: ['Feel gentle buzz behind your nose and upper cheekbones ("the mask")', 'Slightly narrow wide "ah" toward "uh/oh" as you ascend'],
    practiceSteps: ['Hum "mmm–mah" on the 5-Note Scale in Vocal Coach', 'Keep pitch lock green while switching vowels on one sustained note'],
  },
  {
    id: 'voc-8',
    pathId: 'vocal',
    level: 'Intermediate',
    title: 'Staccato Diaphragm Control & Clean Onsets',
    description: 'Build crisp, breath-connected note starts without harsh glottal slams or breathy leaks.',
    xpReward: 95,
    targetTab: 'vocal',
    durationMin: 5,
    keyPoints: ['Bounce each staccato note from the lower belly, not the throat', 'Aim for balanced onset where air and pitch start simultaneously'],
    practiceSteps: ['Run Staccato Diaphragm Pulses in Vocal Coach', 'Hit every triad note cleanly inside ±25¢'],
  },
  {
    id: 'voc-9',
    pathId: 'vocal',
    level: 'Intermediate',
    title: 'R&B / Pop Pentatonic Riffs & Agility Runs',
    description: 'Sing fast 5-note minor pentatonic runs with crisp separation between every pitch.',
    xpReward: 115,
    targetTab: 'vocal',
    durationMin: 6,
    keyPoints: ['Practice runs at half speed first so every note lands dead-center', 'Use light vocal weight—heavy chest voice slows agility'],
    practiceSteps: ['Select Minor Pentatonic Riff Run in Vocal Coach', 'Nail 80%+ pitch accuracy slowly, then speed up'],
  },
  {
    id: 'voc-10',
    pathId: 'vocal',
    level: 'Pro',
    title: 'Dynamic Belting, Vibrato & Live Performance Phrasing',
    description: 'Control soft-to-loud crescendos and natural vibrato while staying locked in tune.',
    xpReward: 145,
    targetTab: 'vocal',
    durationMin: 7,
    keyPoints: ['True vibrato emerges from relaxed breath flow, never forced jaw shaking', 'Keep pitch center stable during loud emotional peaks'],
    practiceSteps: ['Run Jazz 9th Interval Accuracy + Record & Review in Vocal Coach', 'Perform a full Songbook track checking pitch drift on chorus peaks'],
  },

  // KALIMBA MASTERY PATH (10 Zero-to-Mastery lessons)
  {
    id: 'kal-1',
    pathId: 'kalimba',
    level: 'Beginner',
    title: '17/21-Key Tine Layout & Alternating Thumb Grip',
    description: 'Master the center-out alternating scale layout and relaxed thumbnail pluck angle.',
    xpReward: 60,
    targetTab: 'kalimba',
    durationMin: 4,
    keyPoints: ['Scale alternates Left–Right moving outward from center C4 (tine 1)', 'Strike with the corner of the thumbnail gliding smoothly off the tine tip'],
    practiceSteps: ['Open Kalimba Studio & Coach and play ascending C4–C6 alternating thumbs', 'Keep both wrists loose and cradle the soundbox with index fingers'],
  },
  {
    id: 'kal-2',
    pathId: 'kalimba',
    level: 'Beginner',
    title: 'Reading Numbered KTabs & Dot-Octave Notation',
    description: 'Decode 1–7 numbered notation, octave dots (1•, 1••), and vertical chord stacks.',
    xpReward: 70,
    targetTab: 'kalimba',
    durationMin: 4,
    keyPoints: ['Numbers 1–7 map to C–D–E–F–G–A–B in C Major', 'One dot (1•) = middle octave; two dots (1••) = high octave'],
    practiceSteps: ['Load a Beginner KTab in Kalimba Studio & Coach', 'Play slowly at 65% speed following the highlighted tines'],
  },
  {
    id: 'kal-3',
    pathId: 'kalimba',
    level: 'Beginner',
    title: 'Adjacent-Tine Glissando Chords (1–3–5 Sweeps)',
    description: 'Sweep across 3 neighboring tines in one fluid thumb motion for lush harp-like chords.',
    xpReward: 75,
    targetTab: 'kalimba',
    durationMin: 5,
    keyPoints: ['Because tines alternate L/R, adjacent tines on one side form thirds (C–E–G)', 'Slide across all 3 tines in one continuous arc'],
    practiceSteps: ['Practice C (1–3–5), F (4–6–1•), and G (5–7–2•) glissando sweeps', 'Link them in a 4-bar chord loop'],
  },
  {
    id: 'kal-4',
    pathId: 'kalimba',
    level: 'Beginner',
    title: 'Two-Thumb Simultaneous Harmony & Octaves',
    description: 'Pluck left and right tines simultaneously to play melody + bass accompaniment.',
    xpReward: 80,
    targetTab: 'kalimba',
    durationMin: 5,
    keyPoints: ['Land both thumbnails on the exact same beat for clean unison impact', 'Balance melody slightly louder than the lower harmony tine'],
    practiceSteps: ['Practice C4+C5, D4+D5, E4+E5 octave pinches cleanly', 'Play a 2-part beginner KTab with Mic Verify turned ON'],
  },
  {
    id: 'kal-5',
    pathId: 'kalimba',
    level: 'Intermediate',
    title: 'Wah-Wah Vibrato & Soundhole Resonance Control',
    description: 'Use your middle fingers over the back soundholes to create expressive swells and tremolo.',
    xpReward: 95,
    targetTab: 'kalimba',
    durationMin: 5,
    keyPoints: ['Cover and uncover the rear soundholes rhythmically after a chord sweep', 'Match wah-wah pulse speed to eighth notes of your song'],
    practiceSteps: ['Sweep a Cmaj7 chord and pulse the rear holes 4 times per bar', 'Apply subtle wah-wah swells on sustained song endings'],
  },
  {
    id: 'kal-6',
    pathId: 'kalimba',
    level: 'Intermediate',
    title: 'Arpeggio Accompaniment Patterns (3/4 & 4/4)',
    description: 'Roll broken chord arpeggios smoothly underneath a singing top melody line.',
    xpReward: 100,
    targetTab: 'kalimba',
    durationMin: 6,
    keyPoints: ['Keep arpeggio notes quiet and even while accenting the top melody note', 'Use 3/4 waltz rolls (1–3–5) and 4/4 flowing eighth-note ripples'],
    practiceSteps: ['Loop C – Am – F – G with continuous 8th-note rolling arpeggios', 'Verify timing steadiness with the global Metronome'],
  },
  {
    id: 'kal-7',
    pathId: 'kalimba',
    level: 'Intermediate',
    title: '21-Key Extended Low Bass Range (F3–B3)',
    description: 'Unlock the 4 extra lower tines on a 21-key kalimba for deep acoustic warmth.',
    xpReward: 105,
    targetTab: 'kalimba',
    durationMin: 5,
    keyPoints: ['21-key boards add low F3, G3, A3, and B3 in the center', 'Use gentler thumb velocity on long low tines to avoid metallic buzz'],
    practiceSteps: ['Switch Kalimba Studio to 21-Key mode', 'Practice bass-plus-melody voicings using low F3 and G3 roots'],
  },
  {
    id: 'kal-8',
    pathId: 'kalimba',
    level: 'Intermediate',
    title: 'Syncopated Pop & Lo-Fi Groove Phrasing',
    description: 'Add percussive body taps and syncopated thumb hits for modern fingerstyle kalimba.',
    xpReward: 110,
    targetTab: 'kalimba',
    durationMin: 6,
    keyPoints: ['Lightly tap the wooden soundboard on beats 2 & 4 for backbeat groove', 'Mute ringing tines gently with the pad of your thumb for crisp rests'],
    practiceSteps: ['Combine a 4-chord progression with soft wood taps on beats 2 & 4', 'Record a 4-bar kalimba loop in 4-Track Looper'],
  },
  {
    id: 'kal-9',
    pathId: 'kalimba',
    level: 'Pro',
    title: 'Chromatic Tuning, Accidentals & Modal Scales',
    description: 'Re-tune key tines by a half-step (e.g., F→F# for G Major or B→Bb for F Major) for new keys.',
    xpReward: 125,
    targetTab: 'kalimba',
    durationMin: 6,
    keyPoints: ['Tap a tine gently inward to raise pitch; outward to flatten pitch', 'Verify every adjusted tine with SONIC.OS Tuner (±2¢)'],
    practiceSteps: ['Check your kalimba’s tuning in Tuner & Live Chord', 'Experiment with G Major / D Minor scale modes in Kalimba Studio'],
  },
  {
    id: 'kal-10',
    pathId: 'kalimba',
    level: 'Pro',
    title: 'Full Mic-Verified Concert Arrangement & Custom KTab',
    description: 'Perform a full multi-voice piece with live mic verification and compose your own KTab.',
    xpReward: 145,
    targetTab: 'kalimba',
    durationMin: 8,
    keyPoints: ['Shape dynamics from whisper-soft verses to ringing glissando choruses', 'Save and cloud-sync your custom KTab composition'],
    practiceSteps: ['Complete an Advanced piece in Kalimba Studio with Mic Verify ON', 'Write and save an original 8-bar KTab in Kalimba Studio'],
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
