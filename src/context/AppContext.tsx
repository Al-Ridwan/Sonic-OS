import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { sharedDrone, type DroneTimbre } from '../audio/drone';
import {
  sharedMetronome,
  type BeatAccent,
  type MetroSoundPack,
  type PolyrhythmMode,
  type Subdivision,
} from '../audio/metronome';
import {
  allMidiNotesOff,
  midiNoteOff,
  midiNoteOn,
  setGlobalA4Hz,
  setGlobalSoundVoice,
  type InstrumentMode,
  type SoundVoice,
} from '../audio/synth';
import {
  connectGlobalWebMidi,
  type MidiHubConnection,
  type MidiNoteEvent,
  type MidiOutputInfo,
} from '../audio/webmidi';
import { handleMidiCc } from '../studio/midiLearn';
import {
  loadStore,
  loadPracticeStreak,
  recordPracticeActivity,
  restoreDefaultProgressions,
  saveStore,
  type AppStore,
  type PracticeStreak,
  type SavedProgression,
  type SongEntry,
} from '../storage/store';
import { SYNC_APPLIED_EVENT } from '../sync/refresh';

export type AppTab =
  | 'home'
  | 'tuner'
  | 'chords'
  | 'chordbook'
  | 'transposer'
  | 'circle'
  | 'scales'
  | 'metronome'
  | 'looper'
  | 'songwriter'
  | 'slowdowner'
  | 'trainer'
  | 'midi'
  | 'kalimba'
  | 'practice'
  | 'reference'
  | 'songbook'
  | 'fxrack'
  | 'transcriber'
  | 'microtonal'
  | 'resynth'
  | 'bandsync'
  | 'telemetry'
  | 'ailabs'
  | 'aicoach'
  | 'academy'
  | 'drummachine'
  | 'profile'
  | 'synthfx'
  | 'takes'
  | 'session'
  | 'snapshots'
  | 'progression'
  | 'midilearn'
  | 'deconstructor';

export interface SpeedTrainerState {
  enabled: boolean;
  stepBpm: number;
  everyBars: number;
  maxBpm: number;
}

export interface GapClickState {
  enabled: boolean;
  playBars: number;
  muteBars: number;
}

/* -------------------------------------------------------------------------- */
/*  Split Context Contracts (Low-Freq Studio vs High-Freq Transport & MIDI)   */
/* -------------------------------------------------------------------------- */

export interface StudioContextValue {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  store: AppStore;
  instrument: InstrumentMode;
  setInstrument: (mode: InstrumentMode) => void;
  soundVoice: SoundVoice;
  setSoundVoice: (v: SoundVoice) => void;
  preferFlats: boolean;
  setPreferFlats: (v: boolean) => void;
  a4Hz: number;
  setA4Hz: (hz: number) => void;
  bpm: number;
  setBpm: (bpm: number) => void;
  beatsPerBar: number;
  setBeatsPerBar: (b: number) => void;
  subdivision: Subdivision;
  setSubdivision: (s: Subdivision) => void;
  beatAccents: BeatAccent[];
  setBeatAccents: (a: BeatAccent[]) => void;
  soundPack: MetroSoundPack;
  setSoundPack: (p: MetroSoundPack) => void;
  polyrhythm: PolyrhythmMode;
  setPolyrhythm: (p: PolyrhythmMode) => void;
  speedTrainer: SpeedTrainerState;
  setSpeedTrainer: (s: SpeedTrainerState) => void;
  gapClick: GapClickState;
  setGapClick: (g: GapClickState) => void;
  metroRunning: boolean;
  toggleMetronome: () => void;
  // Global Background Drone Pad
  droneOn: boolean;
  droneRoot: number;
  droneVol: number;
  droneTimbre: DroneTimbre;
  droneThird: 'none' | 'major' | 'minor';
  setDroneRoot: (r: number) => void;
  setDroneVol: (v: number) => void;
  setDroneTimbre: (t: DroneTimbre) => void;
  setDroneThird: (t: 'none' | 'major' | 'minor') => void;
  toggleDrone: () => void;
  // Cross-tool navigation targets
  selectedChord: { rootPc: number; qualityId: string };
  openChord: (rootPc: number, qualityId: string) => void;
  selectedScale: { rootPc: number; scaleKey: string };
  openScale: (rootPc: number, scaleKey: string) => void;
  transposerDraft: string;
  setTransposerDraft: (txt: string) => void;
  sendToTransposer: (txt: string) => void;
  tunerPresetId: string;
  setTunerPresetId: (presetId: string) => void;
  openTunerPreset: (presetId: string) => void;
  practiceStreak: PracticeStreak;
  // Store mutations
  saveProgression: (prog: SavedProgression) => void;
  deleteProgression: (id: string) => void;
  restoreBuiltInProgressions: () => void;
  saveSong: (song: SongEntry) => void;
  deleteSong: (id: string) => void;
  updateEarBestStreak: (streak: number) => void;
  replaceStore: (next: AppStore) => void;
}

export interface TransportContextValue {
  metroRunning: boolean;
  metroBeat: number;
  metroMutedBar: boolean;
  beatPulseKey: number;
}

export interface MidiContextValue {
  midiConnected: boolean;
  midiInputs: string[];
  midiOutputs: MidiOutputInfo[];
  selectedMidiOutputId: string;
  setSelectedMidiOutputId: (id: string) => void;
  activeMidiNotes: number[];
  sustainDown: boolean;
  lastMidiEvent: MidiNoteEvent | null;
  midiError: string | null;
  connectGlobalMidi: () => Promise<void>;
  disconnectGlobalMidi: () => void;
  sendChordToMidiOut: (midiNotes: number[], durationMs?: number) => void;
}

export type AppContextValue = StudioContextValue & TransportContextValue & MidiContextValue;

const StudioContext = createContext<StudioContextValue | null>(null);
const TransportContext = createContext<TransportContextValue | null>(null);
const MidiContext = createContext<MidiContextValue | null>(null);

const VALID_TABS = new Set<AppTab>([
  'home',
  'tuner',
  'chords',
  'chordbook',
  'transposer',
  'circle',
  'scales',
  'metronome',
  'looper',
  'songwriter',
  'slowdowner',
  'trainer',
  'midi',
  'kalimba',
  'practice',
  'reference',
  'songbook',
  'fxrack',
  'transcriber',
  'microtonal',
  'resynth',
  'bandsync',
  'telemetry',
  'ailabs',
  'aicoach',
  'academy',
  'drummachine',
  'profile',
  'synthfx',
  'takes',
  'session',
  'snapshots',
  'progression',
  'midilearn',
  'deconstructor',
]);

function readTabFromHash(): AppTab {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] as AppTab;
  return VALID_TABS.has(raw) ? raw : 'home';
}

const SAVE_DEBOUNCE_MS = 250;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Single synchronous read of localStorage on mount
  const [store, setStore] = useState<AppStore>(() => loadStore());
  const soundVoice: SoundVoice =
    store.preferences.soundVoice ??
    (store.preferences.instrument === 'piano' ? 'grand-piano' : 'acoustic-guitar');

  const [activeTab, setActiveTabState] = useState<AppTab>(() => readTabFromHash());
  const [tunerPresetId, setTunerPresetId] = useState<string>('guitar-std');
  const [practiceStreak, setPracticeStreak] = useState<PracticeStreak>(() =>
    recordPracticeActivity(readTabFromHash())
  );

  const setActiveTab = useCallback((tab: AppTab) => {
    setActiveTabState(tab);
    setPracticeStreak(recordPracticeActivity(tab));
    if (typeof window !== 'undefined' && window.location.hash !== `#/${tab}`) {
      window.location.hash = `#/${tab}`;
    }
  }, []);

  // Sync browser Back/Forward & shared #/tab deep links
  useEffect(() => {
    const onHashChange = () => {
      const next = readTabFromHash();
      setActiveTabState(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // After a cloud pull, reconnect, or another tab writes localStorage, refresh in-memory studio data.
  useEffect(() => {
    const onSyncApplied = () => {
      setStore(loadStore());
      setPracticeStreak(loadPracticeStreak());
    };
    window.addEventListener(SYNC_APPLIED_EVENT, onSyncApplied);
    return () => window.removeEventListener(SYNC_APPLIED_EVENT, onSyncApplied);
  }, []);

  const openTunerPreset = useCallback(
    (presetId: string) => {
      setTunerPresetId(presetId);
      setActiveTab('tuner');
    },
    [setActiveTab]
  );

  // Metronome configuration (persisted in store.preferences)
  const beatsPerBar = store.preferences.beatsPerBar ?? 4;
  const subdivision: Subdivision = store.preferences.subdivision ?? 1;
  const soundPack: MetroSoundPack = store.preferences.soundPack ?? 'click';
  const polyrhythm: PolyrhythmMode = store.preferences.polyrhythm ?? 'none';

  const [beatAccents, setBeatAccents] = useState<BeatAccent[]>(() => {
    const saved = store.preferences.beatAccents as BeatAccent[] | undefined;
    if (Array.isArray(saved) && saved.length > 0) {
      return Array.from({ length: beatsPerBar }, (_, i) => saved[i] ?? (i === 0 ? 'accent' : 'normal'));
    }
    return Array.from({ length: beatsPerBar }, (_, i) => (i === 0 ? 'accent' : 'normal'));
  });
  const [speedTrainer, setSpeedTrainer] = useState<SpeedTrainerState>(() => ({
    enabled: false,
    stepBpm: 4,
    everyBars: 4,
    maxBpm: 180,
    ...(store.preferences.speedTrainer ?? {}),
  }));
  const [gapClick, setGapClick] = useState<GapClickState>(() => ({
    enabled: false,
    playBars: 3,
    muteBars: 1,
    ...(store.preferences.gapClick ?? {}),
  }));

  // Persist practice settings into store.preferences (skipping redundant writes)
  useEffect(() => {
    setStore(prev => {
      const nextAcc = JSON.stringify(beatAccents);
      const nextSt = JSON.stringify(speedTrainer);
      const nextGc = JSON.stringify(gapClick);
      if (
        JSON.stringify(prev.preferences.beatAccents) === nextAcc &&
        JSON.stringify(prev.preferences.speedTrainer) === nextSt &&
        JSON.stringify(prev.preferences.gapClick) === nextGc
      ) {
        return prev;
      }
      return {
        ...prev,
        preferences: { ...prev.preferences, beatAccents, speedTrainer, gapClick },
      };
    });
  }, [beatAccents, speedTrainer, gapClick]);

  // High-frequency Transport state
  const [metroRunning, setMetroRunning] = useState(false);
  const [metroBeat, setMetroBeat] = useState(0);
  const [metroMutedBar, setMetroMutedBar] = useState(false);
  const [beatPulseKey, setBeatPulseKey] = useState(0);
  const metroRunningRef = useRef(false);

  // Global Drone state (persisted in store.preferences)
  const [droneOn, setDroneOn] = useState(false);
  const droneRoot = store.preferences.droneRoot ?? 0;
  const droneVol = store.preferences.droneVol ?? 0.5;
  const droneTimbre: DroneTimbre = store.preferences.droneTimbre ?? 'pad';
  const droneThird: 'none' | 'major' | 'minor' = store.preferences.droneThird ?? 'none';
  const droneOnRef = useRef(false);

  // High-frequency Web MIDI Hub state
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiInputs, setMidiInputs] = useState<string[]>([]);
  const [midiOutputs, setMidiOutputs] = useState<MidiOutputInfo[]>([]);
  const [selectedMidiOutputId, setSelectedMidiOutputId] = useState('');
  const [activeMidiNotes, setActiveMidiNotes] = useState<number[]>([]);
  const [sustainDown, setSustainDown] = useState(false);
  const [lastMidiEvent, setLastMidiEvent] = useState<MidiNoteEvent | null>(null);
  const [midiError, setMidiError] = useState<string | null>(null);

  const midiConnRef = useRef<MidiHubConnection | null>(null);
  const sustainRef = useRef(false);
  const heldKeysRef = useRef<Set<number>>(new Set());
  const sustainedNotesRef = useRef<Set<number>>(new Set());
  const instrumentRef = useRef(store.preferences.instrument);
  instrumentRef.current = store.preferences.instrument;

  // Cross-tool navigation state
  const [selectedChord, setSelectedChord] = useState({ rootPc: 0, qualityId: 'add9' });
  const [selectedScale, setSelectedScale] = useState({ rootPc: 0, scaleKey: 'Major' });
  const [transposerDraft, setTransposerDraft] = useState(
    () => store.progressions[0]?.content ?? 'C G Am F'
  );

  // Debounced persistence + guaranteed flush on tab hide / close
  const latestStoreRef = useRef(store);
  latestStoreRef.current = store;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStore(latestStoreRef.current);
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [store]);

  useEffect(() => {
    const flushStore = () => saveStore(latestStoreRef.current);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushStore();
    };
    window.addEventListener('pagehide', flushStore);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushStore);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Keep beatAccents length aligned if beatsPerBar changes via cloud sync or snapshot recall
  const activeBeatsPerBar = store.preferences.beatsPerBar ?? 4;
  useEffect(() => {
    setBeatAccents(prev =>
      prev.length === activeBeatsPerBar
        ? prev
        : Array.from(
            { length: activeBeatsPerBar },
            (_, i) => prev[i] ?? (i === 0 ? 'accent' : 'normal')
          )
    );
  }, [activeBeatsPerBar]);

  // Keep screen awake during active metronome or drone practice sessions
  useEffect(() => {
    if (!metroRunning && !droneOn) return;
    let sentinel: WakeLockSentinel | null = null;
    let active = true;
    const acquire = async () => {
      try {
        if (active && 'wakeLock' in navigator && document.visibilityState === 'visible') {
          sentinel = await navigator.wakeLock.request('screen');
        }
      } catch {
        // ignore if battery saver or browser blocks wake lock
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release();
    };
  }, [metroRunning, droneOn]);

  // Sync metronome config
  useEffect(() => {
    sharedMetronome.configure({
      bpm: store.preferences.bpm,
      beatsPerBar,
      subdivision,
      beatAccents,
      soundPack,
      polyrhythm,
      speedTrainer,
      gapClick,
    });
  }, [
    store.preferences.bpm,
    beatsPerBar,
    subdivision,
    beatAccents,
    soundPack,
    polyrhythm,
    speedTrainer,
    gapClick,
  ]);

  // Sync global sound voice
  useEffect(() => {
    setGlobalSoundVoice(soundVoice);
  }, [soundVoice]);

  // Sync A4 calibration to BOTH synth and drone engines
  useEffect(() => {
    setGlobalA4Hz(store.preferences.a4Hz);
    sharedDrone.setA4Hz(store.preferences.a4Hz);
  }, [store.preferences.a4Hz]);

  // Clean up audio & MIDI hardware on unmount
  useEffect(() => {
    return () => {
      sharedMetronome.stop();
      sharedDrone.stop();
      allMidiNotesOff();
      midiConnRef.current?.disconnect();
    };
  }, []);

  /* ------------------------------ MIDI Actions ------------------------------ */

  const connectGlobalMidi = useCallback(async () => {
    setMidiError(null);
    allMidiNotesOff();
    midiConnRef.current?.disconnect();
    const res = await connectGlobalWebMidi(
      ev => {
        setLastMidiEvent(ev);
        if (ev.type === 'on') {
          heldKeysRef.current.add(ev.midi);
          sustainedNotesRef.current.delete(ev.midi);
          setActiveMidiNotes(prev => Array.from(new Set([...prev, ev.midi])).sort((a, b) => a - b));
          midiNoteOn(ev.midi, instrumentRef.current, ev.velocity);
        } else {
          heldKeysRef.current.delete(ev.midi);
          if (sustainRef.current) {
            sustainedNotesRef.current.add(ev.midi);
          } else {
            midiNoteOff(ev.midi);
            setActiveMidiNotes(prev => prev.filter(m => m !== ev.midi));
          }
        }
      },
      ctrl => {
        if (ctrl.type === 'sustain') {
          sustainRef.current = ctrl.down;
          setSustainDown(ctrl.down);
          if (!ctrl.down) {
            sustainedNotesRef.current.forEach(m => {
              if (!heldKeysRef.current.has(m)) midiNoteOff(m);
            });
            sustainedNotesRef.current.clear();
            setActiveMidiNotes(Array.from(heldKeysRef.current).sort((a, b) => a - b));
          }
        }
      },
      (inputs, outputs) => {
        setMidiInputs(inputs);
        setMidiOutputs(outputs);
      },
      cc => handleMidiCc(cc.cc, cc.value, cc.channel)
    );

    if (res.ok) {
      midiConnRef.current = res.connection;
      setMidiConnected(true);
      setMidiInputs(res.connection.inputNames);
      setMidiOutputs(res.connection.outputs);
    } else {
      setMidiError(res.error);
      setMidiConnected(false);
    }
  }, []);

  const disconnectGlobalMidi = useCallback(() => {
    allMidiNotesOff();
    midiConnRef.current?.disconnect();
    midiConnRef.current = null;
    heldKeysRef.current.clear();
    sustainedNotesRef.current.clear();
    setMidiConnected(false);
    setMidiInputs([]);
    setMidiOutputs([]);
    setActiveMidiNotes([]);
    setSustainDown(false);
  }, []);

  const sendChordToMidiOut = useCallback(
    (midiNotes: number[], durationMs = 1800) => {
      if (selectedMidiOutputId && midiConnRef.current) {
        midiConnRef.current.sendChord(selectedMidiOutputId, midiNotes, durationMs);
      }
    },
    [selectedMidiOutputId]
  );

  /* ----------------------------- Studio Actions ----------------------------- */

  const setSoundVoice = useCallback((v: SoundVoice) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, soundVoice: v } }));
  }, []);

  const setInstrument = useCallback((instrument: InstrumentMode) => {
    setStore(prev => {
      const curVoice: SoundVoice =
        prev.preferences.soundVoice ?? (instrument === 'piano' ? 'grand-piano' : 'acoustic-guitar');
      const isGuitarVoice =
        curVoice === 'acoustic-guitar' ||
        curVoice === 'electric-guitar' ||
        curVoice === 'nylon-guitar';
      const isPianoVoice = curVoice === 'grand-piano' || curVoice === 'epiano';
      // Only swap default voice when crossing guitar <-> piano families so custom choices survive
      const nextVoice: SoundVoice =
        instrument === 'piano' && isGuitarVoice
          ? 'grand-piano'
          : instrument === 'guitar' && isPianoVoice
            ? 'acoustic-guitar'
            : curVoice;
      return {
        ...prev,
        preferences: { ...prev.preferences, instrument, soundVoice: nextVoice },
      };
    });
  }, []);

  const setPreferFlats = useCallback((preferFlats: boolean) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, preferFlats } }));
  }, []);

  const setA4Hz = useCallback((hz: number) => {
    const clamped = Math.max(430, Math.min(450, Math.round(hz * 10) / 10));
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, a4Hz: clamped } }));
  }, []);

  const setBpm = useCallback((bpm: number) => {
    const clamped = Math.max(30, Math.min(240, Math.round(bpm)));
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, bpm: clamped } }));
  }, []);

  const setBeatsPerBar = useCallback((b: number) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, beatsPerBar: b } }));
    setBeatAccents(prev =>
      Array.from({ length: b }, (_, i) => prev[i] ?? (i === 0 ? 'accent' : 'normal'))
    );
  }, []);

  const setSubdivision = useCallback((s: Subdivision) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, subdivision: s } }));
  }, []);

  const setSoundPack = useCallback((p: MetroSoundPack) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, soundPack: p } }));
  }, []);

  const setPolyrhythm = useCallback((p: PolyrhythmMode) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, polyrhythm: p } }));
  }, []);

  // StrictMode-safe: audio side effects happen outside setState updaters
  const toggleMetronome = useCallback(() => {
    if (metroRunningRef.current) {
      metroRunningRef.current = false;
      sharedMetronome.stop();
      setMetroRunning(false);
      setMetroMutedBar(false);
    } else {
      metroRunningRef.current = true;
      sharedMetronome.start(
        (beat, _isAcc, isMuted) => {
          setMetroBeat(beat);
          setMetroMutedBar(isMuted);
          setBeatPulseKey(k => k + 1);
        },
        newBpm => setBpm(newBpm)
      );
      setMetroRunning(true);
    }
  }, [setBpm]);

  const setDroneRoot = useCallback(
    (r: number) => {
      setStore(prev => ({ ...prev, preferences: { ...prev.preferences, droneRoot: r } }));
      if (droneOnRef.current) sharedDrone.start(r, droneVol, droneTimbre, droneThird);
    },
    [droneVol, droneTimbre, droneThird]
  );

  const setDroneVol = useCallback((v: number) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, droneVol: v } }));
    if (droneOnRef.current) sharedDrone.setVolume(v);
  }, []);

  const setDroneTimbre = useCallback(
    (t: DroneTimbre) => {
      setStore(prev => ({ ...prev, preferences: { ...prev.preferences, droneTimbre: t } }));
      if (droneOnRef.current) sharedDrone.start(droneRoot, droneVol, t, droneThird);
    },
    [droneRoot, droneVol, droneThird]
  );

  const setDroneThird = useCallback(
    (t: 'none' | 'major' | 'minor') => {
      setStore(prev => ({ ...prev, preferences: { ...prev.preferences, droneThird: t } }));
      if (droneOnRef.current) sharedDrone.start(droneRoot, droneVol, droneTimbre, t);
    },
    [droneRoot, droneVol, droneTimbre]
  );

  // StrictMode-safe: drone side effects happen outside setState updaters
  const toggleDrone = useCallback(() => {
    if (droneOnRef.current) {
      droneOnRef.current = false;
      sharedDrone.stop();
      setDroneOn(false);
    } else {
      droneOnRef.current = true;
      sharedDrone.start(droneRoot, droneVol, droneTimbre, droneThird);
      setDroneOn(true);
    }
  }, [droneRoot, droneVol, droneTimbre, droneThird]);

  const openChord = useCallback(
    (rootPc: number, qualityId: string) => {
      setSelectedChord({ rootPc, qualityId });
      setActiveTab('chords');
    },
    [setActiveTab]
  );

  const openScale = useCallback(
    (rootPc: number, scaleKey: string) => {
      setSelectedScale({ rootPc, scaleKey });
      setActiveTab('scales');
    },
    [setActiveTab]
  );

  const sendToTransposer = useCallback(
    (txt: string) => {
      setTransposerDraft(txt);
      setActiveTab('transposer');
    },
    [setActiveTab]
  );

  const saveProgression = useCallback((prog: SavedProgression) => {
    setStore(prev => {
      const idx = prev.progressions.findIndex(p => p.id === prog.id);
      const next =
        idx >= 0
          ? prev.progressions.map(p => (p.id === prog.id ? prog : p))
          : [prog, ...prev.progressions];
      return { ...prev, progressions: next };
    });
  }, []);

  const deleteProgression = useCallback((id: string) => {
    setStore(prev => ({
      ...prev,
      progressions: prev.progressions.filter(p => p.id !== id),
    }));
  }, []);

  const restoreBuiltInProgressions = useCallback(() => {
    setStore(prev => ({
      ...prev,
      progressions: restoreDefaultProgressions(prev.progressions),
    }));
  }, []);

  const saveSong = useCallback((song: SongEntry) => {
    setStore(prev => {
      const idx = prev.songs.findIndex(s => s.id === song.id);
      const next =
        idx >= 0 ? prev.songs.map(s => (s.id === song.id ? song : s)) : [song, ...prev.songs];
      return { ...prev, songs: next };
    });
  }, []);

  const deleteSong = useCallback((id: string) => {
    setStore(prev => ({
      ...prev,
      songs: prev.songs.filter(s => s.id !== id),
    }));
  }, []);

  const updateEarBestStreak = useCallback((streak: number) => {
    setStore(prev => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        earBestStreak: Math.max(prev.preferences.earBestStreak, streak),
      },
    }));
  }, []);

  const replaceStore = useCallback((next: AppStore) => {
    setStore(next);
  }, []);

  /* --------------------------- Memoized Providers --------------------------- */

  const studioValue = useMemo<StudioContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      store,
      instrument: store.preferences.instrument,
      setInstrument,
      soundVoice,
      setSoundVoice,
      preferFlats: store.preferences.preferFlats,
      setPreferFlats,
      a4Hz: store.preferences.a4Hz,
      setA4Hz,
      bpm: store.preferences.bpm,
      setBpm,
      beatsPerBar,
      setBeatsPerBar,
      subdivision,
      setSubdivision,
      beatAccents,
      setBeatAccents,
      soundPack,
      setSoundPack,
      polyrhythm,
      setPolyrhythm,
      speedTrainer,
      setSpeedTrainer,
      gapClick,
      setGapClick,
      metroRunning,
      toggleMetronome,
      droneOn,
      droneRoot,
      droneVol,
      droneTimbre,
      droneThird,
      setDroneRoot,
      setDroneVol,
      setDroneTimbre,
      setDroneThird,
      toggleDrone,
      selectedChord,
      openChord,
      selectedScale,
      openScale,
      transposerDraft,
      setTransposerDraft,
      sendToTransposer,
      tunerPresetId,
      setTunerPresetId,
      openTunerPreset,
      practiceStreak,
      saveProgression,
      deleteProgression,
      restoreBuiltInProgressions,
      saveSong,
      deleteSong,
      updateEarBestStreak,
      replaceStore,
    }),
    [
      activeTab,
      setActiveTab,
      store,
      setInstrument,
      soundVoice,
      setSoundVoice,
      setPreferFlats,
      setA4Hz,
      setBpm,
      beatsPerBar,
      setBeatsPerBar,
      subdivision,
      setSubdivision,
      beatAccents,
      soundPack,
      setSoundPack,
      polyrhythm,
      setPolyrhythm,
      speedTrainer,
      gapClick,
      metroRunning,
      toggleMetronome,
      droneOn,
      droneRoot,
      droneVol,
      droneTimbre,
      droneThird,
      setDroneRoot,
      setDroneVol,
      setDroneTimbre,
      setDroneThird,
      toggleDrone,
      selectedChord,
      openChord,
      selectedScale,
      openScale,
      transposerDraft,
      sendToTransposer,
      tunerPresetId,
      openTunerPreset,
      practiceStreak,
      saveProgression,
      deleteProgression,
      restoreBuiltInProgressions,
      saveSong,
      deleteSong,
      updateEarBestStreak,
      replaceStore,
    ]
  );

  const transportValue = useMemo<TransportContextValue>(
    () => ({
      metroRunning,
      metroBeat,
      metroMutedBar,
      beatPulseKey,
    }),
    [metroRunning, metroBeat, metroMutedBar, beatPulseKey]
  );

  const midiValue = useMemo<MidiContextValue>(
    () => ({
      midiConnected,
      midiInputs,
      midiOutputs,
      selectedMidiOutputId,
      setSelectedMidiOutputId,
      activeMidiNotes,
      sustainDown,
      lastMidiEvent,
      midiError,
      connectGlobalMidi,
      disconnectGlobalMidi,
      sendChordToMidiOut,
    }),
    [
      midiConnected,
      midiInputs,
      midiOutputs,
      selectedMidiOutputId,
      activeMidiNotes,
      sustainDown,
      lastMidiEvent,
      midiError,
      connectGlobalMidi,
      disconnectGlobalMidi,
      sendChordToMidiOut,
    ]
  );

  return (
    <StudioContext.Provider value={studioValue}>
      <TransportContext.Provider value={transportValue}>
        <MidiContext.Provider value={midiValue}>{children}</MidiContext.Provider>
      </TransportContext.Provider>
    </StudioContext.Provider>
  );
};

/* -------------------------------------------------------------------------- */
/*  Granular Hooks (use these to eliminate unnecessary re-renders)            */
/* -------------------------------------------------------------------------- */

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside AppProvider');
  return ctx;
}

export function useTransport(): TransportContextValue {
  const ctx = useContext(TransportContext);
  if (!ctx) throw new Error('useTransport must be used inside AppProvider');
  return ctx;
}

export function useMidi(): MidiContextValue {
  const ctx = useContext(MidiContext);
  if (!ctx) throw new Error('useMidi must be used inside AppProvider');
  return ctx;
}

/**
 * Backwards-compatible combined hook.
 * Prefer `useStudio()` for components that don't need live beat pulses or MIDI notes.
 */
export function useApp(): AppContextValue {
  const studio = useStudio();
  const transport = useTransport();
  const midi = useMidi();
  return useMemo(() => ({ ...studio, ...transport, ...midi }), [studio, transport, midi]);
}
