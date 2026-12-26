import { getQualityDef, parseChordSymbol } from './chords';
import { mod12, pitchClassToName, shouldUseFlatsForKey } from './notes';

export interface ParsedChordToken {
  symbol: string;
  rootPc: number;
  qualityId: string;
  bassPc?: number;
}

export interface TransposeResult {
  output: string;
  chords: ParsedChordToken[];
  preferFlats: boolean;
}

export type SpellingMode = 'auto' | 'sharps' | 'flats';

function transposeSingleToken(token: string, semitones: number, preferFlats: boolean): ParsedChordToken | null {
  const parsed = parseChordSymbol(token);
  if (!parsed) return null;
  const newRoot = mod12(parsed.rootPc + semitones);
  const newBass = parsed.bassPc !== undefined ? mod12(parsed.bassPc + semitones) : undefined;
  const def = getQualityDef(parsed.qualityId);
  const rootStr = pitchClassToName(newRoot, preferFlats);
  const bassStr = newBass !== undefined ? `/${pitchClassToName(newBass, preferFlats)}` : '';
  return {
    symbol: `${rootStr}${def.suffix}${bassStr}`,
    rootPc: newRoot,
    qualityId: parsed.qualityId,
    bassPc: newBass,
  };
}

function isChordOnlyLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  let validCount = 0;
  for (const tok of tokens) {
    if (/^[|\-()]+$/.test(tok)) continue;
    if (parseChordSymbol(tok)) validCount++;
    else return false;
  }
  return validCount > 0;
}

export function transposeText(
  input: string,
  semitones: number,
  spellingMode: SpellingMode = 'auto'
): TransposeResult {
  // Determine target flat preference from first detected chord when spellingMode === 'auto'
  let preferFlats = spellingMode === 'flats';
  if (spellingMode === 'auto') {
    const bracketMatch = input.match(/\[([^\]]+)\]/);
    const candidate = bracketMatch ? bracketMatch[1] : input.trim().split(/\s+/)[0] ?? '';
    const first = parseChordSymbol(candidate);
    if (first) {
      const targetRoot = mod12(first.rootPc + semitones);
      const isMinor = first.qualityId === 'Minor' || first.qualityId === 'm7';
      preferFlats = shouldUseFlatsForKey(targetRoot, isMinor);
    }
  }

  const chords: ParsedChordToken[] = [];
  const hasBrackets = /\[[^\]]+\]/.test(input);

  const lines = input.split('\n').map(line => {
    if (hasBrackets && /\[[^\]]+\]/.test(line)) {
      return line.replace(/\[([^\]]+)\]/g, (full, inner: string) => {
        const tr = transposeSingleToken(inner, semitones, preferFlats);
        if (!tr) return full;
        chords.push(tr);
        return `[${tr.symbol}]`;
      });
    }

    if (isChordOnlyLine(line)) {
      return line.replace(/\S+/g, tok => {
        const tr = transposeSingleToken(tok, semitones, preferFlats);
        if (!tr) return tok;
        chords.push(tr);
        return tr.symbol;
      });
    }

    // Leave plain lyric lines untouched so English words like "A" or "Am" are never mangled
    return line;
  });

  return { output: lines.join('\n'), chords, preferFlats };
}

export interface CapoSuggestion {
  capo: number;
  shapes: string[];
  score: number;
  difficulty: 'Easy' | 'Medium' | 'Barre';
}

const EASY_OPEN_SHAPES = new Set([
  'C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm',
  'Cadd9', 'G7', 'D7', 'A7', 'E7', 'Am7', 'Em7', 'Dm7', 'Cmaj7', 'Dmaj7', 'Amaj7',
]);

export function calculateCapoOptions(chords: ParsedChordToken[]): CapoSuggestion[] {
  const unique = Array.from(
    new Map(chords.map(c => [`${c.rootPc}:${c.qualityId}`, c])).values()
  );
  if (unique.length === 0) return [];

  const suggestions: CapoSuggestion[] = [];
  for (let capo = 0; capo <= 9; capo++) {
    const shapes = unique.map(c => {
      const shapeRoot = mod12(c.rootPc - capo);
      const def = getQualityDef(c.qualityId);
      const name = pitchClassToName(shapeRoot, false) + def.suffix;
      return name;
    });
    const openMatches = shapes.filter(s => EASY_OPEN_SHAPES.has(s)).length;
    const ratio = openMatches / shapes.length;
    // Slight preference for lower capo frets when tied
    const score = Math.round(ratio * 100) - capo * 0.5;
    const difficulty = ratio >= 0.75 ? 'Easy' : ratio >= 0.45 ? 'Medium' : 'Barre';
    suggestions.push({ capo, shapes, score, difficulty });
  }

  return suggestions.sort((a, b) => b.score - a.score);
}

export interface DetectedKey {
  rootPc: number;
  mode: 'Major' | 'Minor';
  label: string;
}

const MAJOR_SCALE_OFFSETS = new Set([0, 2, 4, 5, 7, 9, 11]);
const MINOR_SCALE_OFFSETS = new Set([0, 2, 3, 5, 7, 8, 10]);

export function detectKeyFromChords(chords: ParsedChordToken[]): DetectedKey | null {
  if (chords.length === 0) return null;
  let best: { rootPc: number; mode: 'Major' | 'Minor'; score: number } = {
    rootPc: chords[0].rootPc,
    mode: 'Major',
    score: -1,
  };

  for (let root = 0; root < 12; root++) {
    let majScore = 0;
    let minScore = 0;
    chords.forEach((c, idx) => {
      const rel = mod12(c.rootPc - root);
      const isMinQ =
        c.qualityId === 'Minor' ||
        (c.qualityId.startsWith('m') && !c.qualityId.startsWith('maj'));
      const isFirstOrLast = idx === 0 || idx === chords.length - 1;
      if (MAJOR_SCALE_OFFSETS.has(rel)) {
        majScore += 1;
        // Diatonic chord quality alignment in Major (I/IV/V major, ii/iii/vi minor)
        if ((rel === 0 || rel === 5 || rel === 7) && !isMinQ) majScore += 0.6;
        if ((rel === 2 || rel === 4 || rel === 9) && isMinQ) majScore += 0.6;
      }
      if (rel === 0 && !isMinQ) majScore += idx === 0 ? 2.5 : isFirstOrLast ? 1.5 : 1.0;

      if (MINOR_SCALE_OFFSETS.has(rel)) {
        minScore += 1;
        // Diatonic chord quality alignment in Natural Minor (i/iv/v minor, bIII/bVI/bVII major)
        if ((rel === 0 || rel === 5 || rel === 7) && isMinQ) minScore += 0.6;
        if ((rel === 3 || rel === 8 || rel === 10) && !isMinQ) minScore += 0.6;
      }
      if (rel === 0 && isMinQ) minScore += idx === 0 ? 2.5 : isFirstOrLast ? 1.5 : 1.0;
    });
    if (majScore > best.score) best = { rootPc: root, mode: 'Major', score: majScore };
    if (minScore > best.score) best = { rootPc: root, mode: 'Minor', score: minScore };
  }

  const flats = shouldUseFlatsForKey(best.rootPc, best.mode === 'Minor');
  return {
    rootPc: best.rootPc,
    mode: best.mode,
    label: `${pitchClassToName(best.rootPc, flats)} ${best.mode}`,
  };
}

const NASHVILLE_DEGREE: Record<number, string> = {
  0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4',
  6: '#4', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7',
};

const ROMAN_DEGREE: Record<number, string> = {
  0: 'I', 1: 'bII', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV',
  6: '#IV', 7: 'V', 8: 'bVI', 9: 'VI', 10: 'bVII', 11: 'VII',
};

export function chordToNumberSymbol(
  chord: ParsedChordToken,
  keyRootPc: number,
  style: 'nashville' | 'roman'
): string {
  const rel = mod12(chord.rootPc - keyRootPc);
  const isMin =
    chord.qualityId === 'Minor' ||
    chord.qualityId === 'dim' ||
    chord.qualityId === 'dim7' ||
    (chord.qualityId.startsWith('m') && !chord.qualityId.startsWith('maj'));
  if (style === 'nashville') {
    const base = NASHVILLE_DEGREE[rel] ?? '1';
    const def = getQualityDef(chord.qualityId);
    return `${base}${def.suffix}`;
  }
  const base = ROMAN_DEGREE[rel] ?? 'I';
  const cased = isMin ? base.toLowerCase() : base;
  const suffix =
    chord.qualityId === 'Major' || chord.qualityId === 'Minor'
      ? ''
      : chord.qualityId === 'dim'
        ? '°'
        : getQualityDef(chord.qualityId).suffix.replace(/^m(?!aj)/, '');
  return `${cased}${suffix}`;
}
