import React, { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { playScaleAudio } from '../../audio/synth';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useStudio } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { FLAT_NOTES, SHARP_NOTES } from '../../theory/notes';
import {
  FRETBOARD_TUNINGS,
  getFretboardScalePositions,
  getScaleNotes,
  SCALE_DEFINITIONS,
  type ScaleBoxFilter,
} from '../../theory/scales';

export const ScaleDictionaryView: React.FC = () => {
  const { instrument, preferFlats, setPreferFlats, selectedScale, openScale } = useStudio();
  const [labelMode, setLabelMode] = useState<'notes' | 'intervals'>('notes');
  const [tuningId, setTuningId] = useState('guitar-std');
  const [boxFilter, setBoxFilter] = useState<ScaleBoxFilter>('all');
  const [overlayChord, setOverlayChord] = useState<'none' | 'Major' | 'Minor' | 'maj7' | 'm7' | '7'>('none');

  const rootPc = selectedScale.rootPc;
  const scaleKey = selectedScale.scaleKey;
  const scaleDef = SCALE_DEFINITIONS[scaleKey] ?? SCALE_DEFINITIONS.Major;
  const tuning = FRETBOARD_TUNINGS.find(t => t.id === tuningId) ?? FRETBOARD_TUNINGS[0];

  const scaleData = useMemo(
    () => getScaleNotes(rootPc, scaleKey, preferFlats),
    [rootPc, scaleKey, preferFlats]
  );

  const fretPositions = useMemo(
    () =>
      getFretboardScalePositions(
        rootPc,
        scaleKey,
        15,
        tuning.midiHighToLow,
        preferFlats,
        boxFilter
      ),
    [rootPc, scaleKey, tuning, preferFlats, boxFilter]
  );

  const highlightChordPcs = useMemo(() => {
    if (overlayChord === 'none') return [];
    return getChordData(rootPc, overlayChord, preferFlats).pitchClasses;
  }, [overlayChord, rootPc, preferFlats]);

  const noteLabels = preferFlats ? FLAT_NOTES : SHARP_NOTES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Scale Dictionary, CAGED Boxes &amp; Multi-Tuning Explorer
          </h1>
          <p className="text-xs text-slate-400">
            20 scales &amp; modes across 9 instrument tunings (6/7-str Guitar, Bass, Uke, Mandolin) with chord-tone targeting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Root, Scale, Tuning, Box & Chord-Tone Controls */}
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

        {instrument === 'guitar' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={tuningId}
                onChange={e => setTuningId(e.target.value)}
                className="bg-[#070b16] border border-cyan-500/35 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200"
              >
                {FRETBOARD_TUNINGS.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <select
                value={overlayChord}
                onChange={e => setOverlayChord(e.target.value as typeof overlayChord)}
                className="bg-[#070b16] border border-emerald-500/35 rounded-lg px-2.5 py-1.5 text-xs text-emerald-200"
              >
                <option value="none">Chord-Tone Overlay: Off</option>
                <option value="Major">Target {noteLabels[rootPc]} Major</option>
                <option value="Minor">Target {noteLabels[rootPc]}m</option>
                <option value="maj7">Target {noteLabels[rootPc]}maj7</option>
                <option value="m7">Target {noteLabels[rootPc]}m7</option>
                <option value="7">Target {noteLabels[rootPc]}7</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-1">
              {(['all', 'box1', 'box2', 'box3', 'box4', 'box5'] as ScaleBoxFilter[]).map(b => (
                <button
                  key={b}
                  onClick={() => setBoxFilter(b)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono uppercase cursor-pointer ${
                    boxFilter === b ? 'pill-active' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {b === 'all' ? 'Full Neck' : b}
                </button>
              ))}
            </div>
          </div>
        )}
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
            tuningHighToLow={tuning.midiHighToLow}
            stringNames={tuning.stringNames}
            highlightChordPcs={highlightChordPcs}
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

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#d078ff] inline-block" /> Root Note
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#00f0ff] inline-block" /> Scale Tone
          </span>
          {overlayChord !== 'none' && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#00ff9d] inline-block" /> Chord Target Tone
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
