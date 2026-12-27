import React, { useMemo, useState } from 'react';
import { Play, ChevronLeft, ChevronRight, Search, Sparkles, RotateCcw, FlipHorizontal2 } from 'lucide-react';
import { playChordAudio, type StrumMode } from '../../audio/synth';
import { GuitarChordSVG } from '../../components/GuitarChordSVG';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useMidi, useStudio } from '../../context/AppContext';
import {
  CHORD_CATEGORIES,
  CHORD_QUALITIES,
  getChordData,
  getChordSubstitutions,
  getGuitarVoicings,
  getPianoInversions,
  identifyChords,
  parseChordSymbol,
  type ChordCategory,
} from '../../theory/chords';
import { FLAT_NOTES, mod12, pitchClassToName, SHARP_NOTES } from '../../theory/notes';
import { STANDARD_GUITAR_HIGH_TO_LOW } from '../../theory/scales';

export const ChordDictionaryView: React.FC = () => {
  const { instrument, preferFlats, setPreferFlats, selectedChord, openChord } = useStudio();
  const { activeMidiNotes } = useMidi();
  const [subMode, setSubMode] = useState<'browse' | 'reverse'>('browse');
  const [category, setCategory] = useState<ChordCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [variantIdx, setVariantIdx] = useState(0);
  const [strumMode, setStrumMode] = useState<StrumMode>('down');
  const [leftHanded, setLeftHanded] = useState(false);

  // Reverse chord finder state
  const [revFrets, setRevFrets] = useState<(number | null)[]>([null, null, null, null, null, null]);
  const [revPianoMidis, setRevPianoMidis] = useState<number[]>([]);

  const rootPc = selectedChord.rootPc;
  const qualityId = selectedChord.qualityId;

  const chordData = useMemo(
    () => getChordData(rootPc, qualityId, preferFlats),
    [rootPc, qualityId, preferFlats]
  );

  const guitarVoicings = useMemo(
    () => getGuitarVoicings(rootPc, qualityId),
    [rootPc, qualityId]
  );

  const pianoInversions = useMemo(
    () => getPianoInversions(rootPc, qualityId),
    [rootPc, qualityId]
  );

  const activeGuitarVoicing =
    guitarVoicings.length > 0 ? guitarVoicings[variantIdx % guitarVoicings.length] : null;
  const activePianoVoicing =
    pianoInversions.length > 0 ? pianoInversions[variantIdx % pianoInversions.length] : null;

  const handleQuickSearch = (val: string) => {
    setSearchQuery(val);
    const parsed = parseChordSymbol(val);
    if (parsed) {
      openChord(parsed.rootPc, parsed.qualityId);
      setVariantIdx(0);
    }
  };

  const substitutions = useMemo(
    () => getChordSubstitutions(rootPc, qualityId, preferFlats),
    [rootPc, qualityId, preferFlats]
  );

  const handlePlay = () => {
    if (instrument === 'guitar') {
      playChordAudio(activeGuitarVoicing?.midiNotes ?? chordData.midiNotes, 'guitar', undefined, strumMode);
    } else {
      playChordAudio(activePianoVoicing?.midiNotes ?? chordData.midiNotes, 'piano', undefined, strumMode);
    }
  };

  const filteredQualities = CHORD_QUALITIES.filter(q => {
    const catMatch = category === 'All' || q.category === category;
    const textMatch =
      !searchQuery.trim() ||
      q.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.suffix.toLowerCase().includes(searchQuery.toLowerCase());
    return catMatch && textMatch;
  });

  // Reverse Chord Finder computed notes (combines tapped notes + live Global MIDI keys!)
  const reverseNotes = useMemo(() => {
    if (instrument === 'guitar') {
      const midis = revFrets
        .map((f, s) => (f !== null ? STANDARD_GUITAR_HIGH_TO_LOW[s] + f : null))
        .filter((m): m is number => m !== null);
      return Array.from(new Set([...midis, ...activeMidiNotes])).sort((a, b) => a - b);
    }
    return Array.from(new Set([...revPianoMidis, ...activeMidiNotes])).sort((a, b) => a - b);
  }, [instrument, revFrets, revPianoMidis, activeMidiNotes]);

  const reverseMatches = useMemo(() => {
    if (reverseNotes.length < 2) return [];
    const pcs = reverseNotes.map(mod12);
    return identifyChords(pcs, mod12(reverseNotes[0]), preferFlats);
  }, [reverseNotes, preferFlats]);

  const toggleRevFret = (stringIdx: number, fret: number) => {
    setRevFrets(prev =>
      prev.map((cur, idx) => (idx === stringIdx ? (cur === fret ? null : fret) : cur))
    );
  };

  const toggleRevMidi = (midi: number) => {
    setRevPianoMidis(prev =>
      prev.includes(midi) ? prev.filter(m => m !== midi) : [...prev, midi]
    );
  };

  const noteLabels = preferFlats ? FLAT_NOTES : SHARP_NOTES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">Chord Dictionary</h1>
          <p className="text-xs text-slate-400">
            {CHORD_QUALITIES.length} chord qualities across all 12 keys &bull; sustained ring-out playback
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-subtle rounded-xl p-1 flex gap-1">
            <button
              onClick={() => setSubMode('browse')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subMode === 'browse' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              Dictionary
            </button>
            <button
              onClick={() => setSubMode('reverse')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                subMode === 'reverse' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Reverse Finder
            </button>
          </div>

          <button
            onClick={() => setPreferFlats(!preferFlats)}
            className="px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs font-mono text-slate-200 cursor-pointer"
            title="Toggle sharp / flat enharmonic spelling"
          >
            {preferFlats ? '♭ Flats' : '♯ Sharps'}
          </button>
        </div>
      </div>

      {subMode === 'browse' ? (
        <>
          {/* Main Chord Stage */}
          <div className="glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="text-4xl font-black font-mono neon-cyan">{chordData.symbol}</h2>
                <span className="text-xs font-mono text-fuchsia-300 px-2.5 py-1 rounded-lg bg-fuchsia-500/10 border border-fuchsia-500/30">
                  {chordData.formula}
                </span>
              </div>
              <div className="text-xs text-slate-400">{chordData.label}</div>
              <div className="text-sm text-slate-200">
                Notes:{' '}
                <span className="font-mono text-cyan-200 font-semibold">
                  {chordData.noteNames.join(' – ')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={handlePlay}
                  className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Play Chord
                </button>

                <select
                  value={strumMode}
                  onChange={e => setStrumMode(e.target.value as StrumMode)}
                  className="bg-[#070b16] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-200 outline-none"
                  title="Strum / Playback style"
                >
                  <option value="down">Downstrum</option>
                  <option value="up">Upstrum</option>
                  <option value="arpeggio">Arpeggio</option>
                  <option value="block">Block</option>
                </select>

                {instrument === 'guitar' && (
                  <button
                    onClick={() => setLeftHanded(l => !l)}
                    className={`px-2.5 py-2 rounded-xl border text-xs flex items-center gap-1 cursor-pointer ${
                      leftHanded ? 'pill-active' : 'border-slate-700 text-slate-400'
                    }`}
                    title="Left-handed fretboard mirror"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" /> Left
                  </button>
                )}

                <div className="flex items-center gap-1.5 glass-subtle rounded-xl px-2 py-1">
                  <button
                    onClick={() => {
                      const len = instrument === 'guitar' ? guitarVoicings.length : pianoInversions.length;
                      setVariantIdx(v => (v - 1 + len) % len);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                    aria-label="Previous voicing"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono text-slate-300 px-1.5">
                    {instrument === 'guitar'
                      ? activeGuitarVoicing
                        ? `${(variantIdx % guitarVoicings.length) + 1}/${guitarVoicings.length} ${activeGuitarVoicing.label}`
                        : 'No voicing'
                      : activePianoVoicing?.label ?? 'Root Position'}
                  </span>
                  <button
                    onClick={() => {
                      const len = instrument === 'guitar' ? guitarVoicings.length : pianoInversions.length;
                      setVariantIdx(v => (v + 1) % len);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                    aria-label="Next voicing"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Smart Chord Substitutions */}
              {substitutions.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                    Try Substitutions &amp; Color Upgrades:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {substitutions.map(sub => (
                      <button
                        key={sub.symbol}
                        onClick={() => {
                          openChord(sub.rootPc, sub.qualityId);
                          setVariantIdx(0);
                          playChordAudio(getChordData(sub.rootPc, sub.qualityId, preferFlats).midiNotes, instrument);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-fuchsia-500/30 hover:border-fuchsia-400 text-[11px] font-mono text-fuchsia-200 cursor-pointer"
                        title={sub.reason}
                      >
                        {sub.symbol} <span className="text-slate-500 font-sans">({sub.reason})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-center items-center min-h-[210px]">
              {instrument === 'guitar' ? (
                activeGuitarVoicing ? (
                  <GuitarChordSVG
                    voicing={activeGuitarVoicing}
                    rootPc={rootPc}
                    preferFlats={preferFlats}
                    leftHanded={leftHanded}
                  />
                ) : (
                  <span className="text-xs text-slate-400">No guitar diagram for this voicing.</span>
                )
              ) : (
                <PianoKeyboardSVG
                  activeMidiNotes={activePianoVoicing?.midiNotes ?? chordData.midiNotes}
                  rootPc={rootPc}
                  octaves={2}
                  startOctave={3}
                  preferFlats={preferFlats}
                />
              )}
            </div>
          </div>

          {/* Root + Search + Category Selectors */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {noteLabels.map((n, idx) => (
                  <button
                    key={n}
                    onClick={() => {
                      openChord(idx, qualityId);
                      setVariantIdx(0);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition ${
                      rootPc === idx
                        ? 'pill-active'
                        : 'border-slate-700/80 text-slate-300 hover:border-cyan-500/40'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={e => handleQuickSearch(e.target.value)}
                  placeholder="Jump to e.g. Cadd9, F#m7b5"
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#070b16] border border-slate-700/90 focus:border-cyan-400 outline-none text-xs font-mono text-cyan-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
              {(['All', ...CHORD_CATEGORIES] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    category === cat
                      ? 'bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredQualities.map(q => (
                <button
                  key={q.id}
                  onClick={() => {
                    openChord(rootPc, q.id);
                    setVariantIdx(0);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition ${
                    qualityId === q.id
                      ? 'pill-active'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  {q.suffix || 'Maj'} <span className="text-[10px] text-slate-500 font-sans">({q.label})</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        /* Reverse Chord Finder */
        <div className="glass rounded-2xl p-5 space-y-4 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Reverse Chord Finder</h2>
              <p className="text-xs text-slate-400">
                Tap notes on the {instrument === 'guitar' ? 'guitar fretboard' : 'piano keyboard'} to identify matching chords
              </p>
            </div>
            <div className="flex items-center gap-2">
              {reverseNotes.length > 0 && (
                <button
                  onClick={() => playChordAudio(reverseNotes, instrument)}
                  className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Play Notes
                </button>
              )}
              <button
                onClick={() => {
                  setRevFrets([null, null, null, null, null, null]);
                  setRevPianoMidis([]);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          {instrument === 'guitar' ? (
            <GuitarFretboardSVG
              maxFrets={12}
              interactive
              selectedFrets={revFrets}
              onToggleFret={toggleRevFret}
              preferFlats={preferFlats}
            />
          ) : (
            <PianoKeyboardSVG
              activeMidiNotes={Array.from(new Set([...revPianoMidis, ...activeMidiNotes]))}
              interactive
              onToggleMidi={toggleRevMidi}
              startMidi={36}
              endMidi={84}
              preferFlats={preferFlats}
            />
          )}

          <div className="glass-subtle rounded-xl p-4 space-y-2">
            <div className="text-xs text-slate-400">
              Selected Notes:{' '}
              <span className="font-mono text-cyan-300">
                {reverseNotes.length > 0
                  ? Array.from(new Set(reverseNotes.map(m => pitchClassToName(m, preferFlats)))).join(' – ')
                  : 'None yet (tap 2+ notes)'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {reverseMatches.length > 0 ? (
                reverseMatches.map(m => (
                  <button
                    key={m.symbol}
                    onClick={() => {
                      openChord(m.rootPc, m.qualityId);
                      setSubMode('browse');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/50 hover:bg-cyan-500/25 text-left cursor-pointer"
                  >
                    <div className="font-mono font-bold text-sm neon-cyan">{m.symbol}</div>
                    <div className="text-[10px] font-mono text-slate-400">{m.formula}</div>
                  </button>
                ))
              ) : (
                <span className="text-xs text-slate-500">
                  {reverseNotes.length >= 2
                    ? 'No exact standard match — try adjusting a note.'
                    : 'Tap frets or piano keys above to identify a chord.'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
