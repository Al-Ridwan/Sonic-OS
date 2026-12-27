import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Repeat, Save, Trash2, FolderOpen, RotateCcw, Download } from 'lucide-react';
import { GROOVE_PATTERNS, scheduleGrooveStep, type GrooveId } from '../../audio/drums';
import { playChordAudio } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import type { SavedProgression } from '../../storage/store';
import { getChordData } from '../../theory/chords';
import { downloadMidiFile } from '../../theory/midiExport';
import {
  calculateCapoOptions,
  chordToNumberSymbol,
  detectKeyFromChords,
  transposeText,
  type SpellingMode,
} from '../../theory/transpose';

export const TransposerView: React.FC = () => {
  const {
    instrument,
    bpm,
    setBpm,
    transposerDraft,
    setTransposerDraft,
    openChord,
    store,
    saveProgression,
    deleteProgression,
    restoreBuiltInProgressions,
  } = useStudio();

  const [semitones, setSemitones] = useState(0);
  const [spelling, setSpelling] = useState<SpellingMode>('auto');
  const [displayMode, setDisplayMode] = useState<'chords' | 'roman' | 'nashville'>('chords');
  const [groove, setGroove] = useState<GrooveId>('rock');
  const [progName, setProgName] = useState('');
  const [beatsPerChord, setBeatsPerChord] = useState<2 | 4 | 8>(4);
  const [loopJam, setLoopJam] = useState(true);
  const [isPlayingJam, setIsPlayingJam] = useState(false);
  const [playingIndex, setPlayingIndex] = useState<number>(-1);
  const [lastDeleted, setLastDeleted] = useState<SavedProgression | null>(null);

  const jamTimerRef = useRef<number | null>(null);
  const grooveRef = useRef(groove);
  grooveRef.current = groove;
  const jamStateRef = useRef({ bpm, instrument, beatsPerChord, loopJam, chords: [] as typeof result.chords, preferFlats: false });

  const result = useMemo(
    () => transposeText(transposerDraft, semitones, spelling),
    [transposerDraft, semitones, spelling]
  );

  const detectedKey = useMemo(() => detectKeyFromChords(result.chords), [result.chords]);
  jamStateRef.current = { bpm, instrument, beatsPerChord, loopJam, chords: result.chords, preferFlats: result.preferFlats };

  const capoOptions = useMemo(
    () => calculateCapoOptions(result.chords).slice(0, 4),
    [result.chords]
  );

  const stopJam = () => {
    if (jamTimerRef.current !== null) {
      window.clearInterval(jamTimerRef.current);
      jamTimerRef.current = null;
    }
    setIsPlayingJam(false);
    setPlayingIndex(-1);
  };

  useEffect(() => {
    return () => stopJam();
  }, []);

  const startJam = () => {
    if (result.chords.length === 0) return;
    stopJam();
    setIsPlayingJam(true);

    let chordIdx = 0;
    let step16 = 0;
    let nextStepTime = performance.now();

    const tick = () => {
      const s = jamStateRef.current;
      const now = performance.now();
      if (now < nextStepTime) return;
      const stepsPerChord = s.beatsPerChord * 4;
      const stepMs = 60000 / Math.max(30, s.bpm) / 4;
      nextStepTime = Math.max(nextStepTime + stepMs, now + stepMs * 0.25);

      const c = s.chords[chordIdx];
      if (!c) {
        stopJam();
        return;
      }
      if (step16 === 0) {
        setPlayingIndex(chordIdx);
        const data = getChordData(c.rootPc, c.qualityId, s.preferFlats);
        playChordAudio(data.midiNotes, s.instrument, Math.max(2.0, (60 / Math.max(30, s.bpm)) * s.beatsPerChord * 1.1));
      }
      scheduleGrooveStep(grooveRef.current, step16, c.rootPc, s.bpm, true);

      step16++;
      if (step16 >= stepsPerChord) {
        step16 = 0;
        chordIdx++;
        if (chordIdx >= s.chords.length) {
          if (s.loopJam) {
            chordIdx = 0;
          } else {
            stopJam();
            return;
          }
        }
      }
    };

    tick();
    jamTimerRef.current = window.setInterval(tick, 20);
  };

  const handleSave = () => {
    const title =
      progName.trim() || `Progression (${result.chords.slice(0, 4).map(c => c.symbol).join(' ')})`;
    saveProgression({
      id: `prog-${Date.now()}`,
      name: title,
      content: result.output,
      bpm,
      updatedAt: Date.now(),
    });
    setProgName('');
  };

  const handleExportMidi = () => {
    if (result.chords.length === 0) return;
    const events = result.chords.map(c => ({
      midiNotes: getChordData(c.rootPc, c.qualityId, result.preferFlats).midiNotes,
      beats: beatsPerChord,
    }));
    downloadMidiFile(events, bpm, `sonic-os-jam-${bpm}bpm.mid`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Transposer, Backing Band &amp; Capo Calculator
          </h1>
          <p className="text-xs text-slate-400">
            Auto-key detection, Nashville/Roman view, 12-groove Drum+Bass backing band at {bpm} BPM, and .MID export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {detectedKey && (
            <span className="px-2.5 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-300 font-mono text-xs">
              Key: {detectedKey.label}
            </span>
          )}

          <div className="glass-subtle rounded-xl px-2 py-1 flex items-center gap-1.5">
            <button
              onClick={() => setSemitones(s => (s <= -11 ? 11 : s - 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono text-xs text-cyan-300 cursor-pointer"
            >
              -1 st
            </button>
            <span className="font-mono text-xs text-white px-2">
              {semitones >= 0 ? `+${semitones}` : semitones} st
            </span>
            <button
              onClick={() => setSemitones(s => (s >= 11 ? -11 : s + 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono text-xs text-cyan-300 cursor-pointer"
            >
              +1 st
            </button>
          </div>

          <select
            value={spelling}
            onChange={e => setSpelling(e.target.value as SpellingMode)}
            className="bg-[#0d1426] border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
          >
            <option value="auto">Auto ♯/♭</option>
            <option value="sharps">Sharps (♯)</option>
            <option value="flats">Flats (♭)</option>
          </select>

          <button
            onClick={handleExportMidi}
            className="px-3 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="Download progression as Standard MIDI (.mid) for your DAW"
          >
            <Download className="w-3.5 h-3.5" /> .MID
          </button>
        </div>
      </div>

      {/* Input & Output Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label className="uppercase tracking-wider text-slate-400">
              Input Chords or [Bracketed] Lyrics
            </label>
            <span className="text-slate-500 font-mono">{result.chords.length} chords detected</span>
          </div>
          <textarea
            value={transposerDraft}
            onChange={e => setTransposerDraft(e.target.value)}
            rows={5}
            placeholder="e.g. C G Am F  or  [C]Hello [G]world"
            className="w-full rounded-xl bg-[#070b16] border border-slate-700/90 focus:border-cyan-400 outline-none p-3 font-mono text-sm text-cyan-100"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <input
              value={progName}
              onChange={e => setProgName(e.target.value)}
              placeholder="Name to save offline..."
              className="flex-1 min-w-[160px] rounded-xl bg-[#070b16] border border-slate-700/80 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400"
            />
            <button
              onClick={handleSave}
              className="px-3.5 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs text-cyan-200 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>

        {/* Transposed Output + Backing Band Controls */}
        <div className="glass rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="glass-subtle rounded-lg p-0.5 flex gap-0.5 text-[11px]">
                {(['chords', 'roman', 'nashville'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => setDisplayMode(m)}
                    className={`px-2 py-1 rounded-md capitalize cursor-pointer ${
                      displayMode === m ? 'pill-active border' : 'text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={groove}
                  onChange={e => setGroove(e.target.value as GrooveId)}
                  className="bg-[#070b16] border border-fuchsia-500/40 rounded-lg px-2 py-1 text-[11px] text-fuchsia-200"
                  title="Backing Band Drum & Bass Groove"
                >
                  {GROOVE_PATTERNS.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <select
                  value={beatsPerChord}
                  onChange={e => setBeatsPerChord(Number(e.target.value) as 2 | 4 | 8)}
                  className="bg-[#070b16] border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-300"
                >
                  <option value={2}>2 beats</option>
                  <option value={4}>4 beats</option>
                  <option value={8}>8 beats</option>
                </select>
                <button
                  onClick={() => setLoopJam(l => !l)}
                  className={`px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer ${
                    loopJam ? 'pill-active' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  <Repeat className="w-3 h-3" />
                </button>
                <button
                  onClick={isPlayingJam ? stopJam : startJam}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    isPlayingJam
                      ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200'
                      : 'btn-neon'
                  }`}
                >
                  {isPlayingJam ? (
                    <>
                      <Square className="w-3 h-3 fill-current" /> Stop
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" /> Jam
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="rounded-xl bg-[#070b16] border border-cyan-500/20 p-3 font-mono text-xs text-slate-200 whitespace-pre-wrap max-h-24 overflow-y-auto">
              {result.output}
            </pre>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {result.chords.map((c, idx) => {
                const label =
                  displayMode === 'chords' || !detectedKey
                    ? c.symbol
                    : chordToNumberSymbol(c, detectedKey.rootPc, displayMode);
                return (
                  <button
                    key={`${c.symbol}-${idx}`}
                    onClick={() => {
                      const data = getChordData(c.rootPc, c.qualityId, result.preferFlats);
                      playChordAudio(data.midiNotes, instrument);
                      openChord(c.rootPc, c.qualityId);
                    }}
                    className={`px-3 py-1.5 rounded-xl font-mono text-xs border transition cursor-pointer ${
                      playingIndex === idx
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_14px_rgba(0,255,157,0.38)] scale-105'
                        : 'bg-cyan-500/12 border-cyan-500/35 text-cyan-200 hover:bg-cyan-500/25'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Guitar Capo Calculator */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="text-xs uppercase tracking-wider text-fuchsia-300 font-semibold">
          Guitar Capo Suggestions (Frets 0–9)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {capoOptions.map((opt, idx) => (
            <div
              key={opt.capo}
              className={`rounded-xl p-3 bg-[#080d1a] border ${
                idx === 0 ? 'border-emerald-400/50' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-white">
                  {opt.capo === 0 ? 'No Capo' : `Capo Fret ${opt.capo}`}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    opt.difficulty === 'Easy'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : opt.difficulty === 'Medium'
                        ? 'bg-cyan-500/15 text-cyan-300'
                        : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {opt.difficulty}
                </span>
              </div>
              <div className="font-mono text-xs text-cyan-300 truncate">
                {opt.shapes.join(' – ')}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Saved Offline Jam Tracks */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
            Offline Jam Tracks Library ({store.progressions.length})
          </div>
          <div className="flex items-center gap-2">
            {lastDeleted && (
              <button
                onClick={() => {
                  saveProgression(lastDeleted);
                  setLastDeleted(null);
                }}
                className="px-2.5 py-1 rounded-lg border border-amber-400/50 bg-amber-500/15 text-amber-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Undo Delete ({lastDeleted.name})
              </button>
            )}
            <button
              onClick={restoreBuiltInProgressions}
              className="px-2.5 py-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Restore Built-In Tracks
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {store.progressions.map(p => (
            <div
              key={p.id}
              className="rounded-xl p-3 bg-[#080d1a] border border-slate-800 hover:border-cyan-500/35 flex items-center justify-between gap-2 transition"
            >
              <button
                onClick={() => {
                  setTransposerDraft(p.content);
                  setSemitones(0);
                  if (p.bpm) setBpm(p.bpm);
                }}
                className="text-left min-w-0 flex-1 cursor-pointer group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 truncate flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  {p.name}
                </div>
                <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                  {p.bpm} BPM &bull; {p.content.replace(/\n/g, ' | ')}
                </div>
              </button>
              <button
                onClick={() => {
                  setLastDeleted(p);
                  deleteProgression(p.id);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                aria-label="Delete progression"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
