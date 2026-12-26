/// <reference lib="webworker" />
import {
  deconstructPcm,
  dissectSoloPcm,
  type RomanChordItem,
  type SoloDissection,
  type SongDeconstruction,
} from './songDeconstructor';

export interface DeconstructWorkerRequest {
  id: string;
  type: 'deconstruct';
  pcm: Float32Array;
  sampleRate: number;
  preferFlats: boolean;
}

export interface DissectSoloWorkerRequest {
  id: string;
  type: 'dissect-solo';
  pcm: Float32Array;
  sampleRate: number;
  startSec: number;
  endSec: number;
  keyRootPc: number;
  isMinorKey: boolean;
  chordTimeline: RomanChordItem[];
  bpm: number;
}

type MsgRequest = DeconstructWorkerRequest | DissectSoloWorkerRequest;

export interface DeconstructWorkerResult {
  analysis: SongDeconstruction;
  autoSolo: SoloDissection;
}

self.onmessage = (e: MessageEvent<MsgRequest>) => {
  const msg = e.data;
  try {
    if (msg.type === 'deconstruct') {
      const analysis = deconstructPcm(msg.pcm, msg.sampleRate, msg.preferFlats, {
        onProgress: progressMsg => {
          self.postMessage({ id: msg.id, type: 'progress', message: progressMsg });
        },
      });
      const autoSolo = dissectSoloPcm(
        msg.pcm,
        msg.sampleRate,
        analysis.suggestedSoloRegion.startSec,
        analysis.suggestedSoloRegion.endSec,
        analysis.keyRootPc,
        analysis.isMinorKey,
        analysis.chordTimeline,
        analysis.bpm
      );
      const result: DeconstructWorkerResult = { analysis, autoSolo };
      self.postMessage({ id: msg.id, ok: true, result });
    } else if (msg.type === 'dissect-solo') {
      const solo = dissectSoloPcm(
        msg.pcm,
        msg.sampleRate,
        msg.startSec,
        msg.endSec,
        msg.keyRootPc,
        msg.isMinorKey,
        msg.chordTimeline,
        msg.bpm
      );
      self.postMessage({ id: msg.id, ok: true, result: solo });
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Song Deconstructor worker failed',
    });
  }
};
