export type KalimbaLayoutId = '17-c' | '17-g' | '21-c';

export interface KalimbaTine {
  index: number; // left-to-right visual order (0..N-1)
  midi: number;
  noteName: string; // e.g. 'C4'
  jianpu: string; // e.g. '1', '2•', '1••'
  side: 'left' | 'center' | 'right';
  lengthRatio: number; // 1.0 = longest center tine, ~0.46 = shortest outer tine
  marked: boolean; // painted reference tines like on physical kalimbas
}

export interface KalimbaChordVoicing {
  id: string;
  symbol: string;
  name: string;
  category: 'Triad' | '7th & Lush' | 'Sus & Add9' | 'Split-Thumb';
  tineIndices: number[]; // indices in 17-key C Major layout
  jianpu: string;
  thumbTechnique: 'Right Thumb Glide →' | '← Left Thumb Glide' | 'Split Thumbs (L+R)';
  tip: string;
}

export interface KalimbaStep {
  tineIndices: number[]; // 1 tine for melody, 2-4 tines for chord / harmony
  jianpu: string;
  beats: number;
  hint: string;
}

export interface KalimbaLesson {
  id: string;
  tier: 'Beginner' | 'Chords & Glissando' | 'Full Songs';
  title: string;
  subtitle: string;
  bpm: number;
  ktab: string;
  proSecret: string;
  steps: KalimbaStep[];
}

const MIDI_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function midiLabel(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return `${MIDI_NOTE_NAMES[pc]}${oct}`;
}

/**
 * Standard 17-Key C Major Kalimba (left-to-right):
 * D6(2••) B5(7•) G5(5•) E5(3•) C5(1•) A4(6) F4(4) D4(2) [C4(1)] E4(3) G4(5) B4(7) D5(2•) F5(4•) A5(6•) C6(1••) E6(3••)
 */
const TINES_17_C_SPEC: { midi: number; jianpu: string; marked?: boolean }[] = [
  { midi: 86, jianpu: '2••' },
  { midi: 83, jianpu: '7•', marked: true },
  { midi: 79, jianpu: '5•' },
  { midi: 76, jianpu: '3•' },
  { midi: 72, jianpu: '1•', marked: true },
  { midi: 69, jianpu: '6' },
  { midi: 65, jianpu: '4' },
  { midi: 62, jianpu: '2', marked: true },
  { midi: 60, jianpu: '1' }, // Center tine (index 8)
  { midi: 64, jianpu: '3' },
  { midi: 67, jianpu: '5', marked: true },
  { midi: 71, jianpu: '7' },
  { midi: 74, jianpu: '2•' },
  { midi: 77, jianpu: '4•', marked: true },
  { midi: 81, jianpu: '6•' },
  { midi: 84, jianpu: '1••' },
  { midi: 88, jianpu: '3••', marked: true },
];

/**
 * 21-Key C Major Kalimba adds F3, G3, A3, B3 below C4.
 */
const TINES_21_C_SPEC: { midi: number; jianpu: string; marked?: boolean }[] = [
  ...TINES_17_C_SPEC.slice(0, 8),
  { midi: 59, jianpu: '7̣' },
  { midi: 55, jianpu: '5̣', marked: true },
  { midi: 53, jianpu: '4̣' }, // Center lowest tine (index 10)
  { midi: 57, jianpu: '6̣' },
  ...TINES_17_C_SPEC.slice(8),
];

function buildTines(
  spec: { midi: number; jianpu: string; marked?: boolean }[],
  semitoneShift = 0
): KalimbaTine[] {
  const centerIdx = Math.floor(spec.length / 2);
  const maxDist = Math.max(1, centerIdx);
  return spec.map((t, index) => {
    const midi = t.midi + semitoneShift;
    const dist = Math.abs(index - centerIdx);
    const lengthRatio = Number((1 - (dist / maxDist) * 0.48).toFixed(3));
    return {
      index,
      midi,
      noteName: midiLabel(midi),
      jianpu: t.jianpu,
      side: index < centerIdx ? 'left' : index > centerIdx ? 'right' : 'center',
      lengthRatio,
      marked: Boolean(t.marked),
    };
  });
}

export const KALIMBA_LAYOUTS: Record<
  KalimbaLayoutId,
  { id: KalimbaLayoutId; name: string; keyLabel: string; tines: KalimbaTine[] }
> = {
  '17-c': {
    id: '17-c',
    name: '17-Key C Major (Standard)',
    keyLabel: 'C Major',
    tines: buildTines(TINES_17_C_SPEC, 0),
  },
  '17-g': {
    id: '17-g',
    name: '17-Key G Major (Warm Low)',
    keyLabel: 'G Major',
    tines: buildTines(TINES_17_C_SPEC, -5),
  },
  '21-c': {
    id: '21-c',
    name: '21-Key C Major (Extended Bass)',
    keyLabel: 'C Major (F3–E6)',
    tines: buildTines(TINES_21_C_SPEC, 0),
  },
};

/**
 * Playable Chords on a Standard 17-Key C Major Kalimba.
 * Because tines alternate L/R up the scale, every diatonic triad & 7th chord
 * is literally 3 or 4 ADJACENT tines on one thumb!
 */
export const KALIMBA_17C_CHORDS: KalimbaChordVoicing[] = [
  // Diatonic Triads (Adjacent Glissando!)
  {
    id: 'kc-c-low',
    symbol: 'C',
    name: 'C Major (Low Root)',
    category: 'Triad',
    tineIndices: [8, 9, 10], // C4, E4, G4
    jianpu: '1 – 3 – 5',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Start at the center tine (C4) and sweep your right thumb smoothly outward across 3 adjacent tines.',
  },
  {
    id: 'kc-c-high',
    symbol: 'C (High)',
    name: 'C Major (Upper Octave)',
    category: 'Triad',
    tineIndices: [4, 3, 2], // C5, E5, G5
    jianpu: '1• – 3• – 5•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Sweep your left thumb outward from C5 (marked tine) across E5 and G5 for a bright bell chime.',
  },
  {
    id: 'kc-dm',
    symbol: 'Dm',
    name: 'D Minor',
    category: 'Triad',
    tineIndices: [7, 6, 5], // D4, F4, A4
    jianpu: '2 – 4 – 6',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Place left thumb on D4 (just left of center) and glide outward across 3 adjacent tines.',
  },
  {
    id: 'kc-em',
    symbol: 'Em',
    name: 'E Minor',
    category: 'Triad',
    tineIndices: [9, 10, 11], // E4, G4, B4
    jianpu: '3 – 5 – 7',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'One tine right of center — sweep right thumb across E4, G4, B4 for a warm melancholic triad.',
  },
  {
    id: 'kc-f',
    symbol: 'F',
    name: 'F Major',
    category: 'Triad',
    tineIndices: [6, 5, 4], // F4, A4, C5
    jianpu: '4 – 6 – 1•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Left thumb starts on F4 and glides outward to the marked C5 tine.',
  },
  {
    id: 'kc-g',
    symbol: 'G',
    name: 'G Major',
    category: 'Triad',
    tineIndices: [10, 11, 12], // G4, B4, D5
    jianpu: '5 – 7 – 2•',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Right thumb starts on the marked G4 tine and glides outward across B4 and D5.',
  },
  {
    id: 'kc-am',
    symbol: 'Am',
    name: 'A Minor',
    category: 'Triad',
    tineIndices: [5, 4, 3], // A4, C5, E5
    jianpu: '6 – 1• – 3•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Essential pop & folk minor chord — smooth left-thumb sweep across A4, C5, E5.',
  },
  {
    id: 'kc-bdim',
    symbol: 'Bdim',
    name: 'B Diminished',
    category: 'Triad',
    tineIndices: [11, 12, 13], // B4, D5, F5
    jianpu: '7 – 2• – 4•',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Use lightly as a tension chord resolving straight back to C Major!',
  },

  // 7th & Lush 4-Tine Sweeps
  {
    id: 'kc-cmaj7',
    symbol: 'Cmaj7',
    name: 'C Major 7th',
    category: '7th & Lush',
    tineIndices: [8, 9, 10, 11], // C4, E4, G4, B4
    jianpu: '1 – 3 – 5 – 7',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Dreamy lofi sound! Glide right thumb across 4 adjacent tines starting from center C4.',
  },
  {
    id: 'kc-dm7',
    symbol: 'Dm7',
    name: 'D Minor 7th',
    category: '7th & Lush',
    tineIndices: [7, 6, 5, 4], // D4, F4, A4, C5
    jianpu: '2 – 4 – 6 – 1•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Jazz ii7 chord on kalimba — 4 adjacent tines on your left thumb.',
  },
  {
    id: 'kc-em7',
    symbol: 'Em7',
    name: 'E Minor 7th',
    category: '7th & Lush',
    tineIndices: [9, 10, 11, 12], // E4, G4, B4, D5
    jianpu: '3 – 5 – 7 – 2•',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Lush anime / Studio Ghibli sound — 4 adjacent tines on the right.',
  },
  {
    id: 'kc-fmaj7',
    symbol: 'Fmaj7',
    name: 'F Major 7th',
    category: '7th & Lush',
    tineIndices: [6, 5, 4, 3], // F4, A4, C5, E5
    jianpu: '4 – 6 – 1• – 3•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'One of the prettiest chords on a kalimba — glide 4 left tines from F4 to E5.',
  },
  {
    id: 'kc-g7',
    symbol: 'G7',
    name: 'G Dominant 7th',
    category: '7th & Lush',
    tineIndices: [10, 11, 12, 13], // G4, B4, D5, F5
    jianpu: '5 – 7 – 2• – 4•',
    thumbTechnique: 'Right Thumb Glide →',
    tip: 'Strong pull back to C Major — sweep 4 tines from marked G4 to marked F5.',
  },
  {
    id: 'kc-am7',
    symbol: 'Am7',
    name: 'A Minor 7th',
    category: '7th & Lush',
    tineIndices: [5, 4, 3, 2], // A4, C5, E5, G5
    jianpu: '6 – 1• – 3• – 5•',
    thumbTechnique: '← Left Thumb Glide',
    tip: 'Warm, floating minor 7th — 4 adjacent tines on your left thumb.',
  },

  // Sus2 / Add9 & Split-Thumb Voicings
  {
    id: 'kc-cadd9',
    symbol: 'Cadd9',
    name: 'C Add 9 (Split)',
    category: 'Sus & Add9',
    tineIndices: [8, 7, 9, 10], // C4, D4, E4, G4
    jianpu: '1 – 2 – 3 – 5',
    thumbTechnique: 'Split Thumbs (L+R)',
    tip: 'Pluck D4 with left thumb while gliding C4-E4-G4 with right thumb for sparkling shimmer.',
  },
  {
    id: 'kc-gsus4',
    symbol: 'Gsus4',
    name: 'G Suspended 4th',
    category: 'Sus & Add9',
    tineIndices: [10, 4, 12], // G4, C5, D5
    jianpu: '5 – 1• – 2•',
    thumbTechnique: 'Split Thumbs (L+R)',
    tip: 'Left thumb plucks C5 while right thumb plays G4 + D5, then resolve C5 down to B4 for G.',
  },
  {
    id: 'kc-fadd9',
    symbol: 'Fadd9',
    name: 'F Add 9 (Split)',
    category: 'Split-Thumb',
    tineIndices: [6, 5, 4, 10], // F4, A4, C5, G4
    jianpu: '4 – 5 – 6 – 1•',
    thumbTechnique: 'Split Thumbs (L+R)',
    tip: 'Left thumb sweeps F4-A4-C5 while right thumb adds the bright G4 color tone.',
  },
  {
    id: 'kc-am9',
    symbol: 'Am9',
    name: 'A Minor 9th (Split)',
    category: 'Split-Thumb',
    tineIndices: [5, 4, 3, 11], // A4, C5, E5, B4
    jianpu: '6 – 7 – 1• – 3•',
    thumbTechnique: 'Split Thumbs (L+R)',
    tip: 'Cinematic Neo-Soul voicing — left thumb sweeps Am (A4-C5-E5) while right thumb touches B4.',
  },
];

// Helper to map Jianpu notation token to tine index in 17-Key C Major
const JIANPU_TO_INDEX_17C: Record<string, number> = {
  '1': 8,
  '2': 7,
  '3': 9,
  '4': 6,
  '5': 10,
  '6': 5,
  '7': 11,
  '1•': 4,
  '2•': 12,
  '3•': 3,
  '4•': 13,
  '5•': 2,
  '6•': 14,
  '7•': 1,
  '1••': 15,
  '2••': 0,
  '3••': 16,
};

function step(tokens: string[], beats = 1, hint = ''): KalimbaStep {
  const tineIndices = tokens
    .map(t => JIANPU_TO_INDEX_17C[t])
    .filter((idx): idx is number => idx !== undefined);
  return {
    tineIndices,
    jianpu: tokens.length > 1 ? `(${tokens.join(' ')})` : tokens[0],
    beats,
    hint,
  };
}

/**
 * 8-Lesson Progressive Kalimba Curriculum (100% Public Domain & Original Exercises)
 */
export const KALIMBA_LESSONS: KalimbaLesson[] = [
  {
    id: 'kl-1-scale',
    tier: 'Beginner',
    title: '1. Alternating Thumbs: C Major Scale',
    subtitle: 'Master the #1 kalimba habit — left/right alternation up and down',
    bpm: 76,
    ktab: '1  2  3  4  5  6  7  1•  |  1•  7  6  5  4  3  2  1',
    proSecret:
      'Use the tip of your thumbnail (about 1–2 mm past the flesh) and glide downward off the tine edge rather than pushing straight down — that gives a glassy, buzz-free bell tone.',
    steps: [
      step(['1'], 1, 'Center (R)'),
      step(['2'], 1, 'Left thumb'),
      step(['3'], 1, 'Right thumb'),
      step(['4'], 1, 'Left thumb'),
      step(['5'], 1, 'Right thumb'),
      step(['6'], 1, 'Left thumb'),
      step(['7'], 1, 'Right thumb'),
      step(['1•'], 2, 'Left thumb (marked C5)'),
      step(['1•'], 1, 'Left thumb'),
      step(['7'], 1, 'Right thumb'),
      step(['6'], 1, 'Left thumb'),
      step(['5'], 1, 'Right thumb'),
      step(['4'], 1, 'Left thumb'),
      step(['3'], 1, 'Right thumb'),
      step(['2'], 1, 'Left thumb'),
      step(['1'], 2, 'Center C4'),
    ],
  },
  {
    id: 'kl-2-chords',
    tier: 'Chords & Glissando',
    title: '2. Magic 3-Tine Glissando Chords (C – G – Am – F)',
    subtitle: 'Learn the pop chord progression using effortless 1-thumb sweeps',
    bpm: 72,
    ktab: '(1 3 5)  (1 3 5)  |  (5 7 2•)  (5 7 2•)  |  (6 1• 3•)  (6 1• 3•)  |  (4 6 1•)  (4 6 1•)',
    proSecret:
      'On a kalimba, every diatonic chord is 3 adjacent tines on the SAME side! Keep your thumb relaxed and sweep smoothly outward like strumming a tiny harp.',
    steps: [
      step(['1', '3', '5'], 2, 'C Major — Right Thumb Glide →'),
      step(['1', '3', '5'], 2, 'C Major — Right Thumb Glide →'),
      step(['5', '7', '2•'], 2, 'G Major — Right Thumb Glide →'),
      step(['5', '7', '2•'], 2, 'G Major — Right Thumb Glide →'),
      step(['6', '1•', '3•'], 2, 'A Minor — ← Left Thumb Glide'),
      step(['6', '1•', '3•'], 2, 'A Minor — ← Left Thumb Glide'),
      step(['4', '6', '1•'], 2, 'F Major — ← Left Thumb Glide'),
      step(['4', '6', '1•'], 2, 'F Major — ← Left Thumb Glide'),
    ],
  },
  {
    id: 'kl-3-twinkle',
    tier: 'Beginner',
    title: '3. Twinkle Twinkle Little Star',
    subtitle: 'Your first complete melody with clean left-right thumb jumps',
    bpm: 84,
    ktab: '1 1 5 5 6 6 5 | 4 4 3 3 2 2 1 | 5 5 4 4 3 3 2 | 5 5 4 4 3 3 2',
    proSecret:
      'Notice the marked G4 (5) tine on your right — use visual landmarks (painted tines) so you never have to count tines while playing.',
    steps: [
      step(['1'], 1, 'C4'),
      step(['1'], 1, 'C4'),
      step(['5'], 1, 'G4 (marked)'),
      step(['5'], 1, 'G4'),
      step(['6'], 1, 'A4 (Left)'),
      step(['6'], 1, 'A4'),
      step(['5'], 2, 'G4 hold'),
      step(['4'], 1, 'F4 (Left)'),
      step(['4'], 1, 'F4'),
      step(['3'], 1, 'E4 (Right)'),
      step(['3'], 1, 'E4'),
      step(['2'], 1, 'D4 (Left)'),
      step(['2'], 1, 'D4'),
      step(['1'], 2, 'C4 hold'),
    ],
  },
  {
    id: 'kl-4-ode',
    tier: 'Beginner',
    title: '4. Ode to Joy (Beethoven)',
    subtitle: 'Smooth scalar phrasing across both sides of the kalimba',
    bpm: 92,
    ktab: '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3 2 2 | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2 1 1',
    proSecret:
      'Keep both thumbs hovering just 5 mm above the tines. Minimal thumb lift doubles your speed and accuracy on scalar melodies.',
    steps: [
      step(['3'], 1, 'R'),
      step(['3'], 1, 'R'),
      step(['4'], 1, 'L'),
      step(['5'], 1, 'R'),
      step(['5'], 1, 'R'),
      step(['4'], 1, 'L'),
      step(['3'], 1, 'R'),
      step(['2'], 1, 'L'),
      step(['1'], 1, 'C4'),
      step(['1'], 1, 'C4'),
      step(['2'], 1, 'L'),
      step(['3'], 1, 'R'),
      step(['3'], 1.5, 'R hold'),
      step(['2'], 0.5, 'L'),
      step(['2'], 2, 'L hold'),
      step(['3'], 1, 'R'),
      step(['3'], 1, 'R'),
      step(['4'], 1, 'L'),
      step(['5'], 1, 'R'),
      step(['5'], 1, 'R'),
      step(['4'], 1, 'L'),
      step(['3'], 1, 'R'),
      step(['2'], 1, 'L'),
      step(['1'], 1, 'C4'),
      step(['1'], 1, 'C4'),
      step(['2'], 1, 'L'),
      step(['3'], 1, 'R'),
      step(['2'], 1.5, 'L'),
      step(['1'], 0.5, 'C4'),
      step(['1'], 2, 'C4 finish'),
    ],
  },
  {
    id: 'kl-5-lush-7ths',
    tier: 'Chords & Glissando',
    title: '5. Dreamy Lofi 7th Chords (Fmaj7 – Em7 – Dm7 – Cmaj7)',
    subtitle: '4-tine waterfall glissandos for instant ambient & anime vibes',
    bpm: 66,
    ktab: '(4 6 1• 3•)  |  (3 5 7 2•)  |  (2 4 6 1•)  |  (1 3 5 7)',
    proSecret:
      'Slow down your thumb glide slightly on 4-tine 7th chords so each note blooms like a harp waterfall — then gently cover and uncover the back vibrato holes with your middle fingers for a wah-wah shimmer!',
    steps: [
      step(['4', '6', '1•', '3•'], 3, 'Fmaj7 — ← Slow Left 4-tine sweep'),
      step(['3', '5', '7', '2•'], 3, 'Em7 — Slow Right 4-tine sweep →'),
      step(['2', '4', '6', '1•'], 3, 'Dm7 — ← Slow Left 4-tine sweep'),
      step(['1', '3', '5', '7'], 4, 'Cmaj7 — Slow Right 4-tine sweep →'),
    ],
  },
  {
    id: 'kl-6-amazing-grace',
    tier: 'Full Songs',
    title: '6. Amazing Grace (Melody + Chord Swells)',
    subtitle: 'Combine single-note melody with warm chord pinches',
    bpm: 74,
    ktab: '5  (1 3 1•)  3• 1•  3•  2•  (1• 4 6)  6  (5 1 3) | 5  (1 3 1•)  3• 1•  3•  (2• 5 7)',
    proSecret:
      'Accent the melody note slightly louder than the accompaniment tines underneath so the tune sings clearly above the harmony.',
    steps: [
      step(['5'], 1, 'Pickup G4'),
      step(['1', '3', '1•'], 2, 'C chord + C5 melody'),
      step(['3•'], 0.5, 'E5'),
      step(['1•'], 0.5, 'C5'),
      step(['3•'], 2, 'E5'),
      step(['2•'], 1, 'D5'),
      step(['4', '6', '1•'], 2, 'F chord + C5'),
      step(['6'], 1, 'A4'),
      step(['1', '3', '5'], 3, 'C chord + G4'),
      step(['5'], 1, 'G4'),
      step(['1', '3', '1•'], 2, 'C chord + C5'),
      step(['3•'], 0.5, 'E5'),
      step(['1•'], 0.5, 'C5'),
      step(['3•'], 2, 'E5'),
      step(['5', '7', '2•'], 3, 'G chord + D5'),
    ],
  },
  {
    id: 'kl-7-scarborough',
    tier: 'Full Songs',
    title: '7. Scarborough Fair (A Minor Folk Arrangement)',
    subtitle: 'Haunting English ballad tailored for 17-key kalimba',
    bpm: 84,
    ktab: '(6 1•) 6 3• 3• 2• 3• 2• 6 | 1• 2• 3• 2• 1• 7 6 5 6',
    proSecret:
      'Scarborough Fair sits right in the sweet middle register of the 17-key kalimba (A4–E5). Let the open A4 root ring while your right thumb answers on B4 and D5.',
    steps: [
      step(['6', '1•'], 2, 'Am pinch (A4 + C5)'),
      step(['6'], 1, 'A4'),
      step(['3•'], 1, 'E5'),
      step(['3•'], 1, 'E5'),
      step(['2•'], 1, 'D5'),
      step(['3•'], 0.5, 'E5'),
      step(['2•'], 0.5, 'D5'),
      step(['6'], 2, 'A4'),
      step(['1•'], 1, 'C5'),
      step(['2•'], 1, 'D5'),
      step(['3•'], 1, 'E5'),
      step(['2•'], 1, 'D5'),
      step(['1•'], 1, 'C5'),
      step(['7'], 1, 'B4'),
      step(['6'], 1, 'A4'),
      step(['5'], 1, 'G4'),
      step(['6'], 3, 'A4 resolve'),
    ],
  },
  {
    id: 'kl-8-canon',
    tier: 'Full Songs',
    title: '8. Canon in C (Pachelbel Arpeggio Masterpiece)',
    subtitle: 'Simultaneous bass + melody pinches — the ultimate kalimba showcase',
    bpm: 72,
    ktab: '(1 3•) 2• 1• 7 | (5 2•) 1• 7 6 | (6 1•) 7 6 5 | (3 7) 6 5 4 | (4 6) 5 4 3 | (1 5) 4 3 2',
    proSecret:
      'Pluck the bass note and high melody note at the exact same instant with both thumbs, then let the bass resonate as you walk down the upper scale.',
    steps: [
      step(['1', '3•'], 2, 'C4 + E5 simultaneous pinch'),
      step(['5', '2•'], 2, 'G4 + D5 pinch'),
      step(['6', '1•'], 2, 'A4 + C5 pinch'),
      step(['3', '7'], 2, 'E4 + B4 pinch'),
      step(['4', '6'], 2, 'F4 + A4 pinch'),
      step(['1', '5'], 2, 'C4 + G4 pinch'),
      step(['4', '6'], 2, 'F4 + A4 pinch'),
      step(['5', '7'], 2, 'G4 + B4 pinch'),
      step(['1', '3', '5', '1•'], 3, 'Final C Major shimmer!'),
    ],
  },
];

export interface KalimbaTabSong {
  id: string;
  title: string;
  genre: string;
  difficulty: 'Easy' | 'Intermediate' | 'Showcase';
  bpm: number;
  tab: string;
}

/**
 * 12 Classic Public-Domain Kalimba KTab Songs (17-Key C Major Jianpu Notation)
 * Combined with the 8 Coach Lessons = 20 total playable Kalimba pieces offline!
 */
export const KALIMBA_KTAB_SONGS: KalimbaTabSong[] = [
  {
    id: 'kt-happy-birthday',
    title: 'Happy Birthday',
    genre: 'Classic / Celebration',
    difficulty: 'Easy',
    bpm: 92,
    tab: "5 5 6 5 1' 7 | 5 5 6 5 2' 1' | 5 5 5' 3' 1' 7 6 | 4' 4' 3' 1' 2' 1'",
  },
  {
    id: 'kt-jingle-bells',
    title: 'Jingle Bells',
    genre: 'Holiday / Classic',
    difficulty: 'Easy',
    bpm: 112,
    tab: "3 3 3 | 3 3 3 | 3 5 1 2 3 | 4 4 4 4 | 4 3 3 3 | 3 2 2 3 2 5 | 3 3 3 | 3 3 3 | 3 5 1 2 3 | 4 4 4 4 | 4 3 3 3 | 5 5 4 2 1",
  },
  {
    id: 'kt-greensleeves',
    title: 'Greensleeves (Full Melody)',
    genre: 'Renaissance / Folk',
    difficulty: 'Intermediate',
    bpm: 84,
    tab: "(6 1') 1' 2' 3' 4' 3' 2' 7 5 6 7 1' 6 6 5 6 7 5 | 6 1' 2' 3' 4' 3' 2' 7 5 6 7 1' 7 6 5 6 | (5' 1') 5' 4' 3' 2' 7 5 6 7 1' 6",
  },
  {
    id: 'kt-brahms-lullaby',
    title: "Brahms' Lullaby (Cradle Song)",
    genre: 'Classical / Lullaby',
    difficulty: 'Easy',
    bpm: 74,
    tab: "3 3 (5 1) 3 3 (5 1) | 3 5 1' 7 6 6 5 | 2 3 4 2 2 3 4 | 2 4 7 6 5 7 1' | 1 1 (1' 3 5) 6 4 5 | 3 1 4 5 6 (5 1 3)",
  },
  {
    id: 'kt-fur-elise',
    title: 'Für Elise (Theme in A Minor)',
    genre: 'Classical / Beethoven',
    difficulty: 'Intermediate',
    bpm: 96,
    tab: "3' 2' 3' 2' 3' 7 2' 1' (6 1) | 1 3 6 7 | 3 5 7 1' | 3 3' 2' 3' 2' 3' 7 2' 1' (6 1) | 1 3 6 7 | 3 1' 7 (6 1)",
  },
  {
    id: 'kt-auld-lang-syne',
    title: 'Auld Lang Syne',
    genre: 'Scottish Folk',
    difficulty: 'Easy',
    bpm: 82,
    tab: "5 (1' 3) 1' 1' 3' | (2' 5) 1' 2' 3' | (1' 4 6) 1' 3' 5' | (6' 4 6) | 6' 5' 3' 3' 1' | 2' 1' 2' 3' | 1' 6 6 5 | (1' 3 5)",
  },
  {
    id: 'kt-minuet-g',
    title: 'Minuet in G (Adapted to C)',
    genre: 'Classical / Bach',
    difficulty: 'Intermediate',
    bpm: 100,
    tab: "5' 1' 2' 3' 4' | 5' 1' 1' | 6' 4' 5' 6' 7' | 1'' 1' 1' | 4' 5' 4' 3' 2' | 3' 4' 3' 2' 1' | 7 1' 2' 3' 1' | 2'",
  },
  {
    id: 'kt-danny-boy',
    title: 'Danny Boy (Londonderry Air)',
    genre: 'Celtic / Ballad',
    difficulty: 'Intermediate',
    bpm: 68,
    tab: "7 1' 2' (3' 1 5) 2' 3' 6' 5' 3' 2' 1' | (6 4) 1' 3' 4' (5' 1 3) 6' 5' 3' 1' 3' (2' 5 7) | 7 1' 2' (3' 1 5) 2' 3' 6' 5' 3' 2' 1' | (6 4) 7 1' 2' 1'",
  },
  {
    id: 'kt-aura-lee',
    title: 'Aura Lee (Classic Ballad)',
    genre: 'Folk / Ballad',
    difficulty: 'Easy',
    bpm: 76,
    tab: "5 1' 7 1' 2' 6 2' | 1' 7 6 7 (1' 3 5) | 5 1' 7 1' 2' 6 2' | 1' 7 6 7 (1' 3 5) | (3' 1) 3' 3' 3' | (3' 6) 3' 3' | 3' 2' 1' 2' 3' 2' 1'",
  },
  {
    id: 'kt-house-rising-sun',
    title: 'House of the Rising Sun',
    genre: 'Folk / Blues',
    difficulty: 'Intermediate',
    bpm: 78,
    tab: "6 (6 1' 3') 1' 2' 3' | (1' 3' 5') 3' 1' | (2' 4' 6') 4' 2' | (4 6 1') 6 4 | (6 1' 3') 3' 1' 6 | (5 7 2') 7 5 | (6 1' 3')",
  },
  {
    id: 'kt-shenandoah',
    title: 'Shenandoah',
    genre: 'American Folk',
    difficulty: 'Easy',
    bpm: 70,
    tab: "5 (1' 3) 1' 1' 2' 3' 4' 5' (6' 4) | 5' 3' (5' 1) 4' 3' 2' 3' | 3' 4' 3' 2' 1' 6 (5 1 3) | 5 1' 2' 3' 2' 1'",
  },
  {
    id: 'kt-pop-chords',
    title: 'Dreamy Pop Ballad Arpeggio (C–G–Am–F)',
    genre: 'Ambient / Lofi',
    difficulty: 'Showcase',
    bpm: 72,
    tab: "(1 3 5) 5 1' 3' | (5 7 2') 2' 7 5 | (6 1' 3') 3' 1' 6 | (4 6 1') 1' 6 4 | (1 3 5 7) 1' 3' 5' 1''",
  },
];

/**
 * Parse user-pasted Kalimba Number Notation (KTab) into playable steps.
 * Supports:
 *  - Single numbers: 1 2 3 4 5 6 7
 *  - Upper octaves: 1' / 1* / 1• / 1° (1 octave up), 1'' / 1** / 1•• (2 octaves up)
 *  - Simultaneous chords in parentheses: (1 3 5) or (1-3-5)
 *  - Bar dividers | and commas are ignored cleanly
 */
export function parseKalimbaTab(input: string, layoutId: KalimbaLayoutId = '17-c'): KalimbaStep[] {
  const tines = KALIMBA_LAYOUTS[layoutId].tines;
  const byJianpu = new Map<string, number>();
  const byNote = new Map<string, number>();
  tines.forEach(t => {
    byJianpu.set(t.jianpu, t.index);
    byNote.set(t.noteName.toUpperCase(), t.index);
  });

  const normalizeToken = (raw: string): number | undefined => {
    const clean = raw.trim();
    if (!clean) return undefined;
    // Check note name like C4, G5
    const upper = clean.toUpperCase();
    if (byNote.has(upper)) return byNote.get(upper);

    // Normalize octave dots: ', *, °, •
    const m = clean.match(/^([1-7])(['*°•]*)$/);
    if (!m) return undefined;
    const deg = m[1];
    const dots = m[2].length;
    const key = dots === 0 ? deg : dots === 1 ? `${deg}•` : `${deg}••`;
    return byJianpu.get(key);
  };

  const steps: KalimbaStep[] = [];
  // Match either parenthesized chord groups or individual tokens
  const regex = /\(([^)]+)\)|([^\s,|/]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match[1]) {
      const innerTokens = match[1].split(/[\s\-+]+/).filter(Boolean);
      const indices = innerTokens
        .map(normalizeToken)
        .filter((i): i is number => i !== undefined);
      if (indices.length > 0) {
        steps.push({
          tineIndices: indices,
          jianpu: `(${indices.map(i => tines[i].jianpu).join(' ')})`,
          beats: 1.5,
          hint: 'Chord / Glissando',
        });
      }
    } else if (match[2]) {
      const idx = normalizeToken(match[2]);
      if (idx !== undefined) {
        steps.push({
          tineIndices: [idx],
          jianpu: tines[idx].jianpu,
          beats: 1,
          hint: tines[idx].side === 'left' ? 'Left thumb' : tines[idx].side === 'right' ? 'Right thumb' : 'Center',
        });
      }
    }
  }
  return steps;
}
