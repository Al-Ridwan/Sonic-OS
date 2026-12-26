import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Download, Play, Square, Trash2, Sparkles, Upload } from 'lucide-react';
import { transcribePolyphonicAudioBuffer } from '../../ai/onnxWorkerClient';
import { getAudioContext } from '../../audio/context';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playSingleNote } from '../../audio/synth';
import { NeuralAudioPackBar } from '../../components/NeuralAudioPackBar';
import { useStudio } from '../../context/AppContext';
import { KALIMBA_LAYOUTS } from '../../theory/kalimba';
import { downloadMidiFile } from '../../theory/midiExport';
import { freqToNoteInfo } from '../../theory/notes';

interface CapturedNote {
  id: number;
  midi: number;
  label: string;
  timeSec: number;
}

const GUITAR_OPEN_MIDI = [64, 59, 55, 50, 45, 40]; // high E4 down to low E2
const GUITAR_STR_LABELS = ['e', 'B', 'G', 'D', 'A', 'E'];

function buildGuitarTab(notes: CapturedNote[]): string {
  const lines = GUITAR_STR_LABELS.map(l => `${l}|-`);
  for (const n of notes) {
    let bestStr = 0;
    let bestFret = 99;
    for (let s = 0; s < 6; s++) {
      const f = n.midi - GUITAR_OPEN_MIDI[s];
      if (f >= 0 && f <= 15 && f < bestFret) {
        bestFret = f;
        bestStr = s;
      }
    }
    const fretStr = bestFret <= 15 ? String(bestFret) : '?';
    const pad = fretStr.length === 2 ? '--' : '-';
    for (let s = 0; s < 6; s++) {
      lines[s] += s === bestStr ? `${fretStr}-` : `${pad}-`;
    }
  }
  return lines.map(l => `${l}|`).join('\n');
}

function buildKalimbaKtab(notes: CapturedNote[]): string {
  const tines = KALIMBA_LAYOUTS['17-c'].tines;
  return notes
    .map(n => {
      // Snap to nearest C-major kalimba tine (wrapping octave into C4..E6 if needed)
      let m = n.midi;
      while (m < 60) m += 12;
      while (m > 88) m -= 12;
      let nearest = tines[0];
      let minDist = 99;
      for (const t of tines) {
        const d = Math.abs(t.midi - m);
        if (d < minDist) {
          minDist = d;
          nearest = t;
        }
      }
      return nearest.jianpu;
    })
    .join(' ');
}

export const TranscriberView: React.FC = () => {
  const { a4Hz, bpm, instrument } = useStudio();
  const [listening, setListening] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [notes, setNotes] = useState<CapturedNote[]>([]);
  const [liveNote, setLiveNote] = useState<string>('—');
  const [err, setErr] = useState<string | null>(null);
  const [polyBusy, setPolyBusy] = useState(false);
  const [polyEngineLabel, setPolyEngineLabel] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const startTsRef = useRef<number>(0);
  const lastCaptureRef = useRef<{ midi: number; ts: number }>({ midi: -1, ts: 0 });
  const playTimersRef = useRef<number[]>([]);

  const stopPlayback = () => {
    playTimersRef.current.forEach(id => window.clearTimeout(id));
    playTimersRef.current = [];
    setIsPlaying(false);
  };

  const stopListening = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setListening(false);
  };

  const toggleListening = async () => {
    if (listening) {
      stopListening();
      return;
    }
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = getAudioContext();
      await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      startTsRef.current = performance.now();
      setListening(true);

      const tick = () => {
        if (!streamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const pitch = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (pitch.freq && pitch.rms > 0.025) {
          const info = freqToNoteInfo(pitch.freq, a4Hz, false);
          const label = `${info.note}${info.octave}`;
          setLiveNote(label);
          const now = performance.now();
          if (
            Math.abs(info.cents) < 35 &&
            (lastCaptureRef.current.midi !== info.midi || now - lastCaptureRef.current.ts > 320)
          ) {
            lastCaptureRef.current = { midi: info.midi, ts: now };
            setNotes(prev => [
              ...prev,
              {
                id: Date.now() + Math.random(),
                midi: info.midi,
                label,
                timeSec: Number(((now - startTsRef.current) / 1000).toFixed(2)),
              },
            ]);
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setErr('Microphone permission denied.');
      stopListening();
    }
  };

  useEffect(() => {
    return () => {
      stopListening();
      stopPlayback();
    };
  }, []);

  const guitarTab = useMemo(() => buildGuitarTab(notes), [notes]);
  const kalimbaTab = useMemo(() => buildKalimbaKtab(notes), [notes]);

  const handlePlayback = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    if (notes.length === 0) return;
    stopPlayback();
    setIsPlaying(true);
    const stepMs = Math.round((60 / Math.max(50, bpm)) * 500);
    notes.forEach((n, idx) => {
      const id = window.setTimeout(() => {
        playSingleNote(n.midi, instrument, 0.9, 0.16);
      }, idx * stepMs);
      playTimersRef.current.push(id);
    });
    const endId = window.setTimeout(() => {
      setIsPlaying(false);
      playTimersRef.current = [];
    }, notes.length * stepMs + 250);
    playTimersRef.current.push(endId);
  };

  const handleClearNotes = () => {
    stopPlayback();
    setNotes([]);
  };

  const handleExportMidi = () => {
    if (notes.length === 0) return;
    downloadMidiFile(
      notes.map(n => ({ midiNotes: [n.midi], beats: 1 })),
      bpm,
      'sonic-os-transcribed-melody.mid'
    );
  };

  const handlePolyphonicFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setPolyBusy(true);
    try {
      const ab = await file.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(ab);
      const res = await transcribePolyphonicAudioBuffer(decoded);
      const converted: CapturedNote[] = res.notes.map((ev, i) => {
        const freq = 440 * Math.pow(2, (ev.midi - 69) / 12);
        const info = freqToNoteInfo(freq, a4Hz, false);
        return {
          id: Date.now() + i,
          midi: ev.midi,
          label: `${info.note}${info.octave}`,
          timeSec: ev.timeSec,
        };
      });
      setNotes(converted);
      setPolyEngineLabel(
        res.engine === 'onnx-basic-pitch'
          ? `ONNX Basic Pitch (${converted.length} notes)`
          : `Polyphonic HPS Worker (${converted.length} notes)`
      );
    } catch {
      setErr('Could not decode audio file for polyphonic transcription. Try a WAV or MP3 file.');
    } finally {
      setPolyBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            Live Audio-to-MIDI, Guitar TAB &amp; Kalimba Transcriber
          </h1>
          <p className="text-xs text-slate-400">
            Sing, hum, or upload audio — runs 0 MB offline DSP or optional Basic Pitch ONNX for polyphonic Guitar TAB, Kalimba KTab &amp; .MID
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handlePolyphonicFile}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={polyBusy}
            className="px-3.5 py-2 rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-xs font-semibold text-fuchsia-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Upload className="w-3.5 h-3.5" />
            {polyBusy ? 'Transcribing AI…' : 'Polyphonic Audio (AI)'}
          </button>
          <button
            onClick={toggleListening}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer border ${
              listening ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? `Recording (${liveNote})` : 'Record Melody'}
          </button>
          <button
            onClick={handlePlayback}
            disabled={notes.length === 0 && !isPlaying}
            className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
              isPlaying
                ? 'border-rose-400 bg-rose-500/20 text-rose-200 font-bold'
                : 'border-cyan-500/40 text-cyan-200'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Stop' : 'Play'}
          </button>
          <button
            onClick={handleExportMidi}
            disabled={notes.length === 0}
            className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Export .MID
          </button>
          <button
            onClick={handleClearNotes}
            disabled={notes.length === 0 && !isPlaying}
            className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-40"
            title="Clear transcription"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <NeuralAudioPackBar mode="pitch" compact />

      {err && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          {err}
        </div>
      )}

      {/* Captured Note Pills */}
      <div className="glass rounded-2xl p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            Captured Notes ({notes.length})
          </div>
          {polyEngineLabel && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200">
              Engine: {polyEngineLabel}
            </span>
          )}
        </div>
        {notes.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">
            Click <strong>Record Melody</strong> and hum, whistle, or pluck a clear melody to auto-generate TAB, Kalimba KTab, and MIDI.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {notes.map(n => (
              <button
                key={n.id}
                onClick={() => playSingleNote(n.midi, instrument, 0.8)}
                className="px-2.5 py-1 rounded-lg border border-cyan-500/35 bg-cyan-500/12 font-mono text-xs text-cyan-200 cursor-pointer"
              >
                {n.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Auto-Generated Guitar TAB & Kalimba KTab */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            Auto-Generated Guitar TAB (Standard EADGBE)
          </div>
          <pre className="rounded-xl bg-[#060a14] border border-slate-800 p-3 font-mono text-xs text-cyan-100 overflow-x-auto leading-relaxed">
            {guitarTab}
          </pre>
        </div>

        <div className="glass rounded-2xl p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
            Auto-Generated 17-Key Kalimba KTab
          </div>
          <div className="rounded-xl bg-[#060a14] border border-slate-800 p-3 font-mono text-sm text-fuchsia-200 min-h-[112px]">
            {kalimbaTab || '—'}
          </div>
        </div>
      </div>
    </div>
  );
};
