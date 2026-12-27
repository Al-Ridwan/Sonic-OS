import { findCachedModelByKind, getCachedModelBytes } from './modelCache';
import type { PolyphonicNoteEvent } from './onnxInference.worker';

export type { PolyphonicNoteEvent };

export interface PolyphonicTranscribeResult {
  notes: PolyphonicNoteEvent[];
  engine: 'onnx-basic-pitch' | 'hps-polyphonic-worker';
}

export interface SeparatedStemsResult {
  vocals: Float32Array;
  bass: Float32Array;
  drums: Float32Array;
  instruments: Float32Array;
  sampleRate: number;
  engine: 'onnx-stems' | 'spectral-mask-worker';
  truncated?: boolean;
}

let sharedWorker: Worker | null = null;
const pending = new Map<
  string,
  {
    resolve: (val: unknown) => void;
    reject: (err: Error) => void;
    onProgress?: (msg: string) => void;
  }
>();

function getWorker(): Worker {
  if (typeof Worker === 'undefined') {
    throw new Error('Web Workers are not available in this environment.');
  }
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('./onnxInference.worker.ts', import.meta.url), {
      type: 'module',
    });
    sharedWorker.onerror = e => {
      pending.forEach(item => item.reject(new Error(e.message || 'AI audio worker crashed')));
      pending.clear();
      sharedWorker?.terminate();
      sharedWorker = null;
    };
    sharedWorker.onmessageerror = () => {
      pending.forEach(item => item.reject(new Error('AI audio worker message error')));
      pending.clear();
    };
    sharedWorker.onmessage = (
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
        item.reject(new Error(e.data.error || 'AI worker error'));
      }
    };
  }
  return sharedWorker;
}

export async function transcribePolyphonicAudioBuffer(buffer: AudioBuffer): Promise<PolyphonicTranscribeResult> {
  const ch0 = buffer.getChannelData(0);
  const mono = new Float32Array(buffer.length);
  if (buffer.numberOfChannels > 1) {
    const ch1 = buffer.getChannelData(1);
    for (let i = 0; i < buffer.length; i++) mono[i] = 0.5 * (ch0[i] + ch1[i]);
  } else {
    mono.set(ch0);
  }

  const cached = findCachedModelByKind('basic-pitch');
  const modelBytes = cached ? await getCachedModelBytes(cached.cacheKey) : null;

  const id = `tr-${Date.now()}-${Math.random()}`;
  const worker = getWorker();

  return new Promise<PolyphonicTranscribeResult>((resolve, reject) => {
    pending.set(id, {
      resolve: v => resolve(v as PolyphonicTranscribeResult),
      reject,
    });
    const transfers: Transferable[] = [mono.buffer];
    if (modelBytes) transfers.push(modelBytes);
    worker.postMessage(
      { id, type: 'transcribe', pcm: mono, sampleRate: buffer.sampleRate, modelBytes },
      transfers
    );
  });
}

export async function separateAudioBufferStems(
  buffer: AudioBuffer,
  onProgress?: (msg: string) => void
): Promise<SeparatedStemsResult> {
  const cached = findCachedModelByKind('stems-onnx');
  const modelBytes = cached ? await getCachedModelBytes(cached.cacheKey) : null;

  // Built-in STFT Spectral Mask handles full songs (up to 6 min) quickly without truncating MP3s at 32s!
  // Heavy HTDemucs ONNX is capped to 32s (~4 chunks) to keep browser RAM safe.
  const maxSec = modelBytes ? 32 : 360;
  const maxSamples = Math.min(buffer.length, Math.floor(buffer.sampleRate * maxSec));
  const left = new Float32Array(maxSamples);
  const right = new Float32Array(maxSamples);
  left.set(buffer.getChannelData(0).subarray(0, maxSamples));
  if (buffer.numberOfChannels > 1) {
    right.set(buffer.getChannelData(1).subarray(0, maxSamples));
  } else {
    right.set(left);
  }

  const id = `st-${Date.now()}-${Math.random()}`;
  const worker = getWorker();

  const raw = await new Promise<{
    vocals: Float32Array;
    bass: Float32Array;
    drums: Float32Array;
    instruments: Float32Array;
    engine: 'onnx-stems' | 'spectral-mask-worker';
  }>((resolve, reject) => {
    pending.set(id, {
      resolve: v =>
        resolve(
          v as {
            vocals: Float32Array;
            bass: Float32Array;
            drums: Float32Array;
            instruments: Float32Array;
            engine: 'onnx-stems' | 'spectral-mask-worker';
          }
        ),
      reject,
      onProgress,
    });
    const transfers: Transferable[] = [left.buffer, right.buffer];
    if (modelBytes) transfers.push(modelBytes);
    worker.postMessage(
      { id, type: 'separate-stems', left, right, sampleRate: buffer.sampleRate, modelBytes },
      transfers
    );
  });

  return { ...raw, sampleRate: buffer.sampleRate, truncated: buffer.duration > maxSec };
}
