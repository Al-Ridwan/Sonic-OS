import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  Play,
  Plus,
  Trash2,
  Printer,
  ArrowRight,
  Search,
  Music2,
  BookmarkPlus,
} from 'lucide-react';
import { playChordAudio } from '../../audio/synth';
import { GuitarChordSVG } from '../../components/GuitarChordSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useStudio } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';
import { getChordData, getGuitarVoicings, getPianoInversions, parseChordSymbol } from '../../theory/chords';
import {
  PUBLIC_DOMAIN_SONGBOOK,
  STARTER_CHORD_COLLECTIONS,
  type ChordBookCollection,
} from '../../theory/publicDomainSongs';
import { transposeText } from '../../theory/transpose';

const CHORDBOOK_KEY = 'sonic-os-chordbook-v1';

function loadChordBook(): ChordBookCollection[] {
  try {
    const raw = localStorage.getItem(CHORDBOOK_KEY);
    if (!raw) return STARTER_CHORD_COLLECTIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : STARTER_CHORD_COLLECTIONS;
  } catch {
    return STARTER_CHORD_COLLECTIONS;
  }
}

export const ChordBookView: React.FC = () => {
  const { instrument, preferFlats, openChord, sendToTransposer, saveSong, setActiveTab } = useStudio();
  const [subTab, setSubTab] = useState<'collections' | 'songs'>('collections');
  const [collections, setCollections] = useState<ChordBookCollection[]>(() => loadChordBook());
  const [selectedColId, setSelectedColId] = useState<string>(() => loadChordBook()[0]?.id ?? 'cb-acoustic');
  const [newColName, setNewColName] = useState('');
  const [addChordInput, setAddChordInput] = useState('');
  const [addChordNote, setAddChordNote] = useState('');
  const [songQuery, setSongQuery] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const next = JSON.stringify(collections);
      if (localStorage.getItem(CHORDBOOK_KEY) === next) return;
      localStorage.setItem(CHORDBOOK_KEY, next);
    } catch {
      // ignore
    }
  }, [collections]);

  useSyncRefresh(() => {
    const next = loadChordBook();
    setCollections(next);
    setSelectedColId(prev => (next.some(col => col.id === prev) ? prev : next[0]?.id ?? 'cb-acoustic'));
  });

  const activeCol = collections.find(c => c.id === selectedColId) ?? collections[0];

  const handleCreateCollection = () => {
    const name = newColName.trim();
    if (!name) return;
    const fresh: ChordBookCollection = {
      id: `cb-${Date.now()}`,
      name,
      description: 'Personal offline chord collection',
      chords: [],
    };
    setCollections(prev => [fresh, ...prev]);
    setSelectedColId(fresh.id);
    setNewColName('');
  };

  const handleAddChordToCol = () => {
    const raw = addChordInput.trim();
    if (!raw || !activeCol) return;
    const parsed = parseChordSymbol(raw);
    if (!parsed) {
      setSavedNotice(`Could not recognize chord "${raw}" — try e.g. C, Am7, Cadd9, or F#m7b5.`);
      return;
    }
    setSavedNotice(null);
    setCollections(prev =>
      prev.map(c =>
        c.id === activeCol.id
          ? {
              ...c,
              chords: [
                ...c.chords,
                {
                  id: `ci-${Date.now()}`,
                  rootPc: parsed.rootPc,
                  qualityId: parsed.qualityId,
                  voicingIdx: 0,
                  note: addChordNote.trim() || undefined,
                },
              ],
            }
          : c
      )
    );
    setAddChordInput('');
    setAddChordNote('');
  };

  const filteredSongs = useMemo(() => {
    const q = songQuery.trim().toLowerCase();
    if (!q) return PUBLIC_DOMAIN_SONGBOOK;
    return PUBLIC_DOMAIN_SONGBOOK.filter(
      s =>
        s.title.toLowerCase().includes(q) ||
        s.genre.toLowerCase().includes(q) ||
        s.key.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q)
    );
  }, [songQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <BookHeart className="w-5 h-5 text-fuchsia-400" />
            Personal Chord Book &amp; Public-Domain Songbook
          </h1>
          <p className="text-xs text-slate-400">
            Visual chord-diagram collections + 30 bundled public-domain songs ready offline
          </p>
        </div>

        <div className="glass-subtle rounded-xl p-1 flex gap-1">
          <button
            onClick={() => setSubTab('collections')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'collections' ? 'pill-active border' : 'text-slate-400'
            }`}
          >
            My Chord Collections ({collections.length})
          </button>
          <button
            onClick={() => setSubTab('songs')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'songs' ? 'pill-active border' : 'text-slate-400'
            }`}
          >
            Public-Domain Songs ({PUBLIC_DOMAIN_SONGBOOK.length})
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {savedNotice}
        </div>
      )}

      {subTab === 'collections' ? (
        <div className="space-y-4">
          {/* Collection Tabs + New Collection */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {collections.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedColId(c.id)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      c.id === activeCol?.id ? 'pill-active' : 'border-slate-800 bg-slate-900/70 text-slate-300'
                    }`}
                  >
                    {c.name} ({c.chords.length})
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  value={newColName}
                  onChange={e => setNewColName(e.target.value)}
                  placeholder="New collection..."
                  className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400 w-40"
                />
                <button
                  onClick={handleCreateCollection}
                  className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {activeCol && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={addChordInput}
                    onChange={e => setAddChordInput(e.target.value)}
                    placeholder="Add chord (e.g. Cadd9, Dm9)"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs font-mono text-cyan-200 outline-none focus:border-cyan-400 w-44"
                  />
                  <input
                    value={addChordNote}
                    onChange={e => setAddChordNote(e.target.value)}
                    placeholder="Note (optional)"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400 w-36"
                  />
                  <button
                    onClick={handleAddChordToCol}
                    className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" /> Pin Chord
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const line = activeCol.chords
                        .map(ch => getChordData(ch.rootPc, ch.qualityId, preferFlats).symbol)
                        .join(' ');
                      if (line) sendToTransposer(line);
                    }}
                    className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    Send to Jam Band <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="p-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-300 cursor-pointer"
                    title="Print Chord Sheet"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Visual Side-by-Side Diagram Grid */}
          {activeCol && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeCol.chords.map(item => {
                const data = getChordData(item.rootPc, item.qualityId, preferFlats);
                const gVoicings = getGuitarVoicings(item.rootPc, item.qualityId);
                const pInvs = getPianoInversions(item.rootPc, item.qualityId);
                const gV = gVoicings.length > 0 ? gVoicings[item.voicingIdx % gVoicings.length] : null;
                const pV = pInvs.length > 0 ? pInvs[item.voicingIdx % pInvs.length] : null;

                return (
                  <div key={item.id} className="glass rounded-2xl p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => openChord(item.rootPc, item.qualityId)}
                        className="text-left cursor-pointer"
                      >
                        <div className="text-2xl font-black font-mono neon-cyan">{data.symbol}</div>
                        <div className="text-[11px] text-slate-400">
                          {item.note ?? data.formula}
                        </div>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            playChordAudio(
                              instrument === 'guitar'
                                ? (gV?.midiNotes ?? data.midiNotes)
                                : (pV?.midiNotes ?? data.midiNotes),
                              instrument
                            )
                          }
                          className="p-2 rounded-xl btn-neon cursor-pointer"
                          title="Play chord"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          onClick={() =>
                            setCollections(prev =>
                              prev.map(c =>
                                c.id === activeCol.id
                                  ? { ...c, chords: c.chords.filter(x => x.id !== item.id) }
                                  : c
                              )
                            )
                          }
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Remove from collection"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      {instrument === 'guitar' ? (
                        gV ? (
                          <GuitarChordSVG voicing={gV} rootPc={item.rootPc} preferFlats={preferFlats} />
                        ) : (
                          <span className="text-xs text-slate-400">No guitar diagram</span>
                        )
                      ) : (
                        <PianoKeyboardSVG
                          activeMidiNotes={pV?.midiNotes ?? data.midiNotes}
                          rootPc={item.rootPc}
                          octaves={2}
                          startOctave={3}
                          preferFlats={preferFlats}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Public-Domain 20-Song Library */
        <div className="space-y-4">
          <div className="glass rounded-2xl p-4 flex items-center gap-2.5">
            <Search className="w-4 h-4 text-cyan-400" />
            <input
              value={songQuery}
              onChange={e => setSongQuery(e.target.value)}
              placeholder="Search 30 public-domain songs by title, genre (Blues, Gospel, Holiday, Latin, Folk), or key..."
              className="flex-1 bg-transparent outline-none text-xs text-white placeholder-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredSongs.map(song => {
              const extracted = transposeText(song.content, 0, 'auto').chords;
              const unique = Array.from(new Set(extracted.map(c => c.symbol)));
              return (
                <div
                  key={song.id}
                  className="glass rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Music2 className="w-4 h-4 text-cyan-400 shrink-0" />
                          {song.title}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {song.artist} &bull; {song.genre}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300 shrink-0">
                        {song.key} • {song.bpm} BPM
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {unique.map(sym => (
                        <span
                          key={sym}
                          className="px-2 py-0.5 rounded bg-cyan-500/12 border border-cyan-500/30 font-mono text-[11px] text-cyan-200"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        saveSong({ ...song, updatedAt: Date.now() });
                        setSavedNotice(`Saved "${song.title}" to your Songbook!`);
                        setActiveTab('songbook');
                      }}
                      className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Open in Songbook &amp; Stage
                    </button>
                    <button
                      onClick={() => sendToTransposer(extracted.map(c => c.symbol).join(' '))}
                      className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-200 cursor-pointer"
                    >
                      Jam Chords →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
