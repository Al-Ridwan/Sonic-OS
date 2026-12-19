import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { sharedDrone, type DroneTimbre } from '../audio/drone';
import {
  sharedMetronome,
  type BeatAccent,
  type MetroSoundPack,
  type PolyrhythmMode,
  type Subdivision,
} from '../audio/metronome';
import {
  playSingleNote,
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
import {
  loadStore,
  recordPracticeActivity,
  restoreDefaultProgressions,
  saveStore,
  type AppStore,
  type PracticeStreak,
  type SavedProgression,
  type SongEntry,
} from '../storage/store';

export type AppTab =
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
  | 'songbook';

interface SpeedTrainerState {
  enabled: boolean;
  stepBpm: number;
  everyBars: number;
  maxBpm: number;
}

interface GapClickState {
  enabled: boolean;
  playBars: number;
  muteBars: number;
}

interface AppContextValue {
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
  metroBeat: number;
  metroMutedBar: boolean;
  beatPulseKey: number;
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
  // Global Web MIDI Hub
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

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<AppStore>(() => loadStore());
  const [soundVoice, setSoundVoiceState] = useState<SoundVoice>(() =>
    loadStore().preferences.instrument === 'piano' ? 'grand-piano' : 'acoustic-guitar'
  );
  const [activeTab, setActiveTabState] = useState<AppTab>('tuner');
  const [tunerPresetId, setTunerPresetId] = useState<string>('guitar-std');
  const [practiceStreak, setPracticeStreak] = useState<PracticeStreak>(() =>
    recordPracticeActivity('tuner')
  );
  const setActiveTab = useCallback((tab: AppTab) => {
    setActiveTabState(tab);
    setPracticeStreak(recordPracticeActivity(tab));
  }, []);
  const openTunerPreset = useCallback(
    (presetId: string) => {
      setTunerPresetId(presetId);
      setActiveTab('tuner');
    },
    [setActiveTab]
  );
  const [beatsPerBar, setBeatsPerBarState] = useState(4);
  const [subdivision, setSubdivisionState] = useState<Subdivision>(1);
  const [beatAccents, setBeatAccents] = useState<BeatAccent[]>(['accent', 'normal', 'normal', 'normal']);
  const [soundPack, setSoundPack] = useState<MetroSoundPack>('click');
  const [polyrhythm, setPolyrhythm] = useState<PolyrhythmMode>('none');
  const [speedTrainer, setSpeedTrainer] = useState<SpeedTrainerState>({
    enabled: false,
    stepBpm: 4,
    everyBars: 4,
    maxBpm: 180,
  });
  const [gapClick, setGapClick] = useState<GapClickState>({
    enabled: false,
    playBars: 3,
    muteBars: 1,
  });

  const [metroRunning, setMetroRunning] = useState(false);
  const [metroBeat, setMetroBeat] = useState(0);
  const [metroMutedBar, setMetroMutedBar] = useState(false);
  const [beatPulseKey, setBeatPulseKey] = useState(0);

  // Global Drone state
  const [droneOn, setDroneOn] = useState(false);
  const [droneRoot, setDroneRootState] = useState(0);
  const [droneVol, setDroneVolState] = useState(0.5);
  const [droneTimbre, setDroneTimbreState] = useState<DroneTimbre>('pad');
  const [droneThird, setDroneThirdState] = useState<'none' | 'major' | 'minor'>('none');

  // Global Web MIDI Hub state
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
  const instrumentRef = useRef(store.preferences.instrument);
  instrumentRef.current = store.preferences.instrument;

  const [selectedChord, setSelectedChord] = useState({ rootPc: 0, qualityId: 'add9' });
  const [selectedScale, setSelectedScale] = useState({ rootPc: 0, scaleKey: 'Major' });
  const [transposerDraft, setTransposerDraft] = useState(
    () => store.progressions[0]?.content ?? 'C G Am F'
  );

  useEffect(() => {
    saveStore(store);
  }, [store]);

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
  }, [store.preferences.bpm, beatsPerBar, subdivision, beatAccents, soundPack, polyrhythm, speedTrainer, gapClick]);

  useEffect(() => {
    return () => {
      sharedMetronome.stop();
      sharedDrone.stop();
      midiConnRef.current?.disconnect();
    };
  }, []);

  const connectGlobalMidi = useCallback(async () => {
    setMidiError(null);
    midiConnRef.current?.disconnect();
    const res = await connectGlobalWebMidi(
      ev => {
        setLastMidiEvent(ev);
        if (ev.type === 'on') {
          heldKeysRef.current.add(ev.midi);
          setActiveMidiNotes(prev => Array.from(new Set([...prev, ev.midi])).sort((a, b) => a - b));
          playSingleNote(ev.midi, instrumentRef.current, 2.6, Math.max(0.06, (ev.velocity / 127) * 0.18));
        } else {
          heldKeysRef.current.delete(ev.midi);
          if (!sustainRef.current) {
            setActiveMidiNotes(prev => prev.filter(m => m !== ev.midi));
          }
        }
      },
      ctrl => {
        if (ctrl.type === 'sustain') {
          sustainRef.current = ctrl.down;
          setSustainDown(ctrl.down);
          if (!ctrl.down) {
            setActiveMidiNotes(Array.from(heldKeysRef.current).sort((a, b) => a - b));
          }
        }
      },
      (inputs, outputs) => {
        setMidiInputs(inputs);
        setMidiOutputs(outputs);
      }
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
    midiConnRef.current?.disconnect();
    midiConnRef.current = null;
    heldKeysRef.current.clear();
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

  useEffect(() => {
    setGlobalSoundVoice(soundVoice);
  }, [soundVoice]);

  const setSoundVoice = useCallback((v: SoundVoice) => {
    setSoundVoiceState(v);
  }, []);

  const setInstrument = useCallback((instrument: InstrumentMode) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, instrument } }));
    setSoundVoiceState(instrument === 'piano' ? 'grand-piano' : 'acoustic-guitar');
  }, []);

  const setPreferFlats = useCallback((preferFlats: boolean) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, preferFlats } }));
  }, []);

  const setA4Hz = useCallback((hz: number) => {
    const clamped = Math.max(430, Math.min(450, Math.round(hz)));
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, a4Hz: clamped } }));
  }, []);

  const setBpm = useCallback((bpm: number) => {
    const clamped = Math.max(30, Math.min(240, Math.round(bpm)));
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, bpm: clamped } }));
  }, []);

  const setBeatsPerBar = useCallback((b: number) => {
    setBeatsPerBarState(b);
    setBeatAccents(prev =>
      Array.from({ length: b }, (_, i) => prev[i] ?? (i === 0 ? 'accent' : 'normal'))
    );
  }, []);

  const setSubdivision = useCallback((s: Subdivision) => {
    setSubdivisionState(s);
  }, []);

  const toggleMetronome = useCallback(() => {
    setMetroRunning(prev => {
      if (prev) {
        sharedMetronome.stop();
        setMetroMutedBar(false);
        return false;
      } else {
        sharedMetronome.start(
          (beat, _isAcc, isMuted) => {
            setMetroBeat(beat);
            setMetroMutedBar(isMuted);
            setBeatPulseKey(k => k + 1);
          },
          newBpm => setBpm(newBpm)
        );
        return true;
      }
    });
  }, [setBpm]);

  const setDroneRoot = useCallback(
    (r: number) => {
      setDroneRootState(r);
      if (droneOn) sharedDrone.start(r, droneVol, droneTimbre, droneThird);
    },
    [droneOn, droneVol, droneTimbre, droneThird]
  );

  const setDroneVol = useCallback(
    (v: number) => {
      setDroneVolState(v);
      if (droneOn) sharedDrone.setVolume(v);
    },
    [droneOn]
  );

  const setDroneTimbre = useCallback(
    (t: DroneTimbre) => {
      setDroneTimbreState(t);
      if (droneOn) sharedDrone.start(droneRoot, droneVol, t, droneThird);
    },
    [droneOn, droneRoot, droneVol, droneThird]
  );

  const setDroneThird = useCallback(
    (t: 'none' | 'major' | 'minor') => {
      setDroneThirdState(t);
      if (droneOn) sharedDrone.start(droneRoot, droneVol, droneTimbre, t);
    },
    [droneOn, droneRoot, droneVol, droneTimbre]
  );

  const toggleDrone = useCallback(() => {
    setDroneOn(prev => {
      if (prev) {
        sharedDrone.stop();
        return false;
      }
      sharedDrone.start(droneRoot, droneVol, droneTimbre, droneThird);
      return true;
    });
  }, [droneRoot, droneVol, droneTimbre, droneThird]);

  const openChord = useCallback((rootPc: number, qualityId: string) => {
    setSelectedChord({ rootPc, qualityId });
    setActiveTab('chords');
  }, []);

  const openScale = useCallback((rootPc: number, scaleKey: string) => {
    setSelectedScale({ rootPc, scaleKey });
    setActiveTab('scales');
  }, []);

  const sendToTransposer = useCallback((txt: string) => {
    setTransposerDraft(txt);
    setActiveTab('transposer');
  }, []);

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

  return (
    <AppContext.Provider
      value={{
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
        metroBeat,
        metroMutedBar,
        beatPulseKey,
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
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
