import React, { useState } from 'react';
import { Volume2, ArrowRight, Play } from 'lucide-react';
import { playChordAudio, playIntervalAudio } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import { getChordData, parseChordSymbol } from '../../theory/chords';
import { SHARP_NOTES } from '../../theory/notes';
import {
  COMMON_PROGRESSIONS,
  INTERVAL_REFERENCE,
  MODES_GUIDE,
  realizeProgression,
} from '../../theory/reference';

export const ReferenceView: React.FC = () => {
  const { instrument, openScale, sendToTransposer } = useStudio();
  const [progRoot, setProgRoot] = useState(0);

  const auditionProgression = (chords: string[]) => {
    chords.forEach((sym, i) => {
      const parsed = parseChordSymbol(sym);
      if (!parsed) return;
      const data = getChordData(parsed.rootPc, parsed.qualityId, false);
      window.setTimeout(() => {
        playChordAudio(data.midiNotes, instrument, 1.5);
      }, i * 850);
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">Music Theory Quick Reference</h1>
        <p className="text-xs text-slate-400">
          Offline cheat sheets for intervals, classic chord progressions, and the 7 musical modes
        </p>
      </div>

      {/* Common Progressions */}
      <div className="glass rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
            Common Chord Progressions
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400">Key:</span>
            <select
              value={progRoot}
              onChange={e => setProgRoot(Number(e.target.value))}
              className="bg-[#070b16] border border-cyan-500/35 rounded-lg px-2.5 py-1 font-mono text-cyan-200"
            >
              {SHARP_NOTES.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {COMMON_PROGRESSIONS.map(t => {
            const chords = realizeProgression(t, progRoot);
            return (
              <div
                key={t.id}
                className="rounded-xl p-3.5 bg-[#080d1a] border border-slate-800 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{t.name}</div>
                    <div className="text-[11px] text-fuchsia-300 font-mono">
                      {t.roman} <span className="text-slate-500">• {t.genre}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => auditionProgression(chords)}
                    className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                    title="Audition progression"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-xs text-cyan-200">{chords.join(' – ')}</span>
                  <button
                    onClick={() => sendToTransposer(chords.join(' '))}
                    className="text-[11px] text-cyan-300 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    Open in Jam <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Intervals & Modes Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Intervals Cheat Sheet */}
        <div className="glass rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
            Intervals Cheat Sheet (Click to Hear)
          </h2>
          <div className="space-y-1.5">
            {INTERVAL_REFERENCE.map(iv => (
              <button
                key={iv.semitones}
                onClick={() => playIntervalAudio(60, iv.semitones, instrument)}
                className="w-full px-3 py-2 rounded-xl bg-[#080d1a] border border-slate-800/90 hover:border-cyan-400/50 flex items-center justify-between text-xs cursor-pointer transition"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 font-mono font-bold text-cyan-300 text-left">{iv.short}</span>
                  <span className="text-slate-200 font-medium">{iv.name}</span>
                  <span className="text-slate-500 font-mono text-[11px]">({iv.semitones} st)</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <span className="hidden sm:inline text-[11px]">{iv.cue}</span>
                  <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Modes Guide */}
        <div className="glass rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-fuchsia-300">
            The 7 Modes Guide
          </h2>
          <div className="space-y-2">
            {MODES_GUIDE.map(m => (
              <button
                key={m.name}
                onClick={() => openScale(progRoot, m.scaleKey)}
                className="w-full p-3 rounded-xl bg-[#080d1a] border border-slate-800/90 hover:border-fuchsia-400/50 text-left cursor-pointer transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    <span className="text-fuchsia-300 font-mono text-xs mr-2">{m.degree}</span>
                    {m.name}
                  </span>
                  <span className="text-[11px] font-mono text-cyan-300">{m.formula}</span>
                </div>
                <div className="text-xs text-slate-400 mt-1 flex items-center justify-between">
                  <span>{m.mood}</span>
                  <span className="text-[11px] text-cyan-400">Open Scale →</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
