import { identifyChords } from './chords';
import { mod12 } from './notes';

export interface ImportedMidiNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export interface ImportedMidiResult {
  bpm: number;
  ticksPerQuarter: number;
  notes: ImportedMidiNote[];
  extractedChords: string[];
}

function readVarLen(bytes: Uint8Array, pos: { i: number }): number {
  let val = 0;
  let count = 0;
  while (pos.i < bytes.length && count < 4) {
    const b = bytes[pos.i++];
    val = (val << 7) | (b & 0x7f);
    count++;
    if ((b & 0x80) === 0) break;
  }
  return val;
}

/**
 * Pure TypeScript Standard MIDI File (.mid) parser (SMF Type 0 & Type 1).
 * Extracts note events, BPM, and automatically identifies the chord progression per bar/beat group.
 */
export function parseMidiFileBytes(bytes: Uint8Array): ImportedMidiResult | null {
  if (bytes.length < 14) return null;
  const headerTag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (headerTag !== 'MThd') return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const trackCount = view.getUint16(10, false);
  const ticksPerQuarter = view.getUint16(12, false) || 480;

  let bpm = 120;
  const notes: ImportedMidiNote[] = [];
  let offset = 8 + view.getUint32(4, false);

  for (let t = 0; t < trackCount && offset + 8 <= bytes.length; t++) {
    const tag = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkLen = view.getUint32(offset + 4, false);
    const trackEnd = Math.min(bytes.length, offset + 8 + chunkLen);
    if (tag !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    const pos = { i: offset + 8 };
    let tick = 0;
    let runningStatus = 0;
    const active = new Map<string, { startTick: number; velocity: number }>();

    while (pos.i < trackEnd) {
      const delta = readVarLen(bytes, pos);
      tick += delta;
      if (pos.i >= trackEnd) break;

      let status = bytes[pos.i];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos.i++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        if (pos.i >= trackEnd) break;
        const metaType = bytes[pos.i++];
        const len = readVarLen(bytes, pos);
        if (metaType === 0x51 && len === 3 && pos.i + 3 <= trackEnd) {
          const usPerBeat = (bytes[pos.i] << 16) | (bytes[pos.i + 1] << 8) | bytes[pos.i + 2];
          if (usPerBeat > 0) bpm = Math.round(60000000 / usPerBeat);
        }
        pos.i += len;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(bytes, pos);
        pos.i += len;
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;
        const dataLen = type === 0xc0 || type === 0xd0 ? 1 : 2;
        if (pos.i + dataLen > trackEnd) break;
        const d1 = bytes[pos.i++];
        const d2 = dataLen === 2 ? bytes[pos.i++] : 0;

        // Skip GM percussion channel 10 (0-indexed channel 9) so drums never corrupt chord extraction
        if (channel === 9) continue;

        const key = `${channel}:${d1}`;
        if (type === 0x90 && d2 > 0) {
          active.set(key, { startTick: tick, velocity: d2 });
        } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
          const start = active.get(key);
          if (start) {
            notes.push({
              midi: d1,
              startBeat: start.startTick / ticksPerQuarter,
              durationBeats: Math.max(0.25, (tick - start.startTick) / ticksPerQuarter),
              velocity: start.velocity,
            });
            active.delete(key);
          }
        }
      }
    }

    offset = trackEnd;
  }

  notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Group notes into 2-beat buckets to extract chord progression cleanly
  const buckets = new Map<number, number[]>();
  for (const n of notes) {
    const bucket = Math.floor(n.startBeat / 2);
    const list = buckets.get(bucket) ?? [];
    list.push(n.midi);
    buckets.set(bucket, list);
  }

  const extractedChords: string[] = [];
  const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a - b);
  for (const k of sortedKeys) {
    const midis = buckets.get(k)!;
    if (midis.length < 2) continue;
    const minMidi = Math.min(...midis);
    const pcs = midis.map(mod12);
    const matches = identifyChords(pcs, mod12(minMidi), false);
    if (matches[0]) {
      const sym = matches[0].symbol;
      if (extractedChords[extractedChords.length - 1] !== sym) {
        extractedChords.push(sym);
      }
    }
  }

  return { bpm, ticksPerQuarter, notes, extractedChords };
}
