import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, Radio, Usb, Palette, Minus, Plus } from 'lucide-react';
import { useMidi, useStudio, useTransport } from '../context/AppContext';
import { useSyncRefresh } from '../sync/refresh';
import { SHARP_NOTES } from '../theory/notes';

export type StudioThemeId = 'cyber' | 'analog' | 'emerald' | 'oled';

const THEME_STORAGE_KEY = 'sonic-os-theme-v1';

const STUDIO_THEMES: { id: StudioThemeId; label: string; dot: string }[] = [
  { id: 'cyber', label: 'Cyber Obsidian', dot: '#00f0ff' },
  { id: 'analog', label: 'Analog Warmth', dot: '#ffb020' },
  { id: 'emerald', label: 'Mastering Emerald', dot: '#00ff9d' },
  { id: 'oled', label: 'Pure OLED Black', dot: '#ffffff' },
];

function readStoredTheme(): StudioThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as StudioThemeId | null;
    return saved && STUDIO_THEMES.some(t => t.id === saved) ? saved : 'cyber';
  } catch {
    return 'cyber';
  }
}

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

  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useSyncRefresh(() => {
    setTheme(readStoredTheme());
  });

  const chooseTheme = (next: StudioThemeId) => {
    setTheme(next);
    if (next === theme) return;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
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

  return (
    <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-3 glass rounded-2xl px-2.5 md:px-3.5 py-2 mb-4 border border-cyan-500/25">
      {/* Left: Hardware LCD Metronome & Tap Tempo */}
      <div className="flex items-center gap-2 md:gap-2.5">
        <button
          onClick={toggleMetronome}
          className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
            metroRunning
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-cyan-400'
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

        {/* 4-Beat Hardware Sequencer LEDs */}
        <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-black/50 border border-slate-800" title="Live Beat Sequencer">
          {[0, 1, 2, 3].map(idx => {
            const lit = metroRunning && metroBeat % 4 === idx;
            return (
              <span
                key={`${idx}-${lit ? beatPulseKey : 'off'}`}
                className={`w-2.5 h-3.5 rounded-sm transition-all ${
                  lit
                    ? idx === 0
                      ? 'bg-fuchsia-400 shadow-[0_0_10px_#d078ff]'
                      : 'bg-emerald-400 shadow-[0_0_10px_#00ff9d]'
                    : 'bg-slate-800'
                }`}
              />
            );
          })}
        </div>

        {/* LCD BPM Readout */}
        <div className="flex items-center gap-1 bg-black/50 border border-slate-800 rounded-xl px-2 py-0.5">
          <button
            onClick={() => setBpm(bpm - 1)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            aria-label="Decrease BPM by 1"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="font-mono text-xs font-black neon-cyan px-1 min-w-[60px] text-center">
            {bpm} BPM
          </span>
          <button
            onClick={() => setBpm(bpm + 1)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            aria-label="Increase BPM by 1"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <button
          onClick={handleTapTempo}
          className="px-2.5 py-1 rounded-xl border border-slate-700 hover:border-cyan-400 text-[11px] font-semibold text-slate-200 cursor-pointer"
          title="Tap repeatedly to set global BPM"
        >
          Tap
        </button>
      </div>

      {/* Center: Drone LED + A4 Calibration + MIDI Status */}
      <div className="hidden md:flex items-center gap-2 text-[11px] font-mono">
        <button
          onClick={toggleDrone}
          className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 cursor-pointer ${
            droneOn
              ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
              : 'border-slate-800 bg-black/40 text-slate-400 hover:text-slate-200'
          }`}
          title="Toggle Background Drone Pad (Alt+D)"
        >
          <Radio className={`w-3 h-3 ${droneOn ? 'animate-pulse text-fuchsia-300' : ''}`} />
          <span>Drone: {SHARP_NOTES[droneRoot]}</span>
        </button>

        <button
          onClick={() => setActiveTab('tuner')}
          className="px-2.5 py-1 rounded-xl border border-slate-800 bg-black/40 text-slate-300 hover:border-cyan-400/50 cursor-pointer"
          title="A4 Reference Calibration (click to open Tuner)"
        >
          A4={a4Hz}Hz
        </button>

        <button
          onClick={() => setActiveTab('midi')}
          className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 cursor-pointer ${
            midiConnected
              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-800 bg-black/40 text-slate-400 hover:text-slate-200'
          }`}
          title="Global Web MIDI Status"
        >
          <Usb className="w-3 h-3" />
          <span>{midiConnected ? 'MIDI Live' : 'MIDI'}</span>
        </button>
      </div>

      {/* Right: 4-Theme Studio Swatch Switcher */}
      <div className="hidden md:flex items-center gap-1.5" title="Switch Studio Hardware Theme">
        <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
        {STUDIO_THEMES.map(t => (
          <button
            key={t.id}
            onClick={() => chooseTheme(t.id)}
            title={t.label}
            aria-label={`Switch theme to ${t.label}`}
            className={`w-5 h-5 rounded-full border-2 transition cursor-pointer flex items-center justify-center ${
              theme === t.id ? 'border-white scale-110' : 'border-slate-700 opacity-70 hover:opacity-100'
            }`}
            style={{ backgroundColor: t.dot }}
          />
        ))}
      </div>
    </div>
  );
};
