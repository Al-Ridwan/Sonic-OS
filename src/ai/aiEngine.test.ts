import { describe, expect, it } from 'vitest';
import {
  ensureChordsOnLyrics,
  generateOfflineSongwriterDraft,
  generateStyleProgression,
  reharmonizeChordSymbols,
} from './coachEngine';
import { inferPackKind, parseNamCapture } from './modelCache';
import { formatOcrToSongbook } from './visionOcr';

describe('Offline AI Coach, Model Cache & OCR utilities', () => {
  it('generates style-aware chord progressions with 8 bars', () => {
    const neo = generateStyleProgression(0, 'neo-soul');
    expect(neo.keyLabel).toBe('C Major');
    expect(neo.chords.length).toBe(8);
    expect(neo.chords[0].roman).toBe('IVmaj7');
  });

  it('reharmonizes progressions cleanly across flavors', () => {
    const jazz = reharmonizeChordSymbols(['C', 'Am', 'F', 'G'], 'jazz-extensions');
    expect(jazz.chords).toEqual(['Cmaj7', 'Am9', 'F9', 'Gmaj7']);

    const secDom = reharmonizeChordSymbols(['C', 'G', 'Am', 'F'], 'secondary-dominants');
    expect(secDom.chords.length).toBe(5);
    expect(secDom.chords[2]).toBe('E7');
  });

  it('drafts Songbook-formatted lyrics with chord brackets', () => {
    const draft = generateOfflineSongwriterDraft('Neon Rain', 'city streets', ['C', 'G', 'Am7', 'Fmaj7'], 'neo-soul');
    expect(draft).toContain('# Neon Rain');
    expect(draft).toContain('[C]');
    expect(draft).toContain('[Chorus]');
  });

  it('parses .nam neural amp JSON captures and infers pack kinds', () => {
    expect(inferPackKind('fender-twin.nam')).toBe('nam-amp');
    expect(inferPackKind('basic-pitch.onnx')).toBe('basic-pitch');
    expect(inferPackKind('htdemucs-stems.onnx')).toBe('stems-onnx');

    const nam = parseNamCapture(
      'custom-tube.nam',
      JSON.stringify({
        architecture: 'WaveNet',
        sample_rate: 48000,
        metadata: { name: 'Warm Crunch', gain: 6, loudness: -14 },
        config: { layers: [{}, {}, {}] },
        weights: [0.4, -0.2, 0.15, 0.8],
      })
    );
    expect(nam.name).toBe('Warm Crunch');
    expect(nam.architecture).toBe('WaveNet');
    expect(nam.layers).toBe(3);
    expect(nam.driveHint).toBeGreaterThan(0.3);
  });

  it('formats OCR chord lines into Songbook brackets', () => {
    const formatted = formatOcrToSongbook('C G Am F\nHello world');
    expect(formatted).toContain('[C] [G] [Am] [F]');
    expect(formatted).toContain('Hello world');
  });

  it('guarantees chords on every lyric line even when LLM omits brackets', () => {
    const res = ensureChordsOnLyrics(
      'CHORDS: Dm9 G9 Cmaj7 A7\n[Verse 1]\nWalking down the quiet street tonight\nShadows dancing in the neon light',
      ['C', 'G', 'Am', 'F']
    );
    expect(res.composedChords).toEqual(['Dm9', 'G9', 'Cmaj7', 'A7']);
    expect(res.formatted).toContain('[Dm9]Walking');
    expect(res.formatted).toContain('[G9]Shadows');
  });
});
