export interface TimingHit {
  timeMs: number;
  expectedMs: number;
  errorMs: number;
}

export interface TimingScore {
  hits: number;
  meanAbsErrorMs: number;
  onGridPct: number;
  early: number;
  late: number;
  grade: 'A' | 'B' | 'C' | 'D';
}

export function nearestGridTime(timeMs: number, startMs: number, stepMs: number): number {
  if (stepMs <= 0) return startMs;
  const idx = Math.round((timeMs - startMs) / stepMs);
  return startMs + idx * stepMs;
}

export function scoreHitsAgainstGrid(
  hitTimesMs: number[],
  bpm: number,
  subdivision: number,
  startMs: number,
  windowMs = 80
): TimingScore {
  const stepMs = (60_000 / Math.max(30, bpm)) / Math.max(1, subdivision);
  const hits: TimingHit[] = hitTimesMs.map(timeMs => {
    const expectedMs = nearestGridTime(timeMs, startMs, stepMs);
    return { timeMs, expectedMs, errorMs: timeMs - expectedMs };
  });
  if (hits.length === 0) {
    return { hits: 0, meanAbsErrorMs: 0, onGridPct: 0, early: 0, late: 0, grade: 'D' };
  }
  const meanAbsErrorMs = hits.reduce((sum, h) => sum + Math.abs(h.errorMs), 0) / hits.length;
  const onGrid = hits.filter(h => Math.abs(h.errorMs) <= windowMs).length;
  const early = hits.filter(h => h.errorMs < -12).length;
  const late = hits.filter(h => h.errorMs > 12).length;
  const onGridPct = Math.round((onGrid / hits.length) * 100);
  const grade: TimingScore['grade'] =
    onGridPct >= 90 && meanAbsErrorMs <= 35 ? 'A' : onGridPct >= 75 ? 'B' : onGridPct >= 55 ? 'C' : 'D';
  return { hits: hits.length, meanAbsErrorMs: Math.round(meanAbsErrorMs), onGridPct, early, late, grade };
}
