/**
 * Pure TypeScript Standard MIDI File (SMF Type-0) binary generator.
 * Exports chord progressions or timelines directly to .mid for Ableton, FL Studio, Logic, etc.
 */

export interface MidiChordEvent {
  midiNotes: number[];
  beats: number;
}

function writeVarLen(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

export function buildMidiFileBytes(events: MidiChordEvent[], bpm = 120): Uint8Array {
  const ticksPerQuarter = 480;
  const track: number[] = [];

  // Set Tempo Meta Event (FF 51 03 tt tt tt)
  const usPerBeat = Math.round(60000000 / Math.max(30, Math.min(240, bpm)));
  track.push(
    0x00,
    0xff,
    0x51,
    0x03,
    (usPerBeat >> 16) & 0xff,
    (usPerBeat >> 8) & 0xff,
    usPerBeat & 0xff
  );

  let pendingRestTicks = 0;
  for (const ev of events) {
    const notes = ev.midiNotes.filter(n => n >= 0 && n <= 127);
    const durTicks = Math.max(60, Math.round(ev.beats * ticksPerQuarter));
    if (notes.length === 0) {
      pendingRestTicks += durTicks;
      continue;
    }

    // Note On events (carry forward any accumulated rest delta)
    notes.forEach((n, idx) => {
      const delta = idx === 0 ? writeVarLen(pendingRestTicks) : [0x00];
      track.push(...delta, 0x90, n, 88);
    });
    pendingRestTicks = 0;

    // Note Off events after durTicks
    notes.forEach((n, idx) => {
      const delta = idx === 0 ? writeVarLen(durTicks) : [0x00];
      track.push(...delta, 0x80, n, 0);
    });
  }

  // End of Track Meta Event (FF 2F 00)
  track.push(...writeVarLen(pendingRestTicks), 0xff, 0x2f, 0x00);

  // Header chunk: MThd + length(6) + format(0) + tracks(1) + division
  const header = [
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00,
    0x00, 0x01,
    (ticksPerQuarter >> 8) & 0xff,
    ticksPerQuarter & 0xff,
  ];

  // Track chunk header: MTrk + track byte length
  const len = track.length;
  const trackHeader = [
    0x4d, 0x54, 0x72, 0x6b,
    (len >> 24) & 0xff,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
  ];

  return new Uint8Array([...header, ...trackHeader, ...track]);
}

export function downloadMidiFile(events: MidiChordEvent[], bpm: number, filename: string): void {
  const bytes = buildMidiFileBytes(events, bpm);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.mid') ? filename : `${filename}.mid`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
