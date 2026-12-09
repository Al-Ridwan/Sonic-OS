export const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const INTERVAL_LABELS: Record<number, string> = {
  0: '1',
  1: 'b2',
  2: '2',
  3: 'b3',
  4: '3',
  5: '4',
  6: 'b5',
  7: '5',
  8: '#5',
  9: '6',
  10: 'b7',
  11: '7',
  12: '8',
  13: 'b9',
  14: '9',
  15: '#9',
  17: '11',
  18: '#11',
  20: 'b13',
  21: '13',
};

const NOTE_MAP: Record<string, number> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function normalizePitchClass(note: string): number {
  const cleaned = note.trim().replace('♯', '#').replace('♭', 'b');
  if (!cleaned) return -1;
  const formatted = cleaned[0].toUpperCase() + cleaned.slice(1);
  return Object.prototype.hasOwnProperty.call(NOTE_MAP, formatted) ? NOTE_MAP[formatted] : -1;
}

export function pitchClassToName(pc: number, preferFlats = false): string {
  const idx = mod12(pc);
  return preferFlats ? FLAT_NOTES[idx] : SHARP_NOTES[idx];
}

export function midiToFreq(midi: number, a4Hz = 440): number {
  return a4Hz * Math.pow(2, (midi - 69) / 12);
}

export interface NoteInfo {
  note: string;
  octave: number;
  midi: number;
  cents: number;
  exactFreq: number;
}

export function freqToNoteInfo(freq: number, a4Hz = 440, preferFlats = false): NoteInfo {
  const exactMidi = 69 + 12 * Math.log2(freq / a4Hz);
  const midi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - midi) * 1000) / 10;
  const note = pitchClassToName(midi, preferFlats);
  const octave = Math.floor(midi / 12) - 1;
  const exactFreq = midiToFreq(midi, a4Hz);
  return { note, octave, midi, cents, exactFreq };
}

// Flat major keys: F(5), Bb(10), Eb(3), Ab(8), Db(1), Gb(6)
// Flat minor keys: Dm(2), Gm(7), Cm(0), Fm(5), Bbm(10), Ebm(3)
const FLAT_MAJOR_ROOTS = new Set([5, 10, 3, 8, 1, 6]);
const FLAT_MINOR_ROOTS = new Set([2, 7, 0, 5, 10, 3]);

export function shouldUseFlatsForKey(rootPc: number, isMinor = false): boolean {
  const pc = mod12(rootPc);
  return isMinor ? FLAT_MINOR_ROOTS.has(pc) : FLAT_MAJOR_ROOTS.has(pc);
}
