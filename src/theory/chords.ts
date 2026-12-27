import { mod12, normalizePitchClass, pitchClassToName } from './notes';

export type ChordCategory = 'Triads & Power' | '6th & Add' | '7th' | 'Extended & Altered';

export const CHORD_CATEGORIES: ChordCategory[] = [
  'Triads & Power',
  '6th & Add',
  '7th',
  'Extended & Altered',
];

export interface ChordQualityDef {
  id: string;
  label: string;
  suffix: string;
  aliases: string[];
  category: ChordCategory;
  intervals: number[];
  formula: string;
}

export const CHORD_QUALITIES: ChordQualityDef[] = [
  // Triads & Power (7)
  { id: 'Major', label: 'Major', suffix: '', aliases: ['', 'maj', 'M'], category: 'Triads & Power', intervals: [0, 4, 7], formula: '1 - 3 - 5' },
  { id: 'Minor', label: 'Minor', suffix: 'm', aliases: ['m', 'min', '-'], category: 'Triads & Power', intervals: [0, 3, 7], formula: '1 - b3 - 5' },
  { id: '5', label: 'Power (5)', suffix: '5', aliases: ['5'], category: 'Triads & Power', intervals: [0, 7], formula: '1 - 5' },
  { id: 'dim', label: 'Diminished', suffix: 'dim', aliases: ['dim', '°'], category: 'Triads & Power', intervals: [0, 3, 6], formula: '1 - b3 - b5' },
  { id: 'aug', label: 'Augmented', suffix: 'aug', aliases: ['aug', '+'], category: 'Triads & Power', intervals: [0, 4, 8], formula: '1 - 3 - #5' },
  { id: 'sus2', label: 'Sus2', suffix: 'sus2', aliases: ['sus2'], category: 'Triads & Power', intervals: [0, 2, 7], formula: '1 - 2 - 5' },
  { id: 'sus4', label: 'Sus4', suffix: 'sus4', aliases: ['sus4', 'sus'], category: 'Triads & Power', intervals: [0, 5, 7], formula: '1 - 4 - 5' },

  // 6th & Add (7)
  { id: '6', label: 'Major 6', suffix: '6', aliases: ['6', 'maj6'], category: '6th & Add', intervals: [0, 4, 7, 9], formula: '1 - 3 - 5 - 6' },
  { id: 'm6', label: 'Minor 6', suffix: 'm6', aliases: ['m6', 'min6'], category: '6th & Add', intervals: [0, 3, 7, 9], formula: '1 - b3 - 5 - 6' },
  { id: '6/9', label: '6/9', suffix: '6/9', aliases: ['6/9', '69'], category: '6th & Add', intervals: [0, 4, 7, 9, 14], formula: '1 - 3 - 5 - 6 - 9' },
  { id: 'm6/9', label: 'Minor 6/9', suffix: 'm6/9', aliases: ['m6/9'], category: '6th & Add', intervals: [0, 3, 7, 9, 14], formula: '1 - b3 - 5 - 6 - 9' },
  { id: 'add9', label: 'Major add9', suffix: 'add9', aliases: ['add9', 'add2'], category: '6th & Add', intervals: [0, 4, 7, 14], formula: '1 - 3 - 5 - 9' },
  { id: 'madd9', label: 'Minor add9', suffix: 'madd9', aliases: ['madd9', 'm(add9)', 'minadd9'], category: '6th & Add', intervals: [0, 3, 7, 14], formula: '1 - b3 - 5 - 9' },
  { id: 'add11', label: 'Major add11', suffix: 'add11', aliases: ['add11', 'add4'], category: '6th & Add', intervals: [0, 4, 7, 17], formula: '1 - 3 - 5 - 11' },

  // 7th (12)
  { id: '7', label: 'Dominant 7', suffix: '7', aliases: ['7', 'dom7'], category: '7th', intervals: [0, 4, 7, 10], formula: '1 - 3 - 5 - b7' },
  { id: 'maj7', label: 'Major 7', suffix: 'maj7', aliases: ['maj7', 'M7', 'Δ7'], category: '7th', intervals: [0, 4, 7, 11], formula: '1 - 3 - 5 - 7' },
  { id: 'm7', label: 'Minor 7', suffix: 'm7', aliases: ['m7', 'min7', '-7'], category: '7th', intervals: [0, 3, 7, 10], formula: '1 - b3 - 5 - b7' },
  { id: 'mMaj7', label: 'Minor Maj7', suffix: 'mMaj7', aliases: ['mMaj7', 'm(maj7)', 'minmaj7'], category: '7th', intervals: [0, 3, 7, 11], formula: '1 - b3 - 5 - 7' },
  { id: 'dim7', label: 'Diminished 7', suffix: 'dim7', aliases: ['dim7', '°7'], category: '7th', intervals: [0, 3, 6, 9], formula: '1 - b3 - b5 - bb7' },
  { id: 'm7b5', label: 'Half-Dim (m7b5)', suffix: 'm7b5', aliases: ['m7b5', 'ø7', 'ø', 'min7b5'], category: '7th', intervals: [0, 3, 6, 10], formula: '1 - b3 - b5 - b7' },
  { id: '7sus4', label: '7sus4', suffix: '7sus4', aliases: ['7sus4', '7sus'], category: '7th', intervals: [0, 5, 7, 10], formula: '1 - 4 - 5 - b7' },
  { id: '7sus2', label: '7sus2', suffix: '7sus2', aliases: ['7sus2'], category: '7th', intervals: [0, 2, 7, 10], formula: '1 - 2 - 5 - b7' },
  { id: 'aug7', label: 'Aug 7', suffix: 'aug7', aliases: ['aug7', '+7', '7#5'], category: '7th', intervals: [0, 4, 8, 10], formula: '1 - 3 - #5 - b7' },
  { id: 'augMaj7', label: 'Aug Maj7', suffix: 'augMaj7', aliases: ['augMaj7', 'maj7#5', '+maj7'], category: '7th', intervals: [0, 4, 8, 11], formula: '1 - 3 - #5 - 7' },
  { id: '7b5', label: '7b5', suffix: '7b5', aliases: ['7b5'], category: '7th', intervals: [0, 4, 6, 10], formula: '1 - 3 - b5 - b7' },
  { id: 'maj7#11', label: 'Maj7#11', suffix: 'maj7#11', aliases: ['maj7#11'], category: '7th', intervals: [0, 4, 7, 11, 18], formula: '1 - 3 - 5 - 7 - #11' },

  // Extended & Altered (14)
  { id: '9', label: 'Dominant 9', suffix: '9', aliases: ['9'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 14], formula: '1 - 3 - 5 - b7 - 9' },
  { id: 'maj9', label: 'Major 9', suffix: 'maj9', aliases: ['maj9', 'M9'], category: 'Extended & Altered', intervals: [0, 4, 7, 11, 14], formula: '1 - 3 - 5 - 7 - 9' },
  { id: 'm9', label: 'Minor 9', suffix: 'm9', aliases: ['m9', 'min9'], category: 'Extended & Altered', intervals: [0, 3, 7, 10, 14], formula: '1 - b3 - 5 - b7 - 9' },
  { id: '9sus4', label: '9sus4', suffix: '9sus4', aliases: ['9sus4'], category: 'Extended & Altered', intervals: [0, 5, 7, 10, 14], formula: '1 - 4 - 5 - b7 - 9' },
  { id: '7b9', label: '7b9', suffix: '7b9', aliases: ['7b9'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 13], formula: '1 - 3 - 5 - b7 - b9' },
  { id: '7#9', label: '7#9 (Hendrix)', suffix: '7#9', aliases: ['7#9'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 15], formula: '1 - 3 - 5 - b7 - #9' },
  { id: '7#11', label: '7#11', suffix: '7#11', aliases: ['7#11'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 18], formula: '1 - 3 - 5 - b7 - #11' },
  { id: '7b13', label: '7b13', suffix: '7b13', aliases: ['7b13'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 20], formula: '1 - 3 - 5 - b7 - b13' },
  { id: '11', label: 'Dominant 11', suffix: '11', aliases: ['11'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 14, 17], formula: '1 - 3 - 5 - b7 - 9 - 11' },
  { id: 'maj11', label: 'Major 11', suffix: 'maj11', aliases: ['maj11'], category: 'Extended & Altered', intervals: [0, 4, 7, 11, 14, 17], formula: '1 - 3 - 5 - 7 - 9 - 11' },
  { id: 'm11', label: 'Minor 11', suffix: 'm11', aliases: ['m11', 'min11'], category: 'Extended & Altered', intervals: [0, 3, 7, 10, 14, 17], formula: '1 - b3 - 5 - b7 - 9 - 11' },
  { id: '13', label: 'Dominant 13', suffix: '13', aliases: ['13'], category: 'Extended & Altered', intervals: [0, 4, 7, 10, 14, 21], formula: '1 - 3 - 5 - b7 - 9 - 13' },
  { id: 'maj13', label: 'Major 13', suffix: 'maj13', aliases: ['maj13'], category: 'Extended & Altered', intervals: [0, 4, 7, 11, 14, 21], formula: '1 - 3 - 5 - 7 - 9 - 13' },
  { id: 'm13', label: 'Minor 13', suffix: 'm13', aliases: ['m13', 'min13'], category: 'Extended & Altered', intervals: [0, 3, 7, 10, 14, 21], formula: '1 - b3 - 5 - b7 - 9 - 13' },
];

export function getQualityDef(qualityId: string): ChordQualityDef {
  return CHORD_QUALITIES.find(q => q.id === qualityId) ?? CHORD_QUALITIES[0];
}

export interface ChordData {
  rootPc: number;
  qualityId: string;
  symbol: string;
  label: string;
  intervals: number[];
  pitchClasses: number[];
  noteNames: string[];
  formula: string;
  midiNotes: number[];
}

export function getChordData(rootPc: number, qualityId: string, preferFlats = false): ChordData {
  const root = mod12(rootPc);
  const def = getQualityDef(qualityId);
  const pitchClasses = Array.from(new Set(def.intervals.map(iv => mod12(root + iv))));
  const noteNames = def.intervals.map(iv => pitchClassToName(root + iv, preferFlats));
  const uniqueNoteNames = Array.from(new Set(noteNames));
  const baseMidi = 48 + root;
  const midiNotes = def.intervals.map(iv => baseMidi + iv);
  return {
    rootPc: root,
    qualityId: def.id,
    symbol: pitchClassToName(root, preferFlats) + def.suffix,
    label: `${pitchClassToName(root, preferFlats)} ${def.label}`,
    intervals: def.intervals,
    pitchClasses,
    noteNames: uniqueNoteNames,
    formula: def.formula,
    midiNotes,
  };
}

export interface ParsedChord {
  rootPc: number;
  qualityId: string;
  bassPc?: number;
}

export function parseChordSymbol(symbol: string): ParsedChord | null {
  const trimmed = symbol.trim();
  if (!trimmed) return null;

  let main = trimmed;
  let bassPc: number | undefined;
  const lastSlash = trimmed.lastIndexOf('/');
  if (lastSlash > 0) {
    const candidateBass = trimmed.slice(lastSlash + 1);
    const parsedBass = normalizePitchClass(candidateBass);
    if (parsedBass !== -1) {
      main = trimmed.slice(0, lastSlash);
      bassPc = parsedBass;
    } else if (!/^\d+$/.test(candidateBass)) {
      // Invalid non-numeric slash suffix (e.g. C/Z)
      return null;
    }
  }

  const m = main.match(/^([A-Ga-g][#b♯♭]?)(.*)$/);
  if (!m) return null;
  const rootPc = normalizePitchClass(m[1]);
  if (rootPc === -1) return null;

  const suffix = m[2];
  const normalizedSuffix = suffix.replace(/^Maj/, 'maj');
  for (const q of CHORD_QUALITIES) {
    if (
      q.suffix === suffix ||
      q.aliases.includes(suffix) ||
      (normalizedSuffix !== suffix && (q.suffix === normalizedSuffix || q.aliases.includes(normalizedSuffix)))
    ) {
      return bassPc !== undefined ? { rootPc, qualityId: q.id, bassPc } : { rootPc, qualityId: q.id };
    }
  }
  return null;
}

export interface GuitarVoicing {
  frets: number[]; // length 6, low E (0) to high E (5); -1 = muted, 0 = open
  baseFret: number;
  label: string;
  barreFret?: number;
  midiNotes: number[];
}

// Low E to High E
export const GUITAR_OPEN_MIDI = [40, 45, 50, 55, 59, 64];

const CURATED_OPEN_VOICINGS: Record<string, number[]> = {
  '0:Major': [-1, 3, 2, 0, 1, 0],
  '0:Minor': [-1, 3, 5, 5, 4, 3],
  '0:add9': [-1, 3, 2, 0, 3, 0],
  '0:maj7': [-1, 3, 2, 0, 0, 0],
  '0:7': [-1, 3, 2, 3, 1, 0],
  '2:Major': [-1, -1, 0, 2, 3, 2],
  '2:Minor': [-1, -1, 0, 2, 3, 1],
  '2:7': [-1, -1, 0, 2, 1, 2],
  '2:maj7': [-1, -1, 0, 2, 2, 2],
  '2:m7': [-1, -1, 0, 2, 1, 1],
  '2:sus2': [-1, -1, 0, 2, 3, 0],
  '2:sus4': [-1, -1, 0, 2, 3, 3],
  '2:add9': [-1, 5, 4, 2, 3, 0],
  '4:Major': [0, 2, 2, 1, 0, 0],
  '4:Minor': [0, 2, 2, 0, 0, 0],
  '4:7': [0, 2, 0, 1, 0, 0],
  '4:m7': [0, 2, 0, 0, 0, 0],
  '4:add9': [0, 2, 4, 1, 0, 0],
  '5:Major': [1, 3, 3, 2, 1, 1],
  '5:maj7': [-1, -1, 3, 2, 1, 0],
  '7:Major': [3, 2, 0, 0, 0, 3],
  '7:7': [3, 2, 0, 0, 0, 1],
  '7:add9': [3, 0, 0, 2, 0, 3],
  '9:Major': [-1, 0, 2, 2, 2, 0],
  '9:Minor': [-1, 0, 2, 2, 1, 0],
  '9:7': [-1, 0, 2, 0, 2, 0],
  '9:m7': [-1, 0, 2, 0, 1, 0],
  '9:maj7': [-1, 0, 2, 1, 2, 0],
  '9:sus2': [-1, 0, 2, 2, 0, 0],
  '9:sus4': [-1, 0, 2, 2, 3, 0],
  '9:add9': [-1, 0, 2, 4, 2, 0],
  '11:Minor': [-1, 2, 4, 4, 3, 2],
  '11:7': [-1, 2, 1, 2, 0, 2],
  // Authentic tight 3-string rock power chords (root + 5th + octave)
  '0:5': [-1, 3, 5, 5, -1, -1], // C5
  '2:5': [-1, -1, 0, 2, 3, -1], // D5
  '4:5': [0, 2, 2, -1, -1, -1], // E5
  '5:5': [1, 3, 3, -1, -1, -1], // F5
  '7:5': [3, 5, 5, -1, -1, -1], // G5
  '9:5': [-1, 0, 2, 2, -1, -1], // A5
};

function buildVoicingObject(frets: number[], label: string): GuitarVoicing {
  const fretted = frets.filter(f => f > 0);
  const minFret = fretted.length > 0 ? Math.min(...fretted) : 1;
  const maxFret = fretted.length > 0 ? Math.max(...fretted) : 1;
  const baseFret = maxFret <= 4 ? 1 : minFret;
  const countAtMin = fretted.filter(f => f === minFret).length;
  const barreFret = minFret >= 1 && countAtMin >= 3 ? minFret : undefined;
  const midiNotes = frets
    .map((f, s) => (f >= 0 ? GUITAR_OPEN_MIDI[s] + f : -1))
    .filter(m => m >= 0);
  return { frets, baseFret, label, barreFret, midiNotes };
}

function generateWindowVoicing(
  rootPc: number,
  pitchClasses: number[],
  windowStart: number,
  allowOpen: boolean
): number[] | null {
  const pcSet = new Set(pitchClasses);
  const windowEnd = windowStart + 3; // guarantees span <= 3 (well within <= 4)
  const frets: number[] = [-1, -1, -1, -1, -1, -1];
  const usedPcs = new Set<number>();

  // First try to anchor root on one of the bass strings (0, 1, 2)
  let rootString = -1;
  for (let s = 0; s <= 2; s++) {
    if (allowOpen && mod12(GUITAR_OPEN_MIDI[s]) === rootPc) {
      frets[s] = 0;
      rootString = s;
      usedPcs.add(rootPc);
      break;
    }
    for (let f = windowStart; f <= windowEnd; f++) {
      if (mod12(GUITAR_OPEN_MIDI[s] + f) === rootPc) {
        frets[s] = f;
        rootString = s;
        usedPcs.add(rootPc);
        break;
      }
    }
    if (rootString !== -1) break;
  }

  const startString = rootString === -1 ? 0 : rootString;
  for (let s = startString; s < 6; s++) {
    if (frets[s] !== -1) continue;
    const candidates: { fret: number; pc: number; isNew: boolean }[] = [];
    if (allowOpen) {
      const openPc = mod12(GUITAR_OPEN_MIDI[s]);
      if (pcSet.has(openPc)) candidates.push({ fret: 0, pc: openPc, isNew: !usedPcs.has(openPc) });
    }
    for (let f = windowStart; f <= windowEnd; f++) {
      const pc = mod12(GUITAR_OPEN_MIDI[s] + f);
      if (pcSet.has(pc)) candidates.push({ fret: f, pc, isNew: !usedPcs.has(pc) });
    }
    if (candidates.length > 0) {
      // Prefer uncovered chord tones first
      candidates.sort((a, b) => Number(b.isNew) - Number(a.isNew) || a.fret - b.fret);
      frets[s] = candidates[0].fret;
      usedPcs.add(candidates[0].pc);
    }
  }

  const activeCount = frets.filter(f => f >= 0).length;
  if (activeCount < 2) return null;
  if (!usedPcs.has(rootPc) && pitchClasses.length > 0) return null;
  return frets;
}

export function getGuitarVoicings(rootPc: number, qualityId: string): GuitarVoicing[] {
  const root = mod12(rootPc);
  const def = getQualityDef(qualityId);
  const pitchClasses = Array.from(new Set(def.intervals.map(iv => mod12(root + iv))));
  const results: GuitarVoicing[] = [];
  const seen = new Set<string>();

  const pushIfUnique = (frets: number[] | null, label: string) => {
    if (!frets) return;
    const key = frets.join(',');
    if (seen.has(key)) return;
    const fretted = frets.filter(f => f > 0);
    if (fretted.length > 0 && Math.max(...fretted) - Math.min(...fretted) > 4) return;
    seen.add(key);
    results.push(buildVoicingObject(frets, label));
  };

  const curated = CURATED_OPEN_VOICINGS[`${root}:${def.id}`];
  if (curated) pushIfUnique(curated, 'Open / Standard');

  // Scan playable neck windows
  const windows = [
    { start: 1, open: true, label: 'Low Position' },
    { start: 3, open: false, label: 'Mid Neck' },
    { start: 5, open: false, label: '5th Fret' },
    { start: 7, open: false, label: '7th Fret' },
    { start: 9, open: false, label: 'High Neck' },
    { start: 2, open: false, label: '2nd Position' },
    { start: 4, open: false, label: '4th Position' },
    { start: 8, open: false, label: '8th Position' },
  ];

  for (const w of windows) {
    if (results.length >= 5) break;
    const frets = generateWindowVoicing(root, pitchClasses, w.start, w.open);
    pushIfUnique(frets, w.label);
  }

  // Fallback guarantee: at least 3 voicings even for dense/rare voicings
  for (let start = 1; start <= 11 && results.length < 3; start++) {
    const frets = generateWindowVoicing(root, pitchClasses, start, start === 1);
    pushIfUnique(frets, `Position ${start}`);
  }

  return results;
}

export interface PianoVoicing {
  label: string;
  midiNotes: number[];
  pitchClasses: number[];
}

export function getPianoInversions(rootPc: number, qualityId: string): PianoVoicing[] {
  const root = mod12(rootPc);
  const def = getQualityDef(qualityId);
  const baseMidi = 48 + root;
  // Use unique pitch classes ordered from root for clean inversions
  const rawMidis = def.intervals.map(iv => baseMidi + iv);
  const invCount = Math.min(rawMidis.length, 4);
  const names = ['Root Position', '1st Inversion', '2nd Inversion', '3rd Inversion'];
  const inversions: PianoVoicing[] = [];

  for (let inv = 0; inv < invCount; inv++) {
    const notes = rawMidis.map((m, idx) => (idx < inv ? m + 12 : m)).sort((a, b) => a - b);
    // Keep within comfortable 2-octave display range
    const shift = notes[notes.length - 1] > 76 ? -12 : 0;
    const finalNotes = notes.map(n => n + shift);
    inversions.push({
      label: names[inv],
      midiNotes: finalNotes,
      pitchClasses: Array.from(new Set(finalNotes.map(mod12))),
    });
  }
  return inversions;
}

export interface IdentifiedChord {
  symbol: string;
  rootPc: number;
  qualityId: string;
  bassPc?: number;
  score: number;
  formula: string;
}

export function identifyChords(
  pitchClasses: number[],
  bassPc?: number,
  preferFlats = false
): IdentifiedChord[] {
  const inputSet = new Set(pitchClasses.map(mod12));
  if (inputSet.size < 2) return [];

  const matches: IdentifiedChord[] = [];
  for (let root = 0; root < 12; root++) {
    if (!inputSet.has(root)) continue;
    for (const q of CHORD_QUALITIES) {
      const chordPcs = new Set(q.intervals.map(iv => mod12(root + iv)));
      const fifthPc = mod12(root + 7);

      // Exact match
      let isExact = chordPcs.size === inputSet.size;
      if (isExact) {
        for (const pc of chordPcs) {
          if (!inputSet.has(pc)) {
            isExact = false;
            break;
          }
        }
      }

      // Fuzzy match: allow omitted perfect 5th on 4+ note chords (super common on guitar!)
      let isOmittedFifth = false;
      if (!isExact && chordPcs.size >= 4 && chordPcs.has(fifthPc) && !inputSet.has(fifthPc)) {
        const withoutFifth = new Set(chordPcs);
        withoutFifth.delete(fifthPc);
        if (withoutFifth.size === inputSet.size) {
          isOmittedFifth = true;
          for (const pc of withoutFifth) {
            if (!inputSet.has(pc)) {
              isOmittedFifth = false;
              break;
            }
          }
        }
      }

      if (!isExact && !isOmittedFifth) continue;

      const isRootInBass = bassPc === undefined || mod12(bassPc) === root;
      const rootName = pitchClassToName(root, preferFlats);
      const slash = !isRootInBass && bassPc !== undefined ? `/${pitchClassToName(bassPc, preferFlats)}` : '';
      const simplicityBonus =
        q.category === 'Triads & Power'
          ? 25
          : q.category === '6th & Add'
            ? 18
            : q.category === '7th'
              ? 15
              : 10;
      const bassBonus = isRootInBass ? 40 : 10;
      const exactBonus = isExact ? 30 : 0;
      matches.push({
        symbol: `${rootName}${q.suffix}${slash}`,
        rootPc: root,
        qualityId: q.id,
        bassPc: !isRootInBass ? bassPc : undefined,
        score: bassBonus + simplicityBonus + exactBonus,
        formula: isOmittedFifth ? `${q.formula} (no 5)` : q.formula,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 8);
}

export interface ChordSubstitution {
  symbol: string;
  rootPc: number;
  qualityId: string;
  reason: string;
}

export function getChordSubstitutions(
  rootPc: number,
  qualityId: string,
  preferFlats = false
): ChordSubstitution[] {
  const r = mod12(rootPc);
  const subs: ChordSubstitution[] = [];
  const name = (pc: number) => pitchClassToName(pc, preferFlats);

  if (qualityId === 'Major' || qualityId === 'maj7') {
    subs.push({ symbol: `${name(r)}add9`, rootPc: r, qualityId: 'add9', reason: 'Lush color upgrade' });
    subs.push({ symbol: `${name(r)}maj7`, rootPc: r, qualityId: 'maj7', reason: 'Dreamy 7th extension' });
    subs.push({ symbol: `${name(r + 9)}m7`, rootPc: mod12(r + 9), qualityId: 'm7', reason: 'Relative minor sub' });
    subs.push({ symbol: `${name(r + 4)}m7`, rootPc: mod12(r + 4), qualityId: 'm7', reason: 'Mediant sub (iii7)' });
  } else if (qualityId === 'Minor' || qualityId === 'm7') {
    subs.push({ symbol: `${name(r)}m9`, rootPc: r, qualityId: 'm9', reason: 'Neo-soul extension' });
    subs.push({ symbol: `${name(r)}madd9`, rootPc: r, qualityId: 'madd9', reason: 'Atmospheric add9' });
    subs.push({ symbol: `${name(r + 3)}maj7`, rootPc: mod12(r + 3), qualityId: 'maj7', reason: 'Relative major sub' });
    subs.push({ symbol: `${name(r)}m6`, rootPc: r, qualityId: 'm6', reason: 'Dorian color' });
  } else if (qualityId === '7' || qualityId === '9' || qualityId === '13') {
    subs.push({ symbol: `${name(r + 6)}7`, rootPc: mod12(r + 6), qualityId: '7', reason: 'Tritone substitution' });
    subs.push({ symbol: `${name(r)}7#9`, rootPc: r, qualityId: '7#9', reason: 'Altered Hendrix tension' });
    subs.push({ symbol: `${name(r)}13`, rootPc: r, qualityId: '13', reason: 'Rich dominant 13th' });
    subs.push({ symbol: `${name(r)}7sus4`, rootPc: r, qualityId: '7sus4', reason: 'Suspended gospel pull' });
  } else {
    subs.push({ symbol: `${name(r)}maj7`, rootPc: r, qualityId: 'maj7', reason: 'Major 7 color' });
    subs.push({ symbol: `${name(r)}m7`, rootPc: r, qualityId: 'm7', reason: 'Minor 7 color' });
    subs.push({ symbol: `${name(r)}add9`, rootPc: r, qualityId: 'add9', reason: 'Add9 color' });
  }

  return subs.filter(s => !(s.rootPc === r && s.qualityId === qualityId));
}
