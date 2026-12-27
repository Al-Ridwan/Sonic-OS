import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Play,
  Pause,
  Download,
  Upload,
  Trash2,
  Edit3,
  Check,
  BookOpen,
  Maximize2,
  Minimize2,
  Printer,
  Radio,
  Zap,
} from 'lucide-react';
import { playChordAudio } from '../../audio/synth';
import { useStudio, useTransport } from '../../context/AppContext';
import { exportBackupJson, importBackupJson, type SongEntry } from '../../storage/store';
import { getChordData, parseChordSymbol } from '../../theory/chords';
import { normalizePitchClass } from '../../theory/notes';
import { transposeText } from '../../theory/transpose';

export const SongbookView: React.FC = () => {
  const {
    store,
    instrument,
    preferFlats,
    saveSong,
    deleteSong,
    replaceStore,
    openChord,
    setBpm,
    setDroneRoot,
    droneOn,
    toggleDrone,
  } = useStudio();
  const { metroRunning, metroBeat, beatPulseKey } = useTransport();
  const [selectedId, setSelectedId] = useState<string>(store.songs[0]?.id ?? '');
  const [editing, setEditing] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const [sheetTranspose, setSheetTranspose] = useState(0);
  const [stageMode, setStageMode] = useState(false);
  const [silentStrobe, setSilentStrobe] = useState(false);
  const [strobeFlash, setStrobeFlash] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const activeSong = store.songs.find(s => s.id === selectedId) ?? store.songs[0] ?? null;

  const [draft, setDraft] = useState<SongEntry>(
    activeSong ?? {
      id: `song-${Date.now()}`,
      title: 'Untitled Song',
      artist: '',
      key: 'C Major',
      bpm: 100,
      capo: 0,
      content: '[C]Write your lyrics with [G]chords in [Am]brackets [F]here',
      updatedAt: Date.now(),
    }
  );

  // Request Screen Wake Lock during Stage Mode or Auto-Scroll (and re-acquire when returning to tab)
  useEffect(() => {
    if (!stageMode && !autoScroll) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    let active = true;
    const acquire = () => {
      if (!active || !nav.wakeLock || document.visibilityState !== 'visible') return;
      nav.wakeLock
        .request('screen')
        .then(lock => {
          if (active) wakeLockRef.current = lock;
          else lock.release().catch(() => {});
        })
        .catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, [stageMode, autoScroll]);

  // Allow Escape key to exit full-screen Stage Mode cleanly
  useEffect(() => {
    if (!stageMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStageMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stageMode]);

  useEffect(() => {
    if (!autoScroll) return;
    const id = window.setInterval(() => {
      const el = sheetRef.current;
      if (!el) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        setAutoScroll(false);
        return;
      }
      el.scrollTop += scrollSpeed;
    }, 55);
    return () => window.clearInterval(id);
  }, [autoScroll, scrollSpeed]);

  // Silent visual beat strobe for OLED Stage Mode (syncs to active metronome or song BPM)
  useEffect(() => {
    if (!stageMode || !silentStrobe) {
      setStrobeFlash(false);
      return;
    }
    if (metroRunning) {
      setStrobeFlash(true);
      const t = window.setTimeout(() => setStrobeFlash(false), 110);
      return () => window.clearTimeout(t);
    }
    let flashTimer: number | null = null;
    const ms = Math.max(250, Math.round((60 / Math.max(40, activeSong?.bpm ?? 100)) * 1000));
    const id = window.setInterval(() => {
      setStrobeFlash(true);
      if (flashTimer !== null) window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => setStrobeFlash(false), 110);
    }, ms);
    return () => {
      window.clearInterval(id);
      if (flashTimer !== null) window.clearTimeout(flashTimer);
    };
  }, [stageMode, silentStrobe, metroRunning, beatPulseKey, activeSong?.bpm]);

  const handleSyncSongToStudio = () => {
    if (!activeSong) return;
    if (activeSong.bpm >= 30 && activeSong.bpm <= 240) {
      setBpm(activeSong.bpm);
    }
    const keyToken = activeSong.key.trim().split(/\s+/)[0];
    const pc = normalizePitchClass(keyToken);
    if (pc !== null) {
      setDroneRoot(pc);
      if (!droneOn) toggleDrone();
    }
    setBackupMsg({
      ok: true,
      text: `Synced Studio to ${activeSong.title}: ${activeSong.bpm} BPM & Drone Key ${activeSong.key}.`,
    });
  };

  const transposedContent = useMemo(() => {
    if (!activeSong) return '';
    return sheetTranspose === 0
      ? activeSong.content
      : transposeText(activeSong.content, sheetTranspose, 'auto').output;
  }, [activeSong, sheetTranspose]);

  const handleNewSong = () => {
    const fresh: SongEntry = {
      id: `song-${Date.now()}`,
      title: 'New Song',
      artist: '',
      key: 'C Major',
      bpm: 100,
      capo: 0,
      content: '[C]Verse line one [G]here\n[Am]Verse line two [F]here',
      updatedAt: Date.now(),
    };
    saveSong(fresh);
    setSelectedId(fresh.id);
    setDraft(fresh);
    setEditing(true);
    setAutoScroll(false);
    setSheetTranspose(0);
  };

  const handleExport = () => {
    const json = exportBackupJson(store);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonic-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg({ ok: true, text: 'Offline JSON backup exported.' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result ?? ''), true);
      if (res.ok) {
        replaceStore(res.data);
        setSelectedId(res.data.songs[0]?.id ?? '');
        setBackupMsg({ ok: true, text: 'Backup imported successfully!' });
      } else {
        setBackupMsg({ ok: false, text: res.error });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderSheetLine = (line: string, idx: number) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={idx} className="h-3" />;
    }
    const sectionMatch = trimmed.match(/^---\s*(.+?)\s*---$/);
    if (sectionMatch) {
      return (
        <div
          key={idx}
          className={`${stageMode ? 'text-sm mt-5 mb-1.5' : 'text-[11px] mt-4 mb-1'} font-bold uppercase tracking-widest text-fuchsia-300 border-b border-fuchsia-500/25 pb-0.5`}
        >
          {sectionMatch[1]}
        </div>
      );
    }
    const parts = line.split(/(\[[^\]]+\])/g);
    return (
      <div
        key={idx}
        className={`${stageMode ? 'leading-10 text-lg' : 'leading-8 text-sm'} text-slate-200 font-mono`}
      >
        {parts.map((part, pIdx) => {
          const m = part.match(/^\[([^\]]+)\]$/);
          if (!m) return <span key={pIdx}>{part}</span>;
          const sym = m[1];
          return (
            <button
              key={pIdx}
              onClick={() => {
                const parsed = parseChordSymbol(sym);
                if (parsed) {
                  const data = getChordData(parsed.rootPc, parsed.qualityId, preferFlats);
                  playChordAudio(data.midiNotes, instrument);
                  if (!stageMode) openChord(parsed.rootPc, parsed.qualityId);
                }
              }}
              className={`mx-0.5 px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-bold hover:bg-cyan-500/35 cursor-pointer ${
                stageMode ? 'text-base' : 'text-xs'
              }`}
            >
              {sym}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={
        stageMode
          ? `fixed inset-0 z-50 bg-black p-6 flex flex-col gap-4 transition-shadow duration-75 ${
            strobeFlash
              ? metroRunning && metroBeat === 0
                ? 'ring-4 ring-inset ring-emerald-400'
                : 'ring-4 ring-inset ring-cyan-400/80'
              : ''
            }`
          : 'space-y-4'
      }
    >
      {!stageMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-wide text-white">
              Songbook, Stage Mode &amp; Offline Backup
            </h1>
            <p className="text-xs text-slate-400">
              In-sheet live transpose, Stage Mode with Screen Wake Lock, Auto-Scroll, Print/PDF, and JSON backup
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleNewSong}
              className="btn-neon px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Song
            </button>
            <button
              onClick={handleExport}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> Export JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:border-fuchsia-400 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-fuchsia-400" /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      )}

      {backupMsg && !stageMode && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs border ${
            backupMsg.ok
              ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-400/50 bg-rose-500/10 text-rose-200'
          }`}
        >
          {backupMsg.text}
        </div>
      )}

      <div className={stageMode ? 'flex-1 flex flex-col min-h-0' : 'grid grid-cols-1 lg:grid-cols-3 gap-4'}>
        {!stageMode && (
          <div className="glass rounded-2xl p-4 space-y-2">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" /> Saved Songs ({store.songs.length})
            </div>
            <div className="space-y-1.5">
              {store.songs.map(s => (
                <div
                  key={s.id}
                  className={`rounded-xl p-2.5 border flex items-center justify-between gap-2 ${
                    activeSong?.id === s.id
                      ? 'border-cyan-400/60 bg-cyan-500/12'
                      : 'border-slate-800 bg-[#080d1a]'
                  }`}
                >
                  <button
                    onClick={() => {
                      setSelectedId(s.id);
                      setDraft(s);
                      setEditing(false);
                      setAutoScroll(false);
                      setSheetTranspose(0);
                    }}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-white truncate">{s.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono truncate">
                      {s.key} • {s.bpm} BPM {s.capo > 0 ? `• Capo ${s.capo}` : ''}
                    </div>
                  </button>
                  <button
                    onClick={() => deleteSong(s.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                    aria-label="Delete song"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Song Viewer / Editor */}
        <div
          className={`${
            stageMode ? 'flex-1 flex flex-col min-h-0' : 'lg:col-span-2'
          } glass rounded-2xl p-5 space-y-4`}
        >
          {activeSong ? (
            editing ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={draft.title}
                    onChange={e => setDraft({ ...draft, title: e.target.value })}
                    placeholder="Song Title"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                  <input
                    value={draft.artist}
                    onChange={e => setDraft({ ...draft, artist: e.target.value })}
                    placeholder="Artist"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    value={draft.key}
                    onChange={e => setDraft({ ...draft, key: e.target.value })}
                    placeholder="Key (e.g. G Major)"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs font-mono text-cyan-200"
                  />
                  <input
                    type="number"
                    value={draft.bpm}
                    onChange={e => setDraft({ ...draft, bpm: Number(e.target.value) })}
                    placeholder="BPM"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs font-mono text-cyan-200"
                  />
                  <input
                    type="number"
                    min={0}
                    max={9}
                    value={draft.capo}
                    onChange={e => setDraft({ ...draft, capo: Number(e.target.value) })}
                    placeholder="Capo"
                    className="rounded-xl bg-[#070b16] border border-slate-700 px-3 py-1.5 text-xs font-mono text-cyan-200"
                  />
                </div>
                <textarea
                  rows={10}
                  value={draft.content}
                  onChange={e => setDraft({ ...draft, content: e.target.value })}
                  className="w-full rounded-xl bg-[#070b16] border border-slate-700 p-3 font-mono text-xs text-cyan-100 outline-none focus:border-cyan-400"
                />
                <button
                  onClick={() => {
                    saveSong({ ...draft, updatedAt: Date.now() });
                    setEditing(false);
                  }}
                  className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Save Song
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-xl font-bold text-white">{activeSong.title}</h2>
                    <div className="text-xs font-mono text-cyan-300">
                      {activeSong.artist ? `${activeSong.artist} • ` : ''}
                      {activeSong.key} • {activeSong.bpm} BPM
                      {activeSong.capo > 0 ? ` • Capo ${activeSong.capo}` : ''}
                      {sheetTranspose !== 0 ? ` • Shift ${sheetTranspose > 0 ? '+' : ''}${sheetTranspose} st` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Cross-module Context Piping: sync global BPM + Drone Key to this song */}
                    <button
                      onClick={handleSyncSongToStudio}
                      className="px-2.5 py-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-xs font-semibold text-fuchsia-200 flex items-center gap-1 cursor-pointer"
                      title="Sync Metronome BPM & Background Drone Key to this song"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      Sync BPM + Drone
                    </button>

                    {stageMode && (
                      <button
                        onClick={() => setSilentStrobe(v => !v)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          silentStrobe
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-700 text-slate-300'
                        }`}
                        title="Silent screen-edge visual beat strobe for OLED Stage Mode"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        {silentStrobe ? 'Strobe On' : 'Visual Strobe'}
                      </button>
                    )}

                    {/* In-sheet live transpose */}
                    <div className="glass-subtle rounded-xl px-1.5 py-1 flex items-center gap-1 text-xs font-mono">
                      <button
                        onClick={() => setSheetTranspose(s => s - 1)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                      >
                        -1
                      </button>
                      <span className="text-[11px] px-1 text-slate-300">
                        {sheetTranspose === 0 ? 'Key' : `${sheetTranspose > 0 ? '+' : ''}${sheetTranspose}`}
                      </span>
                      <button
                        onClick={() => setSheetTranspose(s => s + 1)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                      >
                        +1
                      </button>
                    </div>

                    <button
                      onClick={() => setAutoScroll(a => !a)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        autoScroll ? 'pill-active border' : 'btn-neon'
                      }`}
                    >
                      {autoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {autoScroll ? 'Pause' : 'Scroll'}
                    </button>

                    {autoScroll && (
                      <input
                        type="range"
                        min={1}
                        max={6}
                        value={scrollSpeed}
                        onChange={e => setScrollSpeed(Number(e.target.value))}
                        className="w-16 accent-cyan-400"
                        title="Scroll speed"
                      />
                    )}

                    <button
                      onClick={() => setStageMode(s => !s)}
                      className="px-2.5 py-1.5 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Full-screen Stage Mode with Screen Wake Lock"
                    >
                      {stageMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      {stageMode ? 'Exit Stage' : 'Stage'}
                    </button>

                    <button
                      onClick={() => window.print()}
                      className="p-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-300 cursor-pointer"
                      title="Print / Save PDF Chart"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>

                    {!stageMode && (
                      <button
                        onClick={() => {
                          setDraft(activeSong);
                          setEditing(true);
                          setAutoScroll(false);
                        }}
                        className="p-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-300 cursor-pointer"
                        aria-label="Edit song"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  ref={sheetRef}
                  className={`${stageMode ? 'flex-1' : 'max-h-[420px]'} overflow-y-auto pr-2 space-y-1.5`}
                >
                  {transposedContent.split('\n').map(renderSheetLine)}
                </div>
              </>
            )
          ) : (
            <div className="text-sm text-slate-400 py-10 text-center">
              Create a song to start your offline songbook.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
