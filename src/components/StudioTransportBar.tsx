import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, Radio, Usb, Palette, Minus, Plus, Cloud, CloudOff, VolumeX } from 'lucide-react';
import { useMidi, useStudio, useTransport } from '../context/AppContext';
import {
  applyStudioTheme,
  cycleStudioTheme,
  readStoredTheme,
  STUDIO_THEMES,
  THEME_CHANGED_EVENT,
  type StudioThemeId,
} from '../studio/themes';
import { getSyncStatus, subscribeSyncStatus, type SyncStatus } from '../sync/engine';
import { useSyncRefresh } from '../sync/refresh';
import { SHARP_NOTES } from '../theory/notes';

export const StudioTransportBar: React.FC = () => {
  const {
    bpm,
    setBpm,
    a4Hz,
    droneOn,
    droneRoot,
    toggleDrone,
    toggleMetronome,
    setActiveTab,
  } = useStudio();
  const { metroRunning, metroBeat, beatPulseKey } = useTransport();
  const { midiConnected } = useMidi();

  const [theme, setTheme] = useState<StudioThemeId>(() => readStoredTheme());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => getSyncStatus());

  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onTheme = (e: Event) => {
      const next = (e as CustomEvent<StudioThemeId>).detail;
      if (next) setTheme(next);
    };
    window.addEventListener(THEME_CHANGED_EVENT, onTheme);
    return () => window.removeEventListener(THEME_CHANGED_EVENT, onTheme);
  }, []);

  useEffect(() => subscribeSyncStatus(setSyncStatus), []);

  useSyncRefresh(() => {
    const stored = readStoredTheme();
    setTheme(stored);
    document.documentElement.setAttribute('data-theme', stored);
  });

  const chooseTheme = (next: StudioThemeId) => {
    setTheme(next);
    applyStudioTheme(next, true);
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter(t => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent.slice(-6);
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) sum += recent[i] - recent[i - 1];
      const avgMs = sum / (recent.length - 1);
      const est = Math.round(60000 / avgMs);
      if (est >= 30 && est <= 240) setBpm(est);
    }
  };

  const anyAudioActive = metroRunning || droneOn;

  const stopAllGlobalAudio = () => {
    if (metroRunning) toggleMetronome();
    if (droneOn) toggleDrone();
  };

  return (
    <div className="sticky top-[calc(3.35rem+env(safe-area-inset-top))] md:top-3 z-20 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-3 glass rounded-2xl px-2.5 md:px-3.5 py-2 mb-4 border border-cyan-500/25 shadow-lg">
      {/* Left: Hardware LCD Metronome & Tap Tempo */}
      <div className="flex items-center gap-1.5 md:gap-2.5">
        <button
          onClick={toggleMetronome}
          className={`touch-target px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            metroRunning
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-cyan-400'
          }`}
          title="Start / Stop Metronome (Alt+M)"
        >
          {metroRunning ? (
            <Square className="w-3 h-3 fill-current" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>Click</span>
        </button>

        {/* 8-Segment Theme-Aware Hardware VU / Beat Meter */}
        <div
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-black/60 border border-white/10"
          title="Live Beat & Hardware Level Meter"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map(idx => {
            const beatSlot = metroBeat % 4;
            const lit = metroRunning && idx <= beatSlot * 2 + 1;
            const segColor =
              idx >= 6
                ? 'var(--sonic-meter-hi)'
                : idx >= 3
                  ? 'var(--sonic-meter-mid)'
                  : 'var(--sonic-meter-low)';
            return (
              <span
                key={`${idx}-${lit ? beatPulseKey : 'off'}`}
                className="w-1.5 h-3.5 rounded-xs transition-all"
                style={{
                  backgroundColor: lit ? segColor : 'rgba(148, 163, 184, 0.16)',
                  boxShadow: lit ? `0 0 var(--sonic-glow) ${segColor}` : 'none',
                }}
              />
            );
          })}
        </div>

        {/* LCD BPM Readout */}
        <div className="flex items-center gap-1 bg-black/50 border border-slate-800 rounded-xl px-1.5 py-0.5">
          <button
            onClick={() => setBpm(bpm - 1)}
            className="text-slate-300 hover:text-white p-1.5 cursor-pointer"
            aria-label="Decrease BPM by 1"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="font-mono text-xs font-black neon-cyan px-1 min-w-[60px] text-center">
            {bpm} BPM
          </span>
          <button
            onClick={() => setBpm(bpm + 1)}
            className="text-slate-300 hover:text-white p-1.5 cursor-pointer"
            aria-label="Increase BPM by 1"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <button
          onClick={handleTapTempo}
          className="touch-target px-2.5 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-[11px] font-semibold text-slate-200 cursor-pointer transition"
          title="Tap repeatedly to set global BPM"
        >
          Tap
        </button>

        {anyAudioActive && (
          <button
            onClick={stopAllGlobalAudio}
            className="touch-target px-2.5 py-1.5 rounded-xl border border-rose-400/60 bg-rose-500/20 hover:bg-rose-500/30 text-[11px] font-bold text-rose-200 flex items-center gap-1 cursor-pointer transition"
            title="Stop Metronome & Drone"
          >
            <VolumeX className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Stop</span>
          </button>
        )}
      </div>

      {/* Center: Drone LED + A4 Calibration + MIDI + Cloud Sync Status */}
      <div className="hidden md:flex items-center gap-2 text-[11px] font-mono">
        <button
          onClick={toggleDrone}
          className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition ${
            droneOn
              ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
              : 'border-slate-800 bg-black/40 text-slate-300 hover:text-white'
          }`}
          title="Toggle Background Drone Pad (Alt+D)"
        >
          <Radio className={`w-3 h-3 ${droneOn ? 'animate-pulse text-fuchsia-300' : ''}`} />
          <span>Drone: {SHARP_NOTES[droneRoot]}</span>
        </button>

        <button
          onClick={() => setActiveTab('tuner')}
          className="px-2.5 py-1.5 rounded-xl border border-slate-800 bg-black/40 text-slate-300 hover:border-cyan-400/50 cursor-pointer transition"
          title="A4 Reference Calibration (click to open Tuner)"
        >
          A4={a4Hz}Hz
        </button>

        <button
          onClick={() => setActiveTab('midi')}
          className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition ${
            midiConnected
              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-800 bg-black/40 text-slate-300 hover:text-white'
          }`}
          title="Global Web MIDI Status"
        >
          <Usb className="w-3 h-3" />
          <span>{midiConnected ? 'MIDI Live' : 'MIDI'}</span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition ${
            syncStatus.signedIn
              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              : 'border-slate-800 bg-black/40 text-slate-300 hover:border-cyan-400/50'
          }`}
          title={syncStatus.signedIn ? 'Cloud Sync Active' : 'Local Offline Mode (click to sign in)'}
        >
          {syncStatus.signedIn ? (
            <Cloud className={`w-3 h-3 ${syncStatus.syncing ? 'animate-pulse text-cyan-300' : 'text-emerald-300'}`} />
          ) : (
            <CloudOff className="w-3 h-3 text-slate-400" />
          )}
          <span>{syncStatus.syncing ? 'Syncing' : syncStatus.signedIn ? 'Synced' : 'Local'}</span>
        </button>
      </div>

      {/* Right: 5-Skin Studio Theme Switcher (Desktop swatches + Mobile cycle button) */}
      <div className="flex items-center gap-1.5" title="Switch Studio Visual Theme">
        <button
          type="button"
          onClick={() => setTheme(cycleStudioTheme(theme))}
          className="md:hidden touch-target px-2.5 py-1.5 rounded-xl border border-slate-700 bg-black/50 text-[11px] font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
          aria-label="Switch Studio Visual Theme"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/60"
            style={{ backgroundColor: STUDIO_THEMES.find(t => t.id === theme)?.dot ?? '#00f0ff' }}
          />
          <span>{STUDIO_THEMES.find(t => t.id === theme)?.shortName ?? 'Theme'}</span>
        </button>

        <div className="hidden md:flex items-center gap-1 shrink-0">
          <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5 shrink-0" />
          {STUDIO_THEMES.map(t => (
            <button
              key={t.id}
              onClick={() => chooseTheme(t.id)}
              title={`${t.name} — ${t.tagline}`}
              aria-label={`Switch theme to ${t.name}`}
              className={`px-2 py-1 rounded-full border text-[10px] font-mono font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1 shrink-0 ${
                theme === t.id
                  ? 'border-white/80 bg-white/10 text-white scale-105'
                  : 'border-slate-700/80 bg-black/35 text-slate-300 opacity-75 hover:opacity-100'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: t.dot }}
              />
              <span className="hidden 2xl:inline">{t.shortName}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
