import {
  deconstructPcm,
  dissectSoloPcm,
  type RomanChordItem,
  type SoloDissection,
} from './songDeconstructor';
import type { DeconstructWorkerResult } from './deconstructor.worker';

let deconWorker: Worker | null = null;
const pending = new Map<
  string,
  {
    resolve: (val: unknown) => void;
    reject: (err: Error) => void;
    onProgress?: (msg: string) => void;
  }
>();

function getDeconWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!deconWorker) {
    deconWorker = new Worker(new URL('./deconstructor.worker.ts', import.meta.url), {
      type: 'module',
    });
    deconWorker.onerror = e => {
      pending.forEach(p => p.reject(new Error(e.message || 'Deconstructor worker error')));
      pending.clear();
      deconWorker?.terminate();
      deconWorker = null;
    };
    deconWorker.onmessage = (
      e: MessageEvent<{ id: string; type?: string; message?: string; ok?: boolean; result?: unknown; error?: string }>
    ) => {
      const item = pending.get(e.data.id);
      if (!item) return;
      if (e.data.type === 'progress' && e.data.message) {
        item.onProgress?.(e.data.message);
        return;
      }
      pending.delete(e.data.id);
      if (e.data.ok) {
        item.resolve(e.data.result);
      } else {
        item.reject(new Error(e.data.error || 'Deconstructor worker error'));
      }
    };
  }
  return deconWorker;
}

export async function runDeconstructInWorker(
  mono: Float32Array,
  sampleRate: number,
  preferFlats: boolean,
  onProgress?: (msg: string) => void
): Promise<DeconstructWorkerResult> {
  const worker = getDeconWorker();
  if (!worker) {
    const analysis = deconstructPcm(mono, sampleRate, preferFlats, { onProgress });
    const autoSolo = dissectSoloPcm(
      mono,
      sampleRate,
      analysis.suggestedSoloRegion.startSec,
      analysis.suggestedSoloRegion.endSec,
      analysis.keyRootPc,
      analysis.isMinorKey,
      analysis.chordTimeline,
      analysis.bpm
    );
    return { analysis, autoSolo };
  }

  const copy = new Float32Array(mono);
  const id = `dc-${Date.now()}-${Math.random()}`;
  return new Promise<DeconstructWorkerResult>((resolve, reject) => {
    pending.set(id, {
      resolve: v => resolve(v as DeconstructWorkerResult),
      reject,
      onProgress,
    });
    worker.postMessage(
      { id, type: 'deconstruct', pcm: copy, sampleRate, preferFlats },
      [copy.buffer]
    );
  });
}

export async function runDissectSoloInWorker(
  mono: Float32Array,
  sampleRate: number,
  startSec: number,
  endSec: number,
  keyRootPc: number,
  isMinorKey: boolean,
  chordTimeline: RomanChordItem[],
  bpm: number
): Promise<SoloDissection> {
  const worker = getDeconWorker();
  const s0 = Math.max(0, Math.floor(startSec * sampleRate));
  const s1 = Math.min(mono.length, Math.ceil(endSec * sampleRate));
  if (!worker || s1 - s0 < sampleRate * 4) {
    return dissectSoloPcm(mono, sampleRate, startSec, endSec, keyRootPc, isMinorKey, chordTimeline, bpm);
  }

  const pad0 = Math.max(0, s0 - Math.floor(sampleRate * 0.05));
  const pad1 = Math.min(mono.length, s1 + Math.floor(sampleRate * 0.05));
  const slice = mono.slice(pad0, pad1);
  const baseSec = pad0 / sampleRate;

  const id = `ds-${Date.now()}-${Math.random()}`;
  const res = await new Promise<SoloDissection>((resolve, reject) => {
    pending.set(id, {
      resolve: v => resolve(v as SoloDissection),
      reject,
    });
    worker.postMessage(
      {
        id,
        type: 'dissect-solo',
        pcm: slice,
        sampleRate,
        startSec: startSec - baseSec,
        endSec: endSec - baseSec,
        keyRootPc,
        isMinorKey,
        chordTimeline: chordTimeline.map(c => ({
          ...c,
          startSec: c.startSec - baseSec,
          endSec: c.endSec - baseSec,
        })),
        bpm,
      },
      [slice.buffer]
    );
  });

  return {
    ...res,
    startSec: Number(startSec.toFixed(1)),
    endSec: Number(endSec.toFixed(1)),
    climaxTimeSec: Number((res.climaxTimeSec + baseSec).toFixed(2)),
    events: res.events.map(ev => ({
      ...ev,
      timeSec: Number((ev.timeSec + baseSec).toFixed(2)),
    })),
  };
}
