import React, { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { playScaleAudio } from '../../audio/synth';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useApp } from '../../context/AppContext';
import { FLAT_NOTES, SHARP_NOTES } from '../../theory/notes';
import {
  getFretboardScalePositions,
  getScaleNotes,
  SCALE_DEFINITIONS,
} from '../../theory/scales';

export const ScaleDictionaryView: React.FC = () => {
  const { instrument, preferFlats, setPreferFlats, selectedScale, openScale } = useApp();
  const [labelMode, setLabelMode] = useState<'notes' | 'intervals'>('notes');

  const rootPc = selectedScale.rootPc;
  const scaleKey = selectedScale.scaleKey;
  const scaleDef = SCALE_DEFINITIONS[scaleKey] ?? SCALE_DEFINITIONS.Major;

  const scaleData = useMemo(
    () => getScaleNotes(rootPc, scaleKey, preferFlats),
    [rootPc, scaleKey, preferFlats]
  );

  const fretPositions = useMemo(
    () => getFretboardScalePositions(rootPc, scaleKey, 15, undefined, preferFlats),
    [rootPc, scaleKey, preferFlats]
  );

  const noteLabels = preferFlats ? FLAT_NOTES : SHARP_NOTES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">Scale Dictionary</h1>
          <p className="text-xs text-slate-400">
            12 essential scales &amp; modes mapped across a 15-fret guitar neck and 2-octave piano
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-subtle rounded-xl p-1 flex gap-1">
            <button
              onClick={() => setLabelMode('notes')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                labelMode === 'notes' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              Notes
            </button>
            <button
              onClick={() => setLabelMode('intervals')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                labelMode === 'intervals' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              Intervals
            </button>
          </div>

          <button
            onClick={() => setPreferFlats(!preferFlats)}
            className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs font-mono text-slate-200 cursor-pointer"
          >
            {preferFlats ? '♭' : '♯'}
          </button>

          <button
            onClick={() => playScaleAudio(scaleData.midiNotes, instrument)}
            className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Play Scale
          </button>
        </div>
      </div>

      {/* Root & Scale Selectors */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {noteLabels.map((n, i) => (
            <button
              key={n}
              onClick={() => openScale(i, scaleKey)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                rootPc === i ? 'pill-active' : 'border-slate-700/80 text-slate-300'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
          {Object.values(SCALE_DEFINITIONS).map(sc => (
            <button
              key={sc.key}
              onClick={() => openScale(rootPc, sc.key)}
              className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                scaleKey === sc.key
                  ? 'pill-active'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {sc.name}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Stage */}
      <div className="glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-2xl font-black font-mono neon-cyan">
              {noteLabels[rootPc]} {scaleDef.name}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {scaleDef.mood}
              {scaleDef.characteristic ? ` • Characteristic: ${scaleDef.characteristic}` : ''}
            </p>
          </div>
          <div className="text-xs font-mono text-cyan-200 bg-slate-900/90 border border-cyan-500/25 px-3 py-1.5 rounded-xl">
            {scaleData.noteNames.join(' – ')}
          </div>
        </div>

        {instrument === 'guitar' ? (
          <GuitarFretboardSVG
            maxFrets={15}
            positions={fretPositions}
            labelMode={labelMode}
            preferFlats={preferFlats}
          />
        ) : (
          <div className="py-3">
            <PianoKeyboardSVG
              activePitchClasses={scaleData.pitchClasses}
              rootPc={rootPc}
              octaves={2}
              startOctave={3}
              preferFlats={preferFlats}
            />
          </div>
        )}

        <div className="flex items-center gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#d078ff] inline-block" /> Root Note
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#00f0ff] inline-block" /> Scale Tone
          </span>
        </div>
      </div>
    </div>
  );
};
