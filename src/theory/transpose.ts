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
