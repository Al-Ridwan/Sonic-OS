import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Plus, Trash2, Download, Sparkles, ArrowRight } from 'lucide-react';
import { GROOVE_PATTERNS, scheduleGrooveStep, type GrooveId } from '../../audio/drums';
import { playChordAudio } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import { getChordData, getQualityDef } from '../../theory/chords';
import { LIVE_SONGWRITER_KEY } from '../../studio/currentMidi';
import { downloadMidiFile } from '../../theory/midiExport';
import { mod12, pitchClassToName, SHARP_NOTES, shouldUseFlatsForKey } from '../../theory/notes';

interface TimelineBar {
  id: string;
  section: 'Intro' | 'Verse' | 'Chorus' | 'Bridge';
  rootPc: number;
  qualityId: string;
  beats: number;
}

const INITIAL_TIMELINE: TimelineBar[] = [
  { id: 'b1', section: 'Verse', rootPc: 0, qualityId: 'Major', beats: 4 },
  { id: 'b2', section: 'Verse', rootPc: 7, qualityId: 'Major', beats: 4 },
  { id: 'b3', section: 'Verse', rootPc: 9, qualityId: 'Minor', beats: 4 },
  { id: 'b4', section: 'Verse', rootPc: 5, qualityId: 'maj7', beats: 4 },
];

export const SongwriterView: React.FC = () => {
  const { instrument, bpm, sendToTransposer } = useStudio();
  const [keyRoot, setKeyRoot] = useState(0);
  const [section, setSection] = useState<TimelineBar['section']>('Verse');
  const [groove, setGroove] = useState<GrooveId>('pop');
  const [bars, setBars] = useState<TimelineBar[]>(() => {
    try {
      const raw = localStorage.getItem(LIVE_SONGWRITER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TimelineBar[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // use the starter timeline
    }
    return INITIAL_TIMELINE;
  });
  const [playing, setPlaying] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const timerRef = useRef<number | null>(null);
  const preferFlats = shouldUseFlatsForKey(keyRoot, false);
  const stateRef = useRef({ bars, bpm, groove, instrument, preferFlats });
  stateRef.current = { bars, bpm, groove, instrument, preferFlats };

  const suggestions = useMemo(() => {
    const r = keyRoot;
    const n = (pc: number) => pitchClassToName(mod12(pc), preferFlats);
    return [
      { label: `${n(r)} (I)`, rootPc: r, qualityId: 'Major', tag: 'Tonic' },
      { label: `${n(r + 2)}m7 (ii7)`, rootPc: mod12(r + 2), qualityId: 'm7', tag: 'Subdom' },
      { label: `${n(r + 4)}m7 (iii7)`, rootPc: mod12(r + 4), qualityId: 'm7', tag: 'Mediant' },
      { label: `${n(r + 5)}maj7 (IVmaj7)`, rootPc: mod12(r + 5), qualityId: 'maj7', tag: 'Subdom' },
      { label: `${n(r + 7)} (V)`, rootPc: mod12(r + 7), qualityId: 'Major', tag: 'Dominant' },
      { label: `${n(r + 9)}m (vi)`, rootPc: mod12(r + 9), qualityId: 'Minor', tag: 'Rel Minor' },
      { label: `${n(r + 5)}m (iv)`, rootPc: mod12(r + 5), qualityId: 'Minor', tag: 'Borrowed' },
      { label: `${n(r + 8)}maj7 (bVI)`, rootPc: mod12(r + 8), qualityId: 'maj7', tag: 'Borrowed' },
      { label: `${n(r + 10)} (bVII)`, rootPc: mod12(r + 10), qualityId: 'Major', tag: 'Borrowed' },
      { label: `${n(r + 2)}7 (V/V)`, rootPc: mod12(r + 2), qualityId: '7', tag: 'Sec Dom' },
    ];
  }, [keyRoot, preferFlats]);

  const stopArrangement = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(false);
    setActiveIdx(-1);
  };

  useEffect(() => {
    return () => stopArrangement();
  }, []);

  useEffect(() => {
    const reload = () => {
      try {
        const raw = localStorage.getItem(LIVE_SONGWRITER_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as TimelineBar[];
          if (Array.isArray(parsed) && parsed.length > 0) setBars(parsed);
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('sonic-os-songwriter-updated', reload);
    return () => window.removeEventListener('sonic-os-songwriter-updated', reload);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LIVE_SONGWRITER_KEY, JSON.stringify(bars));
    } catch {
      // ignore storage quota errors
    }
  }, [bars]);

  const playArrangement = () => {
    if (bars.length === 0) return;
    stopArrangement();
    setPlaying(true);

    let barIdx = 0;
    let stepInBar = 0;
    let nextStepTs = performance.now();

    const scheduler = () => {
      const { bars: curBars, bpm: curBpm, groove: curGroove, instrument: curInst, preferFlats: curFlats } =
        stateRef.current;
      if (curBars.length === 0) {
        stopArrangement();
        return;
      }
      const now = performance.now();
      if (nextStepTs < now - 150) nextStepTs = now;
      while (nextStepTs < now + 60) {
        const safeBarIdx = barIdx % curBars.length;
        const bar = curBars[safeBarIdx];
        if (!bar) {
          stopArrangement();
          return;
        }
        if (stepInBar === 0) {
          setActiveIdx(safeBarIdx);
          const data = getChordData(bar.rootPc, bar.qualityId, curFlats);
          playChordAudio(data.midiNotes, curInst, (60 / Math.max(40, curBpm)) * bar.beats * 1.05);
        }
        scheduleGrooveStep(curGroove, stepInBar, bar.rootPc, curBpm, true);
        const stepMs = (60000 / Math.max(40, curBpm)) / 4;
        nextStepTs += stepMs;
        stepInBar++;
        if (stepInBar >= bar.beats * 4) {
          stepInBar = 0;
          barIdx = (safeBarIdx + 1) % curBars.length;
        }
      }
    };

    scheduler();
    timerRef.current = window.setInterval(scheduler, 25);
  };

  const addBar = (rootPc: number, qualityId: string) => {
    const data = getChordData(rootPc, qualityId, preferFlats);
    playChordAudio(data.midiNotes, instrument, 1.8);
    setBars(prev => [
      ...prev,
      { id: `bar-${Date.now()}-${Math.random()}`, section, rootPc, qualityId, beats: 4 },
    ]);
  };

  const handleExportMidi = () => {
    const events = bars.map(b => ({
      midiNotes: getChordData(b.rootPc, b.qualityId, preferFlats).midiNotes,
      beats: b.beats,
    }));
    downloadMidiFile(events, bpm, `sonic-os-song-${SHARP_NOTES[keyRoot]}-${bpm}bpm.mid`);
  };

  const handleSendToTransposer = () => {
    const line = bars
      .map(b => pitchClassToName(b.rootPc, preferFlats) + getQualityDef(b.qualityId).suffix)
      .join(' ');
    sendToTransposer(line);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Visual Songwriter &amp; MIDI Arranger
          </h1>
          <p className="text-xs text-slate-400">
            Build chord timelines with smart diatonic &amp; borrowed suggestions, backing band drums+bass, and .MID DAW export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={keyRoot}
            onChange={e => setKeyRoot(Number(e.target.value))}
            className="bg-[#0d1426] border border-cyan-500/35 rounded-xl px-3 py-2 text-xs font-mono text-cyan-200"
          >
            {SHARP_NOTES.map((n, i) => (
              <option key={n} value={i}>
                Key: {n} Major
              </option>
            ))}
          </select>

          <select
            value={groove}
            onChange={e => setGroove(e.target.value as GrooveId)}
            className="bg-[#0d1426] border border-fuchsia-500/35 rounded-xl px-3 py-2 text-xs text-fuchsia-200"
          >
            {GROOVE_PATTERNS.map(g => (
              <option key={g.id} value={g.id}>
                Band: {g.label}
              </option>
            ))}
          </select>

          <button
            onClick={playing ? stopArrangement : playArrangement}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              playing ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200' : 'btn-neon'
            }`}
          >
            {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {playing ? 'Stop Band' : 'Play with Band'}
          </button>

          <button
            onClick={handleExportMidi}
            className="px-3.5 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export .MID
          </button>
        </div>
      </div>

      {/* Smart Next-Chord Palette */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Click to Add Chord to Timeline
          </div>
          <div className="flex gap-1">
            {(['Intro', 'Verse', 'Chorus', 'Bridge'] as const).map(sec => (
              <button
                key={sec}
                onClick={() => setSection(sec)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  section === sec ? 'pill-active border' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {suggestions.map(s => (
            <button
              key={s.label}
              onClick={() => addBar(s.rootPc, s.qualityId)}
              className="px-3 py-2 rounded-xl bg-[#080d1a] border border-slate-700/90 hover:border-cyan-400 text-left cursor-pointer transition"
            >
              <div className="text-xs font-mono font-bold text-white flex items-center gap-1">
                <Plus className="w-3 h-3 text-cyan-400" /> {s.label}
              </div>
              <div className="text-[10px] text-fuchsia-300">{s.tag}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Bar-by-Bar Timeline */}
      <div className="glass rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
            Arrangement Timeline ({bars.length} Bars @ {bpm} BPM)
          </span>
          <button
            onClick={handleSendToTransposer}
            className="text-xs text-cyan-300 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Send to Transposer <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {bars.map((b, idx) => {
            const sym = pitchClassToName(b.rootPc, preferFlats) + getQualityDef(b.qualityId).suffix;
            const isNow = activeIdx === idx;
            return (
              <div
                key={b.id}
                className={`rounded-xl p-3 border transition relative group ${
                  isNow
                    ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_16px_rgba(0,255,157,0.35)] scale-[1.03]'
                    : 'border-slate-800 bg-[#080d1a]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>{b.section}</span>
                  <button
                    onClick={() => setBars(prev => prev.filter(x => x.id !== b.id))}
                    className="opacity-60 hover:opacity-100 text-rose-400 cursor-pointer"
                    aria-label="Remove bar"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-xl font-black font-mono neon-cyan mt-1">{sym}</div>
                <div className="text-[10px] text-slate-500 font-mono mt-1">{b.beats} beats</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
