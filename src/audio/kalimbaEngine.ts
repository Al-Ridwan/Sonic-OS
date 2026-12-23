import {
  KALIMBA_LAYOUTS,
  type KalimbaChordVoicing,
  type KalimbaLayoutId,
  type KalimbaStep,
  type KalimbaTine,
} from '../theory/kalimba';
import { playKalimbaNotes } from './synth';

/** QWERTY keys mapped left-to-right across the 17 tines (A..; + Q..Y for outer high tines) */
export const KALIMBA_QWERTY_KEYS: readonly string[] = [
  'q',
  'w',
  'e',
  'r',
  'a',
  's',
  'd',
  'f',
  'g',
  'h',
  'j',
  'k',
  'l',
  ';',
  'u',
  'i',
  'o',
];

export function resolveTineMidis(tines: KalimbaTine[], indices: number[]): number[] {
  return indices
    .map(i => tines[i]?.midi)
    .filter((m): m is number => m !== undefined);
}

export function kalimbaBeatMs(bpm: number): number {
  return (60 / Math.max(40, bpm)) * 1000;
}

export function matchKalimbaMicTine(
  layoutId: KalimbaLayoutId,
  midi: number,
  cents: number
): KalimbaTine | undefined {
  if (Math.abs(cents) >= 35) return undefined;
  return KALIMBA_LAYOUTS[layoutId].tines.find(t => Math.abs(t.midi - midi) === 0);
}

export function playKalimbaTine(tine: KalimbaTine): void {
  playKalimbaNotes([tine.midi], 0);
}

export function playKalimbaChordVoicing(
  tines: KalimbaTine[],
  chord: KalimbaChordVoicing,
  glideMs = 55
): void {
  playKalimbaNotes(resolveTineMidis(tines, chord.tineIndices), glideMs);
}

export function playKalimbaStepNotes(tines: KalimbaTine[], step: KalimbaStep, glideMs?: number): void {
  const resolvedGlide = glideMs ?? (step.tineIndices.length > 1 ? 45 : 0);
  playKalimbaNotes(resolveTineMidis(tines, step.tineIndices), resolvedGlide);
}

export function playKalimbaIndexNotes(
  tines: KalimbaTine[],
  indices: number[],
  glideMs = 45
): void {
  playKalimbaNotes(resolveTineMidis(tines, indices), glideMs);
}

export function scheduleKalimbaSequence(
  steps: KalimbaStep[],
  bpm: number,
  tines: KalimbaTine[],
  onStep: (idx: number, step: KalimbaStep) => void,
  onFinish: () => void
): number[] {
  const beatMs = kalimbaBeatMs(bpm);
  const timerIds: number[] = [];
  let cursorMs = 0;

  steps.forEach((st, idx) => {
    const tid = window.setTimeout(() => {
      onStep(idx, st);
      playKalimbaStepNotes(tines, st);
    }, cursorMs);
    timerIds.push(tid);
    cursorMs += st.beats * beatMs;
  });

  const endId = window.setTimeout(() => {
    onFinish();
  }, cursorMs + 250);
  timerIds.push(endId);
  return timerIds;
}

export function scheduleKalimbaTuneSweep(
  tines: KalimbaTine[],
  onTine: (tine: KalimbaTine) => void
): number[] {
  return tines.map((t, i) =>
    window.setTimeout(() => {
      playKalimbaTine(t);
      onTine(t);
    }, i * 165)
  );
}

export function stepFlashMs(step: KalimbaStep, bpm: number): number {
  return Math.max(260, step.beats * kalimbaBeatMs(bpm) * 0.85);
}
