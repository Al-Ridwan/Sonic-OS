import { describe, expect, it } from 'vitest';
import { toggleGridStep, createBeatGrid } from './beatGrid';
import { ccToNormalized, handleMidiCc, armMidiLearn, registerLearnControl, getMidiMappings } from './midiLearn';
import { scoreHitsAgainstGrid } from './practiceScore';
import { buildBassline, buildProgression, parseProgressionText } from './progressionBuilder';
import { decodeSharePayload, encodeSharePayload } from './snapshots';
import { buildCurrentToolMidi } from './currentMidi';
import { sessionExportDurationMs } from './exportStudio';
import { recordSessionEvent, startSessionRecording, stopSessionRecording, clearSession } from './sessionRecorder';

describe('studio lab advancements', () => {
  it('scores taps against the metronome grid', () => {
    const score = scoreHitsAgainstGrid([0, 500, 1000, 1500], 120, 1, 0);
    expect(score.hits).toBe(4);
    expect(score.onGridPct).toBe(100);
    expect(score.grade).toBe('A');
  });

  it('builds basslines and drum grids from chord text', () => {
    expect(parseProgressionText('C G Am F')).toEqual(['C', 'G', 'Am', 'F']);
    expect(buildBassline(['C', 'G', 'Am', 'F'])).toEqual([36, 43, 45, 41]);
    const built = buildProgression('C G Am F', 'pop');
    expect(built.chordMidi[0].length).toBeGreaterThanOrEqual(3);
    expect(built.drums.kick[0]).toBeGreaterThan(0);
  });

  it('maps MIDI CC values and learned controls', () => {
    expect(ccToNormalized(127)).toBe(1);
    registerLearnControl('synth.cutoff', 200, 8000);
    armMidiLearn('synth.cutoff');
    handleMidiCc(21, 64, 0);
    expect(getMidiMappings().some(m => m.controlId === 'synth.cutoff' && m.cc === 21)).toBe(true);
  });

  it('draws custom beat-grid hits and round-trips share payloads', () => {
    const next = toggleGridStep(createBeatGrid(), 1);
    expect(next.hits[1]).toBe(true);
    const encoded = encodeSharePayload({ tab: 'home', bpm: 112 });
    expect(decodeSharePayload<{ tab: string }>(encoded)?.tab).toBe('home');
  });

  it('exports MIDI from the current arrangement without a recorded session', () => {
    clearSession();
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('sonic-os-live-progression-v1', 'C G Am F');
    }
    const events = buildCurrentToolMidi('progression', 112, {
      version: 1,
      preferences: { instrument: 'guitar', preferFlats: false, a4Hz: 440, bpm: 112, earBestStreak: 0 },
      progressions: [],
      songs: [],
    });
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].midiNotes.length).toBeGreaterThan(0);
  });

  it('prefers the current drum grid over an empty session when exporting MIDI', () => {
    clearSession();
    const events = buildCurrentToolMidi('drummachine', 112, {
      version: 1,
      preferences: { instrument: 'guitar', preferFlats: false, a4Hz: 440, bpm: 112, earBestStreak: 0 },
      progressions: [],
      songs: [],
    });
    expect(events.length).toBeGreaterThan(0);
  });

  it('measures a full session WAV duration from recorded events', () => {
    clearSession();
    startSessionRecording();
    recordSessionEvent({ track: 'synth', kind: 'chord', midi: [60, 64, 67], durationMs: 1800 });
    stopSessionRecording();
    expect(sessionExportDurationMs()).toBeGreaterThan(1000);
    clearSession();
  });
});
