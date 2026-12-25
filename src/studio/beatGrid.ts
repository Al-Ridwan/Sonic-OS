export interface BeatGridPattern {
  steps: number;
  hits: boolean[];
  accents: boolean[];
}

const GRID_KEY = 'sonic-os-beat-grid-v1';

export function createBeatGrid(steps = 16): BeatGridPattern {
  return {
    steps,
    hits: Array.from({ length: steps }, (_, i) => i % 4 === 0),
    accents: Array.from({ length: steps }, (_, i) => i === 0),
  };
}

export function loadBeatGrid(): BeatGridPattern {
  try {
    const raw = localStorage.getItem(GRID_KEY);
    if (!raw) return createBeatGrid();
    const parsed = JSON.parse(raw) as BeatGridPattern;
    if (!parsed.hits?.length) return createBeatGrid();
    return parsed;
  } catch {
    return createBeatGrid();
  }
}

export function saveBeatGrid(pattern: BeatGridPattern): void {
  try {
    localStorage.setItem(GRID_KEY, JSON.stringify(pattern));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleGridStep(pattern: BeatGridPattern, index: number): BeatGridPattern {
  const hits = pattern.hits.map((hit, i) => (i === index ? !hit : hit));
  return { ...pattern, hits };
}

export function toggleGridAccent(pattern: BeatGridPattern, index: number): BeatGridPattern {
  const accents = pattern.accents.map((hit, i) => (i === index ? !hit : hit));
  return { ...pattern, accents };
}
