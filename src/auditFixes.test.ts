import { describe, expect, it } from 'vitest';
import { formatOcrToSongbook } from './ai/visionOcr';
import { SHAREABLE_SNAPSHOT_KEYS, validateSharedSnapshot } from './studio/snapshots';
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

  it('excludes private songbook storage from shareable snapshots and strips disallowed keys', () => {
    expect(SHAREABLE_SNAPSHOT_KEYS).not.toContain('sonic-os-musician-store-v1');

    const validated = validateSharedSnapshot({
      id: 'snap-123',
      name: 'Neo-Soul Rig',
      savedAt: Date.now(),
      mixer: { master: 0.9 },
      subtractive: { waveform: 'sawtooth' },
      local: {
        'sonic-os-musician-store-v1': '{"songs":[{"title":"Private"}]}',
        'sonic-os-theme-v1': 'cyber',
        'evil-injected-key': 'bad',
      },
    });

    expect(validated).not.toBeNull();
    expect(validated?.local['sonic-os-theme-v1']).toBe('cyber');
    expect(validated?.local['sonic-os-musician-store-v1']).toBeUndefined();
    expect(validated?.local['evil-injected-key']).toBeUndefined();

    // Reject oversized values (>64 KB)
    const oversized = validateSharedSnapshot({
      id: 'snap-big',
      name: 'Too Big',
      savedAt: Date.now(),
      mixer: {},
      subtractive: {},
      local: {
        'sonic-os-theme-v1': 'x'.repeat(70_000),
      },
    });
    expect(oversized).toBeNull();
  });
});
