import { createEmptyGrid, type DrumGrid } from '../audio/drumMachine';
import { getChordData, parseChordSymbol } from '../theory/chords';

export interface BuiltProgression {
  chords: string[];
  chordMidi: number[][];
  bassMidi: number[];
  drums: DrumGrid;
}

export function parseProgressionText(text: string): string[] {
  return text
    .split(/[\s,|]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

export function buildBassline(chords: string[]): number[] {
  return chords.map(symbol => {
    const parsed = parseChordSymbol(symbol);
    if (!parsed) return 36;
    const bassPc = parsed.bassPc ?? parsed.rootPc;
    return 36 + bassPc;
  });
}

export function buildDrumPatternForProgression(chordCount: number, style: 'pop' | 'rock' | 'ballad' = 'pop'): DrumGrid {
  const grid = createEmptyGrid();
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    if (style === 'ballad') {
      if (i % 8 === 0) grid.kick[i] = 2;
      if (i === 8) grid.snare[i] = 1;
      if (i % 4 === 0) grid.closedHat[i] = 1;
    } else if (style === 'rock') {
      if (i % 4 === 0) grid.kick[i] = i === 0 ? 2 : 1;
      if (i === 4 || i === 12) grid.snare[i] = 2;
      grid.closedHat[i] = i % 2 === 0 ? 1 : 0;
    } else {
      if (i === 0 || i === 8 || i === 10) grid.kick[i] = i === 0 ? 2 : 1;
      if (i === 4 || i === 12) grid.snare[i] = 2;
      if (i % 2 === 0) grid.closedHat[i] = 1;
    }
  }
  if (chordCount > 0 && chordCount % 4 === 0) grid.crash[0] = 1;
  return grid;
}

export function buildProgression(text: string, style: 'pop' | 'rock' | 'ballad' = 'pop'): BuiltProgression {
  const chords = parseProgressionText(text);
  const chordMidi = chords.map(symbol => {
    const parsed = parseChordSymbol(symbol);
    if (!parsed) return [60, 64, 67];
    return getChordData(parsed.rootPc, parsed.qualityId).midiNotes;
  });
  return {
    chords,
    chordMidi,
    bassMidi: buildBassline(chords),
    drums: buildDrumPatternForProgression(chords.length, style),
  };
}
