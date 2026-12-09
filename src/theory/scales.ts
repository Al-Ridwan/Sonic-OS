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

export function getFretboardScalePositions(
  rootPc: number,
  scaleKey: string,
  maxFrets = 15,
  tuningHighToLow: number[] = STANDARD_GUITAR_HIGH_TO_LOW,
  preferFlats = false
): FretPosition[] {
  const def = SCALE_DEFINITIONS[scaleKey] ?? SCALE_DEFINITIONS.Major;
  const root = mod12(rootPc);
  const intervalMap = new Map<number, string>();
  def.intervals.forEach(iv => {
    intervalMap.set(mod12(root + iv), INTERVAL_LABELS[iv] ?? String(iv));
  });

  const positions: FretPosition[] = [];
  tuningHighToLow.forEach((openMidi, stringIndex) => {
    for (let fret = 0; fret <= maxFrets; fret++) {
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
