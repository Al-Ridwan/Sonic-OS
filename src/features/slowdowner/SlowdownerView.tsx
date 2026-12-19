import React, { useEffect, useRef, useState } from 'react';
import { Upload, Play, Pause, Repeat, RotateCcw, Sparkles, Save, ArrowRight } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { analyzeAudioBufferChords, type SongAnalysisResult } from '../../audio/songAnalyzer';
import { useStudio } from '../../context/AppContext';

export const SlowdownerView: React.FC = () => {
  const { sendToTransposer, saveSong, setActiveTab, openChord } = useStudio();
  const [fileName, setFileName] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [abEnabled, setAbEnabled] = useState(true);

  // Offline Audio-to-Chord Analyzer state
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<SongAnalysisResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
      const el = audioRef.current as HTMLAudioElement & { preservesPitch?: boolean };
      el.preservesPitch = true;
    }
  }, [speed, audioUrl]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setFileName(file.name);
    setRawFile(file);
    setLoopA(null);
    setLoopB(null);
    setPlaying(false);
    setCurrentTime(0);
    setAnalysis(null);
    setAnalyzeError(null);
  };

  const handleAnalyzeChords = async () => {
    if (!rawFile) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const arrayBuf = await rawFile.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      const res = analyzeAudioBufferChords(decoded, 1.5, false);
      setAnalysis(res);
    } catch {
      setAnalyzeError('Could not decode audio file for chord analysis. Try an MP3 or WAV track.');
    } finally {
      setAnalyzing(false);
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().catch(() => {});
      setPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    const t = el.currentTime;
    setCurrentTime(t);
    if (abEnabled && loopA !== null && loopB !== null && loopB > loopA && t >= loopB) {
      el.currentTime = loopA;
    }
  };

  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSaveToSongbook = () => {
    if (!analysis || !fileName) return;
    const lines = analysis.segments
      .map(s => `[${s.symbol}] (${fmt(s.startSec)})`)
      .join('  ');
    saveSong({
      id: `analyzed-${Date.now()}`,
      title: fileName.replace(/\.[^.]+$/, ''),
      artist: 'Offline Audio Analysis',
      key: analysis.detectedKey,
      bpm: 100,
      capo: 0,
      content: lines,
      updatedAt: Date.now(),
    });
    setActiveTab('songbook');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Offline Audio Slowdowner &amp; Song-to-Chord Analyzer
          </h1>
          <p className="text-xs text-slate-400">
            Load any local MP3/WAV song to slow down solos (50%–150%), loop A–B sections, and extract timestamped chords offline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Load MP3 / WAV
          </button>

          <button
            onClick={handleAnalyzeChords}
            disabled={!rawFile || analyzing}
            className="px-4 py-2 rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Analyzing FFT...' : 'Analyze Song Chords (Offline)'}
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            onChange={handleFile}
            className="hidden"
          />
        </div>
      </div>

      {analyzeError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {analyzeError}
        </div>
      )}

      <audio
        ref={audioRef}
        src={audioUrl ?? undefined}
        onLoadedMetadata={e => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => setPlaying(false)}
      />

      <div className="glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400">Loaded Track</div>
            <div className="text-base font-bold text-white font-mono">
              {fileName ?? 'No audio file loaded yet — pick any MP3 or WAV from your device'}
            </div>
          </div>
          <div className="text-sm font-mono neon-cyan">
            {fmt(currentTime)} / {fmt(duration)}
          </div>
        </div>

        {/* Scrubber with A-B Loop Highlight */}
        <div className="space-y-2">
          <div className="relative h-4 flex items-center">
            {duration > 0 && loopA !== null && loopB !== null && loopB > loopA && (
              <div
                className="absolute h-2 rounded-full bg-fuchsia-500/40 border border-fuchsia-400/70 pointer-events-none"
                style={{
                  left: `${(loopA / duration) * 100}%`,
                  width: `${((loopB - loopA) / duration) * 100}%`,
                }}
              />
            )}
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.05}
              value={currentTime}
              disabled={!audioUrl}
              onChange={e => {
                const v = Number(e.target.value);
                setCurrentTime(v);
                if (audioRef.current) audioRef.current.currentTime = v;
              }}
              className="w-full accent-cyan-400 cursor-pointer relative z-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              onClick={togglePlay}
              disabled={!audioUrl}
              className="btn-neon px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {playing ? 'Pause' : 'Play'}
            </button>

            <button
              onClick={() => setLoopA(currentTime)}
              disabled={!audioUrl}
              className="px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 cursor-pointer disabled:opacity-40"
            >
              Set A {loopA !== null ? `(${fmt(loopA)})` : ''}
            </button>

            <button
              onClick={() => setLoopB(currentTime)}
              disabled={!audioUrl}
              className="px-3 py-2 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200 cursor-pointer disabled:opacity-40"
            >
              Set B {loopB !== null ? `(${fmt(loopB)})` : ''}
            </button>

            <button
              onClick={() => setAbEnabled(v => !v)}
              className={`px-3 py-2 rounded-xl border flex items-center gap-1 cursor-pointer ${
                abEnabled ? 'pill-active' : 'border-slate-700 text-slate-400'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" /> A–B Loop
            </button>

            <button
              onClick={() => {
                setLoopA(null);
                setLoopB(null);
              }}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
              title="Clear A-B markers"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Speed Control */}
        <div className="glass-subtle rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="uppercase tracking-wider text-slate-400">
              Playback Speed (Pitch Preserved)
            </span>
            <span className="font-mono text-base font-bold neon-emerald">
              {Math.round(speed * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={speed}
            onChange={e => setSpeed(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex flex-wrap gap-2">
            {[0.5, 0.65, 0.75, 0.85, 1.0, 1.15, 1.25].map(s => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-mono cursor-pointer ${
                  Math.abs(speed - s) < 0.01 ? 'pill-active' : 'border-slate-700 text-slate-300'
                }`}
              >
                {Math.round(s * 100)}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Offline Song-to-Chord Analysis Results */}
      {analysis && (
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-fuchsia-300 font-bold">
                Offline Detected Chord Timeline ({analysis.segments.length} changes)
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Detected Key: <span className="font-mono text-emerald-300 font-bold">{analysis.detectedKey}</span> &bull;
                Unique Chords: <span className="font-mono text-cyan-200">{analysis.uniqueChords.join(', ')}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleSaveToSongbook}
                className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save to Songbook
              </button>
              <button
                onClick={() => sendToTransposer(analysis.progressionLine)}
                className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                Send to Jam Band <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto pr-1">
            {analysis.segments.map((seg, idx) => {
              const isNow = currentTime >= seg.startSec && currentTime < seg.endSec;
              return (
                <button
                  key={`${seg.startSec}-${idx}`}
                  onClick={() => {
                    if (audioRef.current) {
                      audioRef.current.currentTime = seg.startSec;
                      setCurrentTime(seg.startSec);
                    }
                  }}
                  onDoubleClick={() => openChord(seg.rootPc, seg.qualityId)}
                  title="Click to seek • Double-click to open chord diagram"
                  className={`px-3 py-2 rounded-xl border font-mono text-left transition cursor-pointer ${
                    isNow
                      ? 'border-emerald-400 bg-emerald-500/25 shadow-[0_0_14px_rgba(0,255,157,0.35)] scale-105'
                      : 'border-slate-800 bg-[#080d1a] hover:border-cyan-400/50'
                  }`}
                >
                  <div className="text-[10px] text-slate-400">{fmt(seg.startSec)}</div>
                  <div className="text-sm font-black text-cyan-200">{seg.symbol}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
