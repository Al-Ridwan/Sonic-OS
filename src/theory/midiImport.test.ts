import { describe, it, expect } from 'vitest';
import { buildMidiFileBytes } from './midiExport';
import { parseMidiFileBytes } from './midiImport';

describe('Standard MIDI (.mid) round-trip import & chord extraction', () => {
  it('parses exported .mid files and extracts the exact chord progression and BPM', () => {
    const bytes = buildMidiFileBytes(
      [
        { midiNotes: [60, 64, 67], beats: 4 }, // C
        { midiNotes: [67, 71, 74], beats: 4 }, // G
        { midiNotes: [57, 60, 64], beats: 4 }, // Am
        { midiNotes: [65, 69, 72], beats: 4 }, // F
      ],
      118
    );

    const parsed = parseMidiFileBytes(bytes);
    expect(parsed).not.toBeNull();
    expect(parsed!.bpm).toBe(118);
    expect(parsed!.notes.length).toBe(12);
    expect(parsed!.extractedChords).toEqual(['C', 'G', 'Am', 'F']);
  });

  it('rejects invalid non-MIDI binary safely', () => {
    expect(parseMidiFileBytes(new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });
});
