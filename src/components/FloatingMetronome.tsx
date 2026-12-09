import React from 'react';
import { Square, Minus, Plus, Radio } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SHARP_NOTES } from '../theory/notes';

export const FloatingMetronome: React.FC = () => {
  const {
    metroRunning,
    activeTab,
    bpm,
    setBpm,
    toggleMetronome,
    setActiveTab,
    metroBeat,
    beatPulseKey,
    droneOn,
    droneRoot,
    toggleDrone,
  } = useApp();

  const showMetro = metroRunning && activeTab !== 'metronome';
  const showDrone = droneOn && activeTab !== 'practice';

  if (!showMetro && !showDrone) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col items-end gap-2">
      {showDrone && (
        <div
          className="glass rounded-2xl px-3.5 py-2 border-fuchsia-400/50 flex items-center gap-3"
          style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.55), 0 0 18px rgba(208,120,255,0.22)' }}
        >
          <Radio className="w-4 h-4 text-fuchsia-400 animate-pulse" />
          <button
            onClick={() => setActiveTab('practice')}
            className="text-left cursor-pointer"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-400 leading-none">
              Drone Pad
            </div>
            <div className="text-sm font-mono font-bold neon-violet leading-tight">
              Key: {SHARP_NOTES[droneRoot]}
            </div>
          </button>
          <button
            onClick={toggleDrone}
            className="px-2.5 h-7 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-300 text-xs font-semibold hover:bg-rose-500/30 cursor-pointer"
          >
            Stop
          </button>
        </div>
      )}

      {showMetro && (
        <div
          className="glass rounded-2xl px-3.5 py-2.5 border-cyan-400/50 flex items-center gap-3"
          style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.6), 0 0 20px rgba(0,240,255,0.22)' }}
        >
          <div
            key={beatPulseKey}
            className={`w-3.5 h-3.5 rounded-full animate-beat ${
              metroBeat === 0
                ? 'bg-fuchsia-400 shadow-[0_0_12px_#d078ff]'
                : 'bg-emerald-400 shadow-[0_0_12px_#00ff9d]'
            }`}
          />
          <button
            onClick={() => setActiveTab('metronome')}
            className="text-left hover:opacity-90 transition cursor-pointer"
            title="Open Metronome"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-400 leading-none">
              Metronome
            </div>
            <div className="text-sm font-mono font-bold neon-cyan leading-tight">{bpm} BPM</div>
          </button>

          <div className="flex items-center gap-1 border-l border-slate-700/80 pl-2.5">
            <button
              onClick={() => setBpm(bpm - 5)}
              className="w-7 h-7 rounded-lg bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="Decrease BPM by 5"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setBpm(bpm + 5)}
              className="w-7 h-7 rounded-lg bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="Increase BPM by 5"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={toggleMetronome}
              className="ml-0.5 px-2.5 h-7 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-300 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              aria-label="Stop Metronome"
            >
              <Square className="w-3 h-3 fill-current" /> Stop
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
