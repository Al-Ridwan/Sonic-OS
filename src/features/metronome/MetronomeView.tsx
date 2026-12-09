import React, { useRef } from 'react';
import { Play, Square, Hand } from 'lucide-react';
import type { Subdivision } from '../../audio/metronome';
import { useApp } from '../../context/AppContext';

const TIME_SIGNATURES = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '5/4', beats: 5 },
  { label: '6/8', beats: 6 },
];

export const MetronomeView: React.FC = () => {
  const {
    bpm,
    setBpm,
    beatsPerBar,
    setBeatsPerBar,
    subdivision,
    setSubdivision,
    metroRunning,
    metroBeat,
    toggleMetronome,
  } = useApp();

  const tapsRef = useRef<number[]>([]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapsRef.current.filter(t => now - t < 2500);
    recent.push(now);
    if (recent.length > 5) recent.shift();
    tapsRef.current = recent;

    if (recent.length >= 2) {
      let total = 0;
      for (let i = 1; i < recent.length; i++) total += recent[i] - recent[i - 1];
      const avgMs = total / (recent.length - 1);
      setBpm(Math.round(60000 / avgMs));
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">Metronome &amp; Tap Tempo</h1>
        <p className="text-xs text-slate-400">
          Sample-accurate Web Audio lookahead scheduler &bull; keeps running in the background with a floating pop-up controller when you switch tabs
        </p>
      </div>

      <div className="glass rounded-2xl p-6 max-w-xl mx-auto space-y-6 text-center">
        {/* Beat LEDs */}
        <div className="flex justify-center gap-3.5">
          {Array.from({ length: beatsPerBar }).map((_, b) => {
            const active = metroRunning && metroBeat === b;
            return (
              <div
                key={b}
                className={`w-6 h-6 rounded-full border transition-all duration-100 ${
                  active
                    ? b === 0
                      ? 'bg-fuchsia-400 border-fuchsia-200 shadow-[0_0_18px_#d078ff] scale-110'
                      : 'bg-emerald-400 border-emerald-200 shadow-[0_0_16px_#00ff9d] scale-110'
                    : 'bg-slate-900 border-slate-700'
                }`}
              />
            );
          })}
        </div>

        {/* BPM Display */}
        <div>
          <div className="text-7xl font-black font-mono neon-cyan tracking-tight">{bpm}</div>
          <div className="text-xs uppercase tracking-widest text-slate-400 mt-1">
            BPM &bull; {TIME_SIGNATURES.find(t => t.beats === beatsPerBar)?.label ?? `${beatsPerBar}/4`}
          </div>
        </div>

        <input
          type="range"
          min={30}
          max={240}
          value={bpm}
          onChange={e => setBpm(Number(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer"
        />

        {/* Quick Steppers & Tap Tempo */}
        <div className="flex flex-wrap justify-center gap-2">
          {[-10, -5, -1].map(d => (
            <button
              key={d}
              onClick={() => setBpm(bpm + d)}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400 font-mono text-xs text-slate-200 cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            onClick={handleTapTempo}
            className="px-4 py-2 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Hand className="w-3.5 h-3.5" /> TAP TEMPO
          </button>
          {[1, 5, 10].map(d => (
            <button
              key={d}
              onClick={() => setBpm(bpm + d)}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400 font-mono text-xs text-slate-200 cursor-pointer"
            >
              +{d}
            </button>
          ))}
        </div>

        {/* Time Signature & Subdivisions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-left">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Time Signature</div>
            <div className="flex flex-wrap gap-1.5">
              {TIME_SIGNATURES.map(ts => (
                <button
                  key={ts.label}
                  onClick={() => setBeatsPerBar(ts.beats)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                    beatsPerBar === ts.beats ? 'pill-active' : 'border-slate-700 text-slate-300'
                  }`}
                >
                  {ts.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Subdivision</div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { v: 1 as Subdivision, l: 'Quarter' },
                { v: 2 as Subdivision, l: 'Eighth' },
                { v: 3 as Subdivision, l: 'Triplet' },
              ]).map(sub => (
                <button
                  key={sub.v}
                  onClick={() => setSubdivision(sub.v)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                    subdivision === sub.v ? 'pill-active' : 'border-slate-700 text-slate-300'
                  }`}
                >
                  {sub.l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={toggleMetronome}
          className={`w-full py-3.5 rounded-xl text-sm font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer transition ${
            metroRunning
              ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200 hover:bg-rose-500/30'
              : 'btn-neon'
          }`}
        >
          {metroRunning ? (
            <>
              <Square className="w-4 h-4 fill-current" /> STOP METRONOME
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" /> START METRONOME
            </>
          )}
        </button>
      </div>
    </div>
  );
};
