import { describe, expect, it } from 'vitest';
import { formatOcrToSongbook } from './ai/visionOcr';
import { buildMidiFileBytes } from './theory/midiExport';
import { detectKeyFromChords, transposeText } from './theory/transpose';

describe('System Audit Regression Tests', () => {
  it('detects natural minor keys properly when plain Minor triads are used', () => {
    const parsed = transposeText('Am F C G', 0, 'auto');
    const key = detectKeyFromChords(parsed.chords);
    expect(key?.label).toBe('A Minor');
  });

  it('preserves MIDI rest timing in buildMidiFileBytes instead of collapsing silence', () => {
    const withRest = buildMidiFileBytes(
      [
        { midiNotes: [36], beats: 0.25 },
        { midiNotes: [], beats: 0.75 },
        { midiNotes: [38], beats: 0.25 },
      ],
      120
    );
    const withoutRest = buildMidiFileBytes(
      [
        { midiNotes: [36], beats: 0.25 },
        { midiNotes: [38], beats: 0.25 },
      ],
      120
    );
    expect(withRest.byteLength).toBeGreaterThan(withoutRest.byteLength);
  });

  it('does not turn standalone English article "A" into a chord bracket on lyric lines', () => {
    const out = formatOcrToSongbook('A quiet night in December with Am7 chords');
    expect(out).toContain('A quiet night');
    expect(out).not.toContain('[A] quiet');
    expect(out).toContain('[Am7]');
  });
});
