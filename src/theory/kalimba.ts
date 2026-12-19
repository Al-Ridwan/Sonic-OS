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

export type KalimbaTier =
  | 'Tier 1: Foundations'
  | 'Tier 2: Chords & Glissando'
  | 'Tier 3: Expression & Rhythm'
  | 'Tier 4: Folk & Ballads'
  | 'Tier 5: Concert Mastery';

export interface KalimbaLesson {
  id: string;
  tier: KalimbaTier;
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
 * 5-Tier, 20-Lesson Complete Kalimba Mastery Curriculum
 * Covers everything from first-day posture to concert polyphony (100% offline & public-domain).
 */
export const KALIMBA_LESSONS: KalimbaLesson[] = [
  // TIER 1: FOUNDATIONS & ERGONOMICS
  {
    id: 'kl-01-scale',
    tier: 'Tier 1: Foundations',
    title: '1. Thumb Posture & Center C Major Scale',
    subtitle: 'Master the #1 kalimba habit — left/right alternation up and down',
    bpm: 76,
    ktab: '1  2  3  4  5  6  7  1•  |  1•  7  6  5  4  3  2  1',
    proSecret:
      'Use the tip of your thumbnail (1–2 mm past the flesh) and glide downward off the tine edge rather than pushing straight down — that gives a glassy, buzz-free bell tone.',
    steps: [
      step(['1'], 1, 'Center C4 (R)'),
      step(['2'], 1, 'Left thumb D4'),
      step(['3'], 1, 'Right thumb E4'),
      step(['4'], 1, 'Left thumb F4'),
      step(['5'], 1, 'Right thumb G4'),
      step(['6'], 1, 'Left thumb A4'),
      step(['7'], 1, 'Right thumb B4'),
      step(['1•'], 2, 'Left thumb C5 (marked)'),
      step(['1•'], 1, 'Left thumb C5'),
      step(['7'], 1, 'Right thumb B4'),
      step(['6'], 1, 'Left thumb A4'),
      step(['5'], 1, 'Right thumb G4'),
      step(['4'], 1, 'Left thumb F4'),
      step(['3'], 1, 'Right thumb E4'),
      step(['2'], 1, 'Left thumb D4'),
      step(['1'], 2, 'Center C4'),
    ],
  },
  {
    id: 'kl-02-landmarks',
    tier: 'Tier 1: Foundations',
    title: '2. Painted-Tine Landmarks & Octave Jumps',
    subtitle: 'Navigate all 17 tines effortlessly without counting',
    bpm: 78,
    ktab: '1  1•  1••  1•  1  |  2  2•  2••  |  5  5•  5  |  3  3•  3••',
    proSecret:
      'Never count tines while playing! Train your eyes to lock onto the painted/engraved tines (2, 5, 1•, 4•, 7•, 3••) as instant GPS anchors.',
    steps: [
      step(['1'], 1, 'C4 Center'),
      step(['1•'], 1, 'C5 Marked Left'),
      step(['1••'], 1.5, 'C6 High Right'),
      step(['1•'], 1, 'C5 Left'),
      step(['1'], 1.5, 'C4 Center'),
      step(['2'], 1, 'D4 Marked Left'),
      step(['2•'], 1, 'D5 Right'),
      step(['2••'], 1.5, 'D6 Outer Left'),
      step(['5'], 1, 'G4 Marked Right'),
      step(['5•'], 1, 'G5 Left'),
      step(['5'], 1.5, 'G4 Right'),
      step(['3'], 1, 'E4 Right'),
      step(['3•'], 1, 'E5 Left'),
      step(['3••'], 2, 'E6 Outer Right'),
    ],
  },
  {
    id: 'kl-03-twinkle',
    tier: 'Tier 1: Foundations',
    title: '3. Twinkle Twinkle Little Star',
    subtitle: 'Your first complete melody with clean left-right thumb jumps',
    bpm: 84,
    ktab: '1 1 5 5 6 6 5 | 4 4 3 3 2 2 1 | 5 5 4 4 3 3 2 | 5 5 4 4 3 3 2',
    proSecret:
      'Keep your index fingers resting gently along the sides of the soundbox so your thumbs pivot freely without gripping the wood tightly.',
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
    id: 'kl-04-ode',
    tier: 'Tier 1: Foundations',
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

  // TIER 2: CHORDS & GLISSANDO
  {
    id: 'kl-05-chords',
    tier: 'Tier 2: Chords & Glissando',
    title: '5. Magic 3-Tine Glissando Chords (C – G – Am – F)',
    subtitle: 'Play the #1 pop progression using effortless 1-thumb sweeps',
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
    id: 'kl-06-lush-7ths',
    tier: 'Tier 2: Chords & Glissando',
    title: '6. Dreamy Lofi 4-Tine 7th Chords',
    subtitle: 'Fmaj7 – Em7 – Dm7 – Cmaj7 waterfall glissandos for ambient vibes',
    bpm: 66,
    ktab: '(4 6 1• 3•)  |  (3 5 7 2•)  |  (2 4 6 1•)  |  (1 3 5 7)',
    proSecret:
      'Slow down your thumb glide slightly on 4-tine 7th chords so each note blooms individually like a harp waterfall.',
    steps: [
      step(['4', '6', '1•', '3•'], 3, 'Fmaj7 — ← Slow Left 4-tine sweep'),
      step(['3', '5', '7', '2•'], 3, 'Em7 — Slow Right 4-tine sweep →'),
      step(['2', '4', '6', '1•'], 3, 'Dm7 — ← Slow Left 4-tine sweep'),
      step(['1', '3', '5', '7'], 4, 'Cmaj7 — Slow Right 4-tine sweep →'),
    ],
  },
  {
    id: 'kl-07-split-chords',
    tier: 'Tier 2: Chords & Glissando',
    title: '7. Split-Thumb Shimmer Voicings (Add9 & Sus4)',
    subtitle: 'Combine both thumbs for studio-grade Cadd9, Gsus4, Fadd9 & Am9',
    bpm: 68,
    ktab: '(1 2 3 5) | (5 1• 2•) → (5 7 2•) | (4 5 6 1•) | (6 7 1• 3•)',
    proSecret:
      'Play the 3-tine triad with one thumb while your opposite thumb lightly touches the 9th or 4th tension note — instant Studio Ghibli magic!',
    steps: [
      step(['1', '2', '3', '5'], 2.5, 'Cadd9 (L: D4 + R: C-E-G)'),
      step(['5', '1•', '2•'], 2, 'Gsus4 (L: C5 + R: G4-D5)'),
      step(['5', '7', '2•'], 2, 'Resolve to G Major →'),
      step(['4', '5', '6', '1•'], 2.5, 'Fadd9 (L: F-A-C + R: G4)'),
      step(['6', '7', '1•', '3•'], 3, 'Am9 (L: A-C-E + R: B4)'),
    ],
  },
  {
    id: 'kl-08-arpeggios',
    tier: 'Tier 2: Chords & Glissando',
    title: '8. Broken Chord Arpeggio Comping',
    subtitle: 'Turn any chord into a flowing accompaniment pattern',
    bpm: 86,
    ktab: '1 3 5 1• 5 3 | 6 1• 3• 6• 3• 1• | 4 6 1• 4• 1• 6 | 5 7 2• 5• 2• 7',
    proSecret:
      'Think of your thumbs as a piano player’s sustain pedal: let every plucked tine ring freely without accidentally touching it while moving to the next note.',
    steps: [
      step(['1'], 1, 'C4'),
      step(['3'], 1, 'E4'),
      step(['5'], 1, 'G4'),
      step(['1•'], 1, 'C5'),
      step(['5'], 1, 'G4'),
      step(['3'], 1, 'E4'),
      step(['6'], 1, 'A4'),
      step(['1•'], 1, 'C5'),
      step(['3•'], 1, 'E5'),
      step(['6•'], 1, 'A5'),
      step(['3•'], 1, 'E5'),
      step(['1•'], 1, 'C5'),
      step(['4'], 1, 'F4'),
      step(['6'], 1, 'A4'),
      step(['1•'], 1, 'C5'),
      step(['4•'], 1, 'F5'),
      step(['1•'], 1, 'C5'),
      step(['6'], 1, 'A4'),
      step(['5'], 1, 'G4'),
      step(['7'], 1, 'B4'),
      step(['2•'], 1, 'D5'),
      step(['5•'], 1, 'G5'),
      step(['2•'], 1, 'D5'),
      step(['7'], 1, 'B4'),
    ],
  },

  // TIER 3: EXPRESSION & RHYTHM
  {
    id: 'kl-09-wahwah',
    tier: 'Tier 3: Expression & Rhythm',
    title: '9. Wah-Wah Vibrato & Sound-Hole Tremolo',
    subtitle: 'Shape sustained chords with acoustic resonance modulation',
    bpm: 64,
    ktab: '(1 3 5 1•) [wah-wah] | (4 6 1• 3•) [wah-wah] | (6 1• 3• 5•) [wah-wah] | (5 7 2• 4•) → (1 3 5)',
    proSecret:
      'On a hollow-box kalimba, hover your middle fingers over the two back sound holes and flap them open/closed right after a loud chord — it creates an organic analog wah-wah effect!',
    steps: [
      step(['1', '3', '5', '1•'], 4, 'C Major — flap back holes 3×'),
      step(['4', '6', '1•', '3•'], 4, 'Fmaj7 — slow vibrato shimmer'),
      step(['6', '1•', '3•', '5•'], 4, 'Am7 — gentle swell'),
      step(['5', '7', '2•', '4•'], 3, 'G7 tension'),
      step(['1', '3', '5'], 4, 'C Major — warm fade out'),
    ],
  },
  {
    id: 'kl-10-pinches',
    tier: 'Tier 3: Expression & Rhythm',
    title: '10. Dual-Thumb Pinches (Octaves & Harmonies)',
    subtitle: 'Train both thumbs to strike two opposite tines at the exact millisecond',
    bpm: 80,
    ktab: '(1 1•) (2 2•) (3 3•) (4 4•) (5 5•) | (1 3) (2 4) (3 5) (4 6) (5 7) (6 1•)',
    proSecret:
      'When pinching an octave across opposite sides, focus your attention on your weaker thumb (usually the left) — your dominant thumb will naturally match its timing.',
    steps: [
      step(['1', '1•'], 1.5, 'C Octave (R+L)'),
      step(['2', '2•'], 1.5, 'D Octave (L+R)'),
      step(['3', '3•'], 1.5, 'E Octave (R+L)'),
      step(['4', '4•'], 1.5, 'F Octave (L+R)'),
      step(['5', '5•'], 2, 'G Octave (R+L)'),
      step(['1', '3'], 1, 'C+E 3rd'),
      step(['2', '4'], 1, 'D+F 3rd'),
      step(['3', '5'], 1, 'E+G 3rd'),
      step(['4', '6'], 1, 'F+A 3rd'),
      step(['5', '7'], 1, 'G+B 3rd'),
      step(['6', '1•'], 2, 'A+C 3rd'),
    ],
  },
  {
    id: 'kl-11-syncopation',
    tier: 'Tier 3: Expression & Rhythm',
    title: '11. Syncopated Acoustic Pop Groove',
    subtitle: 'Play modern rhythmic riffs with bass + chord stabs',
    bpm: 98,
    ktab: '1 (3 5) 1 5 (1 3 5) | 6 (1• 3•) 6 3• (6 1• 3•) | 4 (6 1•) 5 (7 2•) (1 3 5)',
    proSecret:
      'Tap the wooden side of the kalimba gently with your ring finger on beats 2 and 4 to add a subtle acoustic cajón snare click while your thumbs keep the groove!',
    steps: [
      step(['1'], 1, 'Bass C4'),
      step(['3', '5'], 1, 'Chord stab'),
      step(['1'], 0.5, 'Syncopated C4'),
      step(['5'], 0.5, 'G4'),
      step(['1', '3', '5'], 1, 'C sweep'),
      step(['6'], 1, 'Bass A4'),
      step(['1•', '3•'], 1, 'Am stab'),
      step(['6'], 0.5, 'Syncopated A4'),
      step(['3•'], 0.5, 'E5'),
      step(['6', '1•', '3•'], 1, 'Am sweep'),
      step(['4'], 1, 'F4'),
      step(['6', '1•'], 1, 'F stab'),
      step(['5'], 1, 'G4'),
      step(['7', '2•'], 1, 'G stab'),
      step(['1', '3', '5'], 2, 'C resolve'),
    ],
  },
  {
    id: 'kl-12-high-bells',
    tier: 'Tier 3: Expression & Rhythm',
    title: '12. High-Register Bell Harmonics (C5–E6)',
    subtitle: 'Get crisp, singing tone from the shortest outer tines',
    bpm: 82,
    ktab: '1• 3• 5• 1•• 3•• 2•• 1•• 7• 6• 5• 4• 3• 2• 1•',
    proSecret:
      'Outer high tines are stiffer and decay faster — pluck them slightly closer to the very tip with a crisp nail angle so they sparkle instead of clicking.',
    steps: [
      step(['1•'], 1, 'C5'),
      step(['3•'], 1, 'E5'),
      step(['5•'], 1, 'G5'),
      step(['1••'], 1, 'C6'),
      step(['3••'], 1.5, 'E6 peak'),
      step(['2••'], 1, 'D6'),
      step(['1••'], 1, 'C6'),
      step(['7•'], 1, 'B5'),
      step(['6•'], 1, 'A5'),
      step(['5•'], 1, 'G5'),
      step(['4•'], 1, 'F5'),
      step(['3•'], 1, 'E5'),
      step(['2•'], 1, 'D5'),
      step(['1•'], 2, 'C5'),
    ],
  },

  // TIER 4: FOLK & BALLAD ARRANGEMENTS
  {
    id: 'kl-13-amazing-grace',
    tier: 'Tier 4: Folk & Ballads',
    title: '13. Amazing Grace (Melody + Chord Swells)',
    subtitle: 'Combine single-note melody with warm chord pinches',
    bpm: 74,
    ktab: '5 (1 3 1•) 3• 1• 3• 2• (4 6 1•) 6 (1 3 5) | 5 (1 3 1•) 3• 1• 3• (5 7 2•)',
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
    id: 'kl-14-scarborough',
    tier: 'Tier 4: Folk & Ballads',
    title: '14. Scarborough Fair (A Minor Folk Arrangement)',
    subtitle: 'Haunting English ballad tailored for 17-key kalimba',
    bpm: 84,
    ktab: '(6 1•) 6 3• 3• 2• 3• 2• 6 | 1• 2• 3• 2• 1• 7 6 5 6',
    proSecret:
      'Scarborough Fair sits right in the sweet middle register (A4–E5). Let the open A4 root ring while your right thumb answers on B4 and D5.',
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
    id: 'kl-15-greensleeves',
    tier: 'Tier 4: Folk & Ballads',
    title: '15. Greensleeves (Renaissance Ballad)',
    subtitle: 'Flowing 6/8 lilt with warm A minor & G major harmonies',
    bpm: 82,
    ktab: '(6 1•) 2• 3• 4• 3• 2• (5 7) 5 6 7 (1• 4) 6 6 5 6 (7 5)',
    proSecret:
      'Feel Greensleeves in two gentle swaying waves per bar (ONE-two-three, FOUR-five-six) rather than six stiff beats.',
    steps: [
      step(['6', '1•'], 1.5, 'Am pickup'),
      step(['2•'], 1, 'D5'),
      step(['3•'], 1.5, 'E5'),
      step(['4•'], 0.5, 'F5'),
      step(['3•'], 1, 'E5'),
      step(['2•'], 1.5, 'D5'),
      step(['5', '7'], 1.5, 'G harmony'),
      step(['5'], 1, 'G4'),
      step(['6'], 0.5, 'A4'),
      step(['7'], 1, 'B4'),
      step(['4', '1•'], 1.5, 'F harmony + C5'),
      step(['6'], 1, 'A4'),
      step(['6'], 1, 'A4'),
      step(['5'], 0.5, 'G4'),
      step(['6'], 1, 'A4'),
      step(['5', '7'], 2.5, 'G cadence'),
    ],
  },
  {
    id: 'kl-16-danny-boy',
    tier: 'Tier 4: Folk & Ballads',
    title: '16. Danny Boy (Expressive Celtic Rubato)',
    subtitle: 'Breathe between phrases and let the high bell notes soar',
    bpm: 68,
    ktab: '7 1• 2• (1 5 3•) 2• 3• 6• 5• 3• 2• 1• | (4 6) 1• 3• 4• (1 3 5•) 6• 5• 3• 1• 3• (5 7 2•)',
    proSecret:
      'Rubato means gently stretching the tempo on the emotional peak (6• A5) and settling back into steady time — play it like singing a song.',
    steps: [
      step(['7'], 1, 'B4'),
      step(['1•'], 1, 'C5'),
      step(['2•'], 1, 'D5'),
      step(['1', '5', '3•'], 2, 'C chord + E5'),
      step(['2•'], 1, 'D5'),
      step(['3•'], 1, 'E5'),
      step(['6•'], 1.5, 'A5 soar'),
      step(['5•'], 1, 'G5'),
      step(['3•'], 1, 'E5'),
      step(['2•'], 1, 'D5'),
      step(['1•'], 1.5, 'C5'),
      step(['4', '6'], 1.5, 'F warmth'),
      step(['1•'], 1, 'C5'),
      step(['3•'], 1, 'E5'),
      step(['4•'], 1, 'F5'),
      step(['1', '3', '5•'], 2.5, 'C + G5 climax'),
      step(['5', '7', '2•'], 3, 'G resolution'),
    ],
  },

  // TIER 5: CLASSICAL & CONCERT MASTERY
  {
    id: 'kl-17-canon',
    tier: 'Tier 5: Concert Mastery',
    title: '17. Canon in C (Pachelbel Polyphony)',
    subtitle: 'Simultaneous bass + melody pinches — the ultimate kalimba showcase',
    bpm: 72,
    ktab: '(1 3•) (5 2•) (6 1•) (3 7) (4 6) (1 5) (4 6) (5 7) (1 3 5 1•)',
    proSecret:
      'Pluck the bass note and high melody note at the exact same instant with both thumbs, then let the bass resonate as you walk down the upper scale.',
    steps: [
      step(['1', '3•'], 2, 'C4 + E5 pinch'),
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
  {
    id: 'kl-18-fur-elise',
    tier: 'Tier 5: Concert Mastery',
    title: '18. Für Elise (Beethoven Concert Theme)',
    subtitle: 'Rapid alternating upper-tine precision with A minor arpeggios',
    bpm: 94,
    ktab: '3• 2• 3• 2• 3• 7 2• 1• (6 1) | 1 3 6 7 | 3 5 7 1• | 3• 2• 3• 2• 3• 7 2• 1• (6 1)',
    proSecret:
      'Keep the rapid 3•–2• oscillation light and whisper-quiet like a music box, then lean warmly into the (6 1) A minor landing.',
    steps: [
      step(['3•'], 0.75, 'E5 (L)'),
      step(['2•'], 0.75, 'D5 (R)'),
      step(['3•'], 0.75, 'E5 (L)'),
      step(['2•'], 0.75, 'D5 (R)'),
      step(['3•'], 0.75, 'E5 (L)'),
      step(['7'], 0.75, 'B4 (R)'),
      step(['2•'], 0.75, 'D5 (R)'),
      step(['1•'], 0.75, 'C5 (L)'),
      step(['6', '1'], 2, 'Am landing'),
      step(['1'], 0.75, 'C4'),
      step(['3'], 0.75, 'E4'),
      step(['6'], 0.75, 'A4'),
      step(['7'], 1.5, 'B4'),
      step(['3'], 0.75, 'E4'),
      step(['5'], 0.75, 'G4'),
      step(['7'], 0.75, 'B4'),
      step(['1•'], 2, 'C5'),
    ],
  },
  {
    id: 'kl-19-minuet',
    tier: 'Tier 5: Concert Mastery',
    title: '19. Minuet in G (Bach Counterpoint in C)',
    subtitle: 'Crisp baroque articulation & wide melodic leaps',
    bpm: 98,
    ktab: '(1 5•) 1• 2• 3• 4• | (3 5•) 1• 1• | (4 6•) 4• 5• 6• 7• | (1 1••) 1• 1•',
    proSecret:
      'Baroque music shines on kalimba when every eighth note is crystal clear and evenly spaced — practice at 60% speed first until zero tines buzz.',
    steps: [
      step(['1', '5•'], 1.5, 'C4 + G5'),
      step(['1•'], 0.75, 'C5'),
      step(['2•'], 0.75, 'D5'),
      step(['3•'], 0.75, 'E5'),
      step(['4•'], 0.75, 'F5'),
      step(['3', '5•'], 1.5, 'E4 + G5'),
      step(['1•'], 1, 'C5'),
      step(['1•'], 1, 'C5'),
      step(['4', '6•'], 1.5, 'F4 + A5'),
      step(['4•'], 0.75, 'F5'),
      step(['5•'], 0.75, 'G5'),
      step(['6•'], 0.75, 'A5'),
      step(['7•'], 0.75, 'B5'),
      step(['1', '1••'], 2, 'C4 + C6 octave'),
      step(['1•'], 1, 'C5'),
      step(['1•'], 1.5, 'C5'),
    ],
  },
  {
    id: 'kl-20-capstone',
    tier: 'Tier 5: Concert Mastery',
    title: '20. Concert Capstone: Flowing Water Etude',
    subtitle: 'Full-range 17-tine virtuoso showcase combining sweeps, pinches & high bells',
    bpm: 86,
    ktab: '(1 3 5) 1• 3• 5• 1•• 3•• | (4 6 1• 3•) 5• 4• 3• 2• | (6 1• 3•) 5• 6• 1•• 2•• | (5 7 2• 4•) 5• 2• 7 | (1 3 5 1• 3••)',
    proSecret:
      'Once you master this capstone at 100% tempo with clean dynamics and back-hole vibrato on the final chord, you have every technique needed to arrange and perform ANY song on kalimba!',
    steps: [
      step(['1', '3', '5'], 1.5, 'C sweep →'),
      step(['1•'], 0.75, 'C5'),
      step(['3•'], 0.75, 'E5'),
      step(['5•'], 0.75, 'G5'),
      step(['1••'], 0.75, 'C6'),
      step(['3••'], 1.5, 'E6 bell peak'),
      step(['4', '6', '1•', '3•'], 1.5, '← Fmaj7 waterfall'),
      step(['5•'], 0.75, 'G5'),
      step(['4•'], 0.75, 'F5'),
      step(['3•'], 0.75, 'E5'),
      step(['2•'], 1.5, 'D5'),
      step(['6', '1•', '3•'], 1.5, '← Am sweep'),
      step(['5•'], 0.75, 'G5'),
      step(['6•'], 0.75, 'A5'),
      step(['1••'], 0.75, 'C6'),
      step(['2••'], 1.5, 'D6 shimmer'),
      step(['5', '7', '2•', '4•'], 1.5, 'G7 waterfall →'),
      step(['5•'], 0.75, 'G5'),
      step(['2•'], 0.75, 'D5'),
      step(['7'], 1, 'B4'),
      step(['1', '3', '5', '1•'], 3.5, 'Grand C Major Finale + Wah-Wah!'),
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
  {
    id: 'kt-tetris',
    title: 'Tetris Theme (Korobeiniki)',
    genre: 'Iconic / Gaming',
    difficulty: 'Intermediate',
    bpm: 132,
    tab: "(3' 6) 7 1' 2' 1' 7 6 | 6 1' (3' 6) 2' 1' 7 | 7 1' (2' 5) 3' (1' 6) 6 6 | 2' 4' (6' 2) 5' 4' (3' 1) 1' 3' 2' 1' 7 7 1' 2' 3' 1' 6 6",
  },
  {
    id: 'kt-bella-ciao',
    title: 'Bella Ciao (Money Heist Anthem)',
    genre: 'Italian Folk / Iconic',
    difficulty: 'Easy',
    bpm: 118,
    tab: "3 6 7 1' (6 1) | 3 6 7 1' (6 1) | 3 6 7 1' 7 6 1' 7 6 (3' 6) 3' 3' | 3' 2' 3' (4' 2) 4' | 4' 3' 2' 4' (3' 6) 3' | 3' 2' 1' (7 5) 3' 7 (1' 6) 6",
  },
  {
    id: 'kt-swan-lake',
    title: 'Swan Lake Theme (Tchaikovsky)',
    genre: 'Classical / Ballet',
    difficulty: 'Intermediate',
    bpm: 84,
    tab: "(3' 6) 6 7 1' 2' (3' 6) 1' 3' 1' 3' 6 1' 6 4 1' (6 1) | 2' 1' 7 | (3' 6) 6 7 1' 2' (3' 6) 1' 3' 1' 3' 6 1' 6 4 1' 6",
  },
  {
    id: 'kt-mountain-king',
    title: 'In the Hall of the Mountain King (Grieg)',
    genre: 'Classical / Iconic',
    difficulty: 'Intermediate',
    bpm: 116,
    tab: "6 7 1' 2' 3' 1' (3' 6) | 2' 7 (2' 5) | 1' 6 (1' 4) | 6 7 1' 2' 3' 1' 3' 6' 5' 3' 1' 3' (5' 1)",
  },
  {
    id: 'kt-silent-night',
    title: 'Silent Night',
    genre: 'Holiday / Classic',
    difficulty: 'Easy',
    bpm: 72,
    tab: "(5 1) 6 5 (3 1) | (5 1) 6 5 (3 1) | (2' 5) 2' (7 5) | (1' 1) 1' (5 1) | (6 4) 6 1' 7 6 (5 1) 6 5 3 | (2' 5) 2' 4' 2' 7 (1' 1) (3' 1) | 1' 5 3 5 4 2 (1 3 5)",
  },
  {
    id: 'kt-merry-christmas',
    title: 'We Wish You a Merry Christmas',
    genre: 'Holiday / Classic',
    difficulty: 'Easy',
    bpm: 112,
    tab: "5 (1' 1) 1' 2' 1' 7 | (6 4) 6 6 (2' 2) 2' 3' 2' 1' | (7 5) 5 5 (3' 1) 3' 4' 3' 2' | (1' 6) 6 5 5 (6 4) (2' 5) (7 5) (1' 1 3)",
  },
  {
    id: 'kt-saints',
    title: 'When the Saints Go Marching In',
    genre: 'Jazz / New Orleans',
    difficulty: 'Easy',
    bpm: 116,
    tab: "1 3 4 (5 1) | 1 3 4 (5 1) | 1 3 4 (5 1) 3 (1 5) 3 (2 5) | 3 3 2 (1 3) 1 3 (5 1) 5 4 | 3 4 (5 1) 3 (1 5) (2 5) (1 3 5)",
  },
  {
    id: 'kt-entertainer',
    title: 'The Entertainer (Scott Joplin)',
    genre: 'Ragtime / Piano Classic',
    difficulty: 'Showcase',
    bpm: 108,
    tab: "2 3 1 (6 1) 7 (5 1) | 2 3 1 (6 1) 7 (5 1) | 2 3 1 6 7 6 5 5 1' 3' | 1' 3' 1' (3' 1 5) | 1' 2' 3' 1' 2' 3' 7 (2' 5) (1' 1 3)",
  },
  {
    id: 'kt-clair-de-lune',
    title: 'Clair de Lune (Debussy)',
    genre: 'Classical / Dreamy',
    difficulty: 'Showcase',
    bpm: 64,
    tab: "(1 3' 5') 3' (1' 4 6) 2' 1' 2' 1' (7 3 5) 1' 7 1' 7 (6 2 4) 7 6 7 6 | (5 1 3) 6 5 6 5 (4 6 1') 5 4 (3 1 5)",
  },
  {
    id: 'kt-vivaldi-spring',
    title: 'Spring – The Four Seasons (Vivaldi)',
    genre: 'Classical / Baroque',
    difficulty: 'Intermediate',
    bpm: 114,
    tab: "1 (3 1) 3 3 2 1 (5 1) | 5 4 3 3 3 2 1 (5 1) | 5 4 3 4 5 4 3 (2 5) | 1 (3 1) 3 3 2 1 (5 1)",
  },
  {
    id: 'kt-turkish-march',
    title: 'Turkish March (Mozart)',
    genre: 'Classical / Iconic',
    difficulty: 'Showcase',
    bpm: 124,
    tab: "7 6 5 6 (1' 6) | 2' 1' 7 1' (3' 6) | 4' 3' 2' 3' 7' 6' 5' 6' 7' 6' 5' 6' (1'' 6) | 6' 1'' 7' 6' 5' 6' (7' 5)",
  },
  {
    id: 'kt-la-bamba',
    title: 'La Bamba (Traditional Folk)',
    genre: 'Latin / Party Classic',
    difficulty: 'Easy',
    bpm: 132,
    tab: "5 1' 3' (5' 1) 3' 4' (6' 4) 5' 4' (2' 5) 7 5 4 2 | 5 1' 3' (5' 1) 3' 4' (6' 4) 5' 4' (2' 5) 7 (1' 1 3) | 5 1' 3' (5' 1) 3' 4' (6' 4) 5' 4' (2' 5) 7 5 4 2 | 5 1' 3' (5' 1) 3' 4' (6' 4) 5' 4' (2' 5) 7 (1' 1 3 5)",
  },
  {
    id: 'kt-plaisir-damour',
    title: "Plaisir d'Amour (1784 — Classic Falling-in-Love Melody)",
    genre: 'Classical / Romantic',
    difficulty: 'Easy',
    bpm: 72,
    tab: "(1 3 5) 5 (1' 1) 7 1' 2' (7 5) 5 | (6 4) 7 (1' 1) 5 (4 2) 3 (2 5) | (1 3 5) 5 (1' 1) 7 1' 2' (7 5) 5 | (6 4) 7 (1' 1) (2' 5) 7 (1' 1 3) | (3 6) 7 (1' 6) 7 (3 6) 7 (1' 6) 7 | (3 6) 7 (1' 6) 2' 1' (7 5) 5 | (1 3 5) 5 (1' 1) 7 1' 2' (7 5) 5 | (6 4) 7 (1' 1) (2' 5) 7 (1' 1 3 5)",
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
