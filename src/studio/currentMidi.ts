import { DRUM_PADS, DRUM_PRESETS, type DrumGrid, type DrumPadId } from '../audio/drumMachine';
import { getChordData, parseChordSymbol } from '../theory/chords';
import type { MidiChordEvent } from '../theory/midiExport';
import type { AppStore } from '../storage/store';
import { buildProgression, parseProgressionText } from './progressionBuilder';
import { getNoteHistory, getSessionEvents, type SessionEvent } from './sessionRecorder';

const DRUM_MIDI: Record<DrumPadId, number> = {
  kick: 36,
  snare: 38,
  clap: 39,
  closedHat: 42,
  openHat: 46,
  tom: 45,
  rim: 37,
  crash: 49,
};

export const LIVE_PROGRESSION_KEY = 'sonic-os-live-progression-v1';
export const LIVE_DRUM_KEY = 'sonic-os-live-drum-grid-v1';
export const LIVE_SONGWRITER_KEY = 'sonic-os-live-songwriter-v1';

export interface LiveSongwriterBar {
  rootPc: number;
  qualityId: string;
  beats: number;
}

function eventsToMidi(events: SessionEvent[], bpm: number): MidiChordEvent[] {
  return events
    .map(ev => {
      if (ev.midi && ev.midi.length > 0) {
        return { midiNotes: ev.midi, beats: Math.max(0.25, (ev.durationMs ?? 400) / (60_000 / bpm)) };
      }
      if (ev.pad && ev.pad in DRUM_MIDI) {
        return { midiNotes: [DRUM_MIDI[ev.pad as DrumPadId]], beats: 0.25 };
      }
      return null;
    })
    .filter((ev): ev is MidiChordEvent => ev !== null);
}

function drumGridToMidi(grid: DrumGrid): MidiChordEvent[] {
  const events: MidiChordEvent[] = [];
  for (let step = 0; step < 16; step++) {
    const notes = DRUM_PADS.filter(pad => (grid[pad.id]?.[step] ?? 0) > 0).map(pad => DRUM_MIDI[pad.id]);
    events.push({ midiNotes: notes.length ? notes : [], beats: 0.25 });
  }
  return events.filter(ev => ev.midiNotes.length > 0);
}

function chordsToMidi(symbols: string[]): MidiChordEvent[] {
  return symbols.map(symbol => {
    const parsed = parseChordSymbol(symbol);
    const midiNotes = parsed ? getChordData(parsed.rootPc, parsed.qualityId).midiNotes : [60, 64, 67];
    return { midiNotes, beats: 4 };
  });
}

function readLocal(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function progressionMidi(): MidiChordEvent[] {
  const raw = readLocal(LIVE_PROGRESSION_KEY) || 'C G Am F';
  return buildProgression(raw).chordMidi.map(midiNotes => ({ midiNotes, beats: 4 }));
}

function drumMachineMidi(): MidiChordEvent[] {
  try {
    const raw = readLocal(LIVE_DRUM_KEY);
    const grid = raw ? (JSON.parse(raw) as DrumGrid) : DRUM_PRESETS[0].grid;
    const drums = drumGridToMidi(grid);
    if (drums.length > 0) return drums;
  } catch {
    return drumGridToMidi(DRUM_PRESETS[0].grid);
  }
  return drumGridToMidi(DRUM_PRESETS[0].grid);
}

function songwriterMidi(): MidiChordEvent[] {
  try {
    const raw = readLocal(LIVE_SONGWRITER_KEY);
    if (!raw) return [];
    const bars = JSON.parse(raw) as LiveSongwriterBar[];
    return bars
      .filter(bar => Number.isFinite(bar.rootPc) && bar.qualityId)
      .map(bar => ({
        midiNotes: getChordData(bar.rootPc, bar.qualityId).midiNotes,
        beats: bar.beats || 4,
      }));
  } catch {
    return [];
  }
}

export function buildCurrentToolMidi(tab: string, bpm: number, store: AppStore): MidiChordEvent[] {
  if (tab === 'progression') {
    const current = progressionMidi();
    if (current.length > 0) return current;
  }

  if (tab === 'drummachine') {
    const drums = drumMachineMidi();
    if (drums.length > 0) return drums;
  }

  if (tab === 'songwriter') {
    const song = songwriterMidi();
    if (song.length > 0) return song;
  }

  if (tab === 'session') {
    const session = eventsToMidi(getSessionEvents(), bpm);
    if (session.length > 0) return session;
  }

  const session = eventsToMidi(getSessionEvents(), bpm);
  if (session.length > 0) return session;

  if (tab === 'songwriter' || tab === 'chordbook' || tab === 'transposer' || tab === 'home' || tab === 'progression') {
    const progression = store.progressions[0]?.content;
    if (progression) {
      const chords = parseProgressionText(progression.replace(/\n/g, ' '));
      if (chords.length > 0) return chordsToMidi(chords);
    }
  }

  const history = eventsToMidi(getNoteHistory(), bpm);
  if (history.length > 0) return history;

  return [{ midiNotes: [60, 64, 67], beats: 4 }];
}
