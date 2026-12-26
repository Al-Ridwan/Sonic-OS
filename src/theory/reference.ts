import { mod12, pitchClassToName, shouldUseFlatsForKey } from './notes';

export interface IntervalRef {
  semitones: number;
  short: string;
  name: string;
  cue: string;
}

export const INTERVAL_REFERENCE: IntervalRef[] = [
  { semitones: 1, short: 'm2', name: 'Minor 2nd', cue: 'Jaws Theme' },
  { semitones: 2, short: 'M2', name: 'Major 2nd', cue: 'Happy Birthday' },
  { semitones: 3, short: 'm3', name: 'Minor 3rd', cue: 'Greensleeves / Smoke on the Water' },
  { semitones: 4, short: 'M3', name: 'Major 3rd', cue: 'Oh When the Saints' },
  { semitones: 5, short: 'P4', name: 'Perfect 4th', cue: 'Here Comes the Bride' },
  { semitones: 6, short: 'TT', name: 'Tritone (b5/#4)', cue: 'The Simpsons' },
  { semitones: 7, short: 'P5', name: 'Perfect 5th', cue: 'Star Wars Theme' },
  { semitones: 8, short: 'm6', name: 'Minor 6th', cue: 'The Entertainer' },
  { semitones: 9, short: 'M6', name: 'Major 6th', cue: 'My Bonnie Lies Over the Ocean' },
  { semitones: 10, short: 'm7', name: 'Minor 7th', cue: 'Star Trek Theme' },
  { semitones: 11, short: 'M7', name: 'Major 7th', cue: 'Take On Me' },
  { semitones: 12, short: 'P8', name: 'Octave', cue: 'Somewhere Over the Rainbow' },
];

export interface ProgressionTemplate {
  id: string;
  name: string;
  genre: string;
  roman: string;
  degrees: { semi: number; suffix: string }[];
}

export const COMMON_PROGRESSIONS: ProgressionTemplate[] = [
  {
    id: 'pop-axis',
    name: 'Axis Pop Anthem',
    genre: 'Pop / Rock',
    roman: 'I – V – vi – IV',
    degrees: [{ semi: 0, suffix: '' }, { semi: 7, suffix: '' }, { semi: 9, suffix: 'm' }, { semi: 5, suffix: '' }],
  },
  {
    id: 'jazz-251',
    name: 'Classic Jazz Turnaround',
    genre: 'Jazz',
    roman: 'ii7 – V7 – Imaj7',
    degrees: [{ semi: 2, suffix: 'm7' }, { semi: 7, suffix: '7' }, { semi: 0, suffix: 'maj7' }, { semi: 0, suffix: 'maj7' }],
  },
  {
    id: 'blues-12',
    name: '12-Bar Blues (Core)',
    genre: 'Blues',
    roman: 'I7 – IV7 – I7 – V7 – IV7 – I7',
    degrees: [{ semi: 0, suffix: '7' }, { semi: 5, suffix: '7' }, { semi: 0, suffix: '7' }, { semi: 7, suffix: '7' }, { semi: 5, suffix: '7' }, { semi: 0, suffix: '7' }],
  },
  {
    id: 'minor-epic',
    name: 'Epic Minor Rock',
    genre: 'Rock / Cinematic',
    roman: 'i – VI – III – VII',
    degrees: [{ semi: 0, suffix: 'm' }, { semi: 8, suffix: '' }, { semi: 3, suffix: '' }, { semi: 10, suffix: '' }],
  },
  {
    id: 'fifties',
    name: '50s Doo-Wop',
    genre: 'Classic / Soul',
    roman: 'I – vi – IV – V',
    degrees: [{ semi: 0, suffix: '' }, { semi: 9, suffix: 'm' }, { semi: 5, suffix: '' }, { semi: 7, suffix: '' }],
  },
  {
    id: 'andalusian',
    name: 'Andalusian Cadence',
    genre: 'Flamenco / Prog',
    roman: 'i – VII – VI – V',
    degrees: [{ semi: 0, suffix: 'm' }, { semi: 10, suffix: '' }, { semi: 8, suffix: '' }, { semi: 7, suffix: '' }],
  },
  {
    id: 'canon',
    name: 'Pachelbel Canon Sequence',
    genre: 'Classical / Pop',
    roman: 'I – V – vi – iii – IV – I – IV – V',
    degrees: [
      { semi: 0, suffix: '' }, { semi: 7, suffix: '' }, { semi: 9, suffix: 'm' }, { semi: 4, suffix: 'm' },
      { semi: 5, suffix: '' }, { semi: 0, suffix: '' }, { semi: 5, suffix: '' }, { semi: 7, suffix: '' },
    ],
  },
  {
    id: 'royal-road',
    name: 'Royal Road (J-Pop / Anime)',
    genre: 'J-Pop / Emotional',
    roman: 'IVmaj7 – V7 – iii7 – vi7',
    degrees: [{ semi: 5, suffix: 'maj7' }, { semi: 7, suffix: '7' }, { semi: 4, suffix: 'm7' }, { semi: 9, suffix: 'm7' }],
  },
  {
    id: 'neosoul-9',
    name: 'Neo-Soul 9th Progression',
    genre: 'Neo-Soul / R&B',
    roman: 'ii9 – V13 – Imaj9 – VI7#9',
    degrees: [{ semi: 2, suffix: 'm9' }, { semi: 7, suffix: '13' }, { semi: 0, suffix: 'maj9' }, { semi: 9, suffix: '7#9' }],
  },
  {
    id: 'dorian-vamp',
    name: 'Santana / Funk Dorian Vamp',
    genre: 'Funk / Latin Rock',
    roman: 'i7 – IV9',
    degrees: [{ semi: 0, suffix: 'm7' }, { semi: 5, suffix: '9' }, { semi: 0, suffix: 'm7' }, { semi: 5, suffix: '9' }],
  },
  {
    id: 'bossa-turn',
    name: 'Bossa Nova Cafe Turnaround',
    genre: 'Bossa Nova / Jazz',
    roman: 'Imaj7 – II7 – ii7 – V7',
    degrees: [{ semi: 0, suffix: 'maj7' }, { semi: 2, suffix: '7' }, { semi: 2, suffix: 'm7' }, { semi: 7, suffix: '7' }],
  },
  {
    id: 'gospel-walk',
    name: 'Gospel Chromatic Walk',
    genre: 'Gospel / Soul',
    roman: 'I – I7 – IV – iv',
    degrees: [{ semi: 0, suffix: '' }, { semi: 0, suffix: '7' }, { semi: 5, suffix: '' }, { semi: 5, suffix: 'm' }],
  },
];

export function realizeProgression(template: ProgressionTemplate, rootPc: number): string[] {
  const isMinor = /^i(?![iv])/.test(template.roman);
  const flats = shouldUseFlatsForKey(rootPc, isMinor);
  return template.degrees.map(d => pitchClassToName(mod12(rootPc + d.semi), flats) + d.suffix);
}

export interface ModeGuideItem {
  scaleKey: string;
  name: string;
  degree: string;
  formula: string;
  mood: string;
}

export const MODES_GUIDE: ModeGuideItem[] = [
  { scaleKey: 'Major', name: 'Ionian (Major)', degree: '1st', formula: '1 2 3 4 5 6 7', mood: 'Bright, happy, stable' },
  { scaleKey: 'Dorian', name: 'Dorian', degree: '2nd', formula: '1 2 b3 4 5 6 b7', mood: 'Groovy, soulful minor (natural 6)' },
  { scaleKey: 'Phrygian', name: 'Phrygian', degree: '3rd', formula: '1 b2 b3 4 5 b6 b7', mood: 'Dark, flamenco, exotic (b2)' },
  { scaleKey: 'Lydian', name: 'Lydian', degree: '4th', formula: '1 2 3 #4 5 6 7', mood: 'Dreamy, floating, sci-fi (#4)' },
  { scaleKey: 'Mixolydian', name: 'Mixolydian', degree: '5th', formula: '1 2 3 4 5 6 b7', mood: 'Bluesy rock major (b7)' },
  { scaleKey: 'Natural Minor', name: 'Aeolian (Minor)', degree: '6th', formula: '1 2 b3 4 5 b6 b7', mood: 'Classic sad, reflective minor' },
  { scaleKey: 'Locrian', name: 'Locrian', degree: '7th', formula: '1 b2 b3 4 b5 b6 b7', mood: 'Tense, half-diminished (b2, b5)' },
];
