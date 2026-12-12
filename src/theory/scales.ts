import { INTERVAL_LABELS, mod12, pitchClassToName } from './notes';

export interface ScaleDef {
  key: string;
  name: string;
  intervals: number[];
  category: 'Core' | 'Pentatonic & Blues' | 'Modes';
  mood: string;
  characteristic?: string;
}

export const SCALE_DEFINITIONS: Record<string, ScaleDef> = {
  Major: {
    key: 'Major',
    name: 'Major (Ionian)',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    category: 'Core',
    mood: 'Bright, uplifting, resolved',
    characteristic: 'Natural 3 & 7',
  },
  'Natural Minor': {
    key: 'Natural Minor',
    name: 'Natural Minor (Aeolian)',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    category: 'Core',
    mood: 'Melancholic, introspective, classic minor',
    characteristic: 'b3, b6, b7',
  },
  'Harmonic Minor': {
    key: 'Harmonic Minor',
    name: 'Harmonic Minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    category: 'Core',
    mood: 'Dramatic, neoclassical, exotic tension',
    characteristic: 'b6 to natural 7 leap',
  },
  'Melodic Minor': {
    key: 'Melodic Minor',
    name: 'Melodic Minor (Jazz)',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    category: 'Core',
    mood: 'Smooth, sophisticated, modern jazz',
    characteristic: 'b3 with natural 6 & 7',
  },
  'Major Pentatonic': {
    key: 'Major Pentatonic',
    name: 'Major Pentatonic',
    intervals: [0, 2, 4, 7, 9],
    category: 'Pentatonic & Blues',
    mood: 'Open, folk, country, bright rock',
  },
  'Minor Pentatonic': {
    key: 'Minor Pentatonic',
    name: 'Minor Pentatonic',
    intervals: [0, 3, 5, 7, 10],
    category: 'Pentatonic & Blues',
    mood: 'Essential rock, blues, soul lead',
  },
  Blues: {
    key: 'Blues',
    name: 'Minor Blues',
    intervals: [0, 3, 5, 6, 7, 10],
    category: 'Pentatonic & Blues',
    mood: 'Gritty, expressive, soulful',
    characteristic: 'Blue note (b5)',
  },
  Dorian: {
    key: 'Dorian',
    name: 'Dorian',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    category: 'Modes',
    mood: 'Groovy, soulful minor (funk, Santana, jazz)',
    characteristic: 'Natural 6 over minor',
  },
  Phrygian: {
    key: 'Phrygian',
    name: 'Phrygian',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    category: 'Modes',
    mood: 'Dark, Spanish/flamenco, metal tension',
    characteristic: 'Flat 2 (b2)',
  },
  Lydian: {
    key: 'Lydian',
    name: 'Lydian',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    category: 'Modes',
    mood: 'Dreamy, floating, cinematic sci-fi',
    characteristic: 'Sharp 4 (#4)',
  },
  Mixolydian: {
    key: 'Mixolydian',
    name: 'Mixolydian',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    category: 'Modes',
    mood: 'Bluesy major, classic rock & jam band',
    characteristic: 'Flat 7 (b7)',
  },
  Locrian: {
    key: 'Locrian',
    name: 'Locrian',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    category: 'Modes',
    mood: 'Unstable, dark, half-diminished',
    characteristic: 'b2 & b5',
  },
  'Major Blues': {
    key: 'Major Blues',
    name: 'Major Blues',
    intervals: [0, 2, 3, 4, 7, 9],
    category: 'Pentatonic & Blues',
    mood: 'Upbeat country, soul, classic rock',
    characteristic: 'b3 sliding to 3',
  },
  'Phrygian Dominant': {
    key: 'Phrygian Dominant',
    name: 'Phrygian Dominant',
    intervals: [0, 1, 4, 5, 7, 8, 10],
    category: 'Modes',
    mood: 'Flamenco, Middle Eastern, shred metal',
    characteristic: 'b2 with major 3',
  },
  'Lydian Dominant': {
    key: 'Lydian Dominant',
    name: 'Lydian Dominant',
    intervals: [0, 2, 4, 6, 7, 9, 10],
    category: 'Modes',
    mood: 'Jazz fusion, quirky cinematic (Simpsons)',
    characteristic: '#4 & b7',
  },
  'Whole Tone': {
    key: 'Whole Tone',
    name: 'Whole Tone',
    intervals: [0, 2, 4, 6, 8, 10],
    category: 'Core',
    mood: 'Dreamy, floating, impressionist',
    characteristic: 'All whole steps',
  },
  'Diminished': {
    key: 'Diminished',
    name: 'Diminished (Half-Whole)',
    intervals: [0, 1, 3, 4, 6, 7, 9, 10],
    category: 'Core',
    mood: 'Symmetric jazz tension over dominant 7',
    characteristic: '8-note alternating H-W',
  },
  'Hungarian Minor': {
    key: 'Hungarian Minor',
    name: 'Hungarian Minor',
    intervals: [0, 2, 3, 6, 7, 8, 11],
    category: 'Core',
    mood: 'Dramatic Gypsy, dark neoclassical',
    characteristic: 'b3, #4, b6, 7',
  },
  Hirajoshi: {
    key: 'Hirajoshi',
    name: 'Hirajoshi (Japanese)',
    intervals: [0, 2, 3, 7, 8],
    category: 'Pentatonic & Blues',
    mood: 'Haunting, koto-inspired ambient',
    characteristic: 'b3 & b6 pentatonic',
  },
  Altered: {
    key: 'Altered',
    name: 'Altered (Super Locrian)',
    intervals: [0, 1, 3, 4, 6, 8, 10],
    category: 'Modes',
    mood: 'Maximum jazz dominant tension',
    characteristic: 'b9, #9, #11, b13',
  },
};

export interface ScaleNotesResult {
  pitchClasses: number[];
  noteNames: string[];
  intervals: string[];
  midiNotes: number[];
}

export function getScaleNotes(rootPc: number, scaleKey: string, preferFlats = false): ScaleNotesResult {
  const def = SCALE_DEFINITIONS[scaleKey] ?? SCALE_DEFINITIONS.Major;
  const root = mod12(rootPc);
  const pitchClasses = def.intervals.map(iv => mod12(root + iv));
  const noteNames = pitchClasses.map(pc => pitchClassToName(pc, preferFlats));
  const intervals = def.intervals.map(iv => INTERVAL_LABELS[iv] ?? String(iv));
  const midiNotes = [...def.intervals, 12].map(iv => 60 + root + iv);
  return { pitchClasses, noteNames, intervals, midiNotes };
}

export interface FretPosition {
  stringIndex: number; // 0 = high E (top visually) .. 5 = low E
  fret: number;
  pitchClass: number;
  noteName: string;
  intervalLabel: string;
  isRoot: boolean;
}

// High E to Low E for top-to-bottom fretboard display
export const STANDARD_GUITAR_HIGH_TO_LOW = [64, 59, 55, 50, 45, 40];

export interface FretboardTuningDef {
  id: string;
  label: string;
  stringNames: string[]; // top (highest) to bottom (lowest)
  midiHighToLow: number[];
}

export const FRETBOARD_TUNINGS: FretboardTuningDef[] = [
  { id: 'guitar-std', label: 'Guitar 6-Str Standard (EADGBE)', stringNames: ['e', 'B', 'G', 'D', 'A', 'E'], midiHighToLow: [64, 59, 55, 50, 45, 40] },
  { id: 'guitar-dropd', label: 'Guitar Drop D (DADGBE)', stringNames: ['e', 'B', 'G', 'D', 'A', 'D'], midiHighToLow: [64, 59, 55, 50, 45, 38] },
  { id: 'guitar-dadgad', label: 'Guitar DADGAD', stringNames: ['d', 'A', 'G', 'D', 'A', 'D'], midiHighToLow: [62, 57, 55, 50, 45, 38] },
  { id: 'guitar-openg', label: 'Guitar Open G (DGDGBD)', stringNames: ['d', 'B', 'G', 'D', 'G', 'D'], midiHighToLow: [62, 59, 55, 50, 43, 38] },
  { id: 'guitar-7', label: 'Guitar 7-String (BEADGBE)', stringNames: ['e', 'B', 'G', 'D', 'A', 'E', 'B'], midiHighToLow: [64, 59, 55, 50, 45, 40, 35] },
  { id: 'bass-4', label: 'Bass 4-String (EADG)', stringNames: ['G', 'D', 'A', 'E'], midiHighToLow: [43, 38, 33, 28] },
  { id: 'bass-5', label: 'Bass 5-String (BEADG)', stringNames: ['G', 'D', 'A', 'E', 'B'], midiHighToLow: [43, 38, 33, 28, 23] },
  { id: 'ukulele', label: 'Ukulele (GCEA)', stringNames: ['A', 'E', 'C', 'G'], midiHighToLow: [69, 64, 60, 67] },
  { id: 'mandolin', label: 'Mandolin (GDAE)', stringNames: ['E', 'A', 'D', 'G'], midiHighToLow: [76, 69, 62, 55] },
];

export type ScaleBoxFilter = 'all' | 'box1' | 'box2' | 'box3' | 'box4' | 'box5';

export function getFretboardScalePositions(
  rootPc: number,
  scaleKey: string,
  maxFrets = 15,
  tuningHighToLow: number[] = STANDARD_GUITAR_HIGH_TO_LOW,
  preferFlats = false,
  boxFilter: ScaleBoxFilter = 'all'
): FretPosition[] {
  const def = SCALE_DEFINITIONS[scaleKey] ?? SCALE_DEFINITIONS.Major;
  const root = mod12(rootPc);
  const intervalMap = new Map<number, string>();
  def.intervals.forEach(iv => {
    intervalMap.set(mod12(root + iv), INTERVAL_LABELS[iv] ?? String(iv));
  });

  // Compute CAGED-style 4-fret window anchored from lowest-string root
  let minFret = 0;
  let maxBoxFret = maxFrets;
  if (boxFilter !== 'all') {
    const lowestOpen = tuningHighToLow[tuningHighToLow.length - 1];
    const baseRootFret = mod12(root - lowestOpen);
    const boxIndex = Number(boxFilter.replace('box', '')) - 1; // 0..4
    const offsets = [0, 2, 5, 7, 10];
    const start = (baseRootFret + offsets[boxIndex]) % 12;
    minFret = start;
    maxBoxFret = Math.min(maxFrets, start + 4);
  }

  const positions: FretPosition[] = [];
  tuningHighToLow.forEach((openMidi, stringIndex) => {
    for (let fret = minFret; fret <= maxBoxFret; fret++) {
      const pc = mod12(openMidi + fret);
      const intervalLabel = intervalMap.get(pc);
      if (intervalLabel) {
        positions.push({
          stringIndex,
          fret,
          pitchClass: pc,
          noteName: pitchClassToName(pc, preferFlats),
          intervalLabel,
          isRoot: pc === root,
        });
      }
    }
  });
  return positions;
}
