import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { sharedMetronome, type Subdivision } from '../audio/metronome';
import type { InstrumentMode } from '../audio/synth';
import {
  loadStore,
  restoreDefaultProgressions,
  saveStore,
  type AppStore,
  type SavedProgression,
  type SongEntry,
} from '../storage/store';

export type AppTab =
  | 'tuner'
  | 'chords'
  | 'transposer'
  | 'circle'
  | 'scales'
  | 'metronome'
  | 'practice'
  | 'reference'
  | 'songbook';

interface AppContextValue {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  store: AppStore;
  instrument: InstrumentMode;
  setInstrument: (mode: InstrumentMode) => void;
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
  metroRunning: boolean;
  metroBeat: number;
  beatPulseKey: number;
  toggleMetronome: () => void;
  // Cross-tool navigation targets
  selectedChord: { rootPc: number; qualityId: string };
  openChord: (rootPc: number, qualityId: string) => void;
  selectedScale: { rootPc: number; scaleKey: string };
  openScale: (rootPc: number, scaleKey: string) => void;
  transposerDraft: string;
  setTransposerDraft: (txt: string) => void;
  sendToTransposer: (txt: string) => void;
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
  const [activeTab, setActiveTab] = useState<AppTab>('tuner');
  const [beatsPerBar, setBeatsPerBarState] = useState(4);
  const [subdivision, setSubdivisionState] = useState<Subdivision>(1);
  const [metroRunning, setMetroRunning] = useState(false);
  const [metroBeat, setMetroBeat] = useState(0);
  const [beatPulseKey, setBeatPulseKey] = useState(0);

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
    });
  }, [store.preferences.bpm, beatsPerBar, subdivision]);

  useEffect(() => {
    return () => {
      sharedMetronome.stop();
    };
  }, []);

  const setInstrument = useCallback((instrument: InstrumentMode) => {
    setStore(prev => ({ ...prev, preferences: { ...prev.preferences, instrument } }));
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
  }, []);

  const setSubdivision = useCallback((s: Subdivision) => {
    setSubdivisionState(s);
  }, []);

  const toggleMetronome = useCallback(() => {
    setMetroRunning(prev => {
      if (prev) {
        sharedMetronome.stop();
        return false;
      } else {
        sharedMetronome.start(beat => {
          setMetroBeat(beat);
          setBeatPulseKey(k => k + 1);
        });
        return true;
      }
    });
  }, []);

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
        metroRunning,
        metroBeat,
        beatPulseKey,
        toggleMetronome,
        selectedChord,
        openChord,
        selectedScale,
        openScale,
        transposerDraft,
        setTransposerDraft,
        sendToTransposer,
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
