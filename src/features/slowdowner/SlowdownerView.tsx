import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Play,
  Pause,
  Repeat,
  RotateCcw,
  Sparkles,
  Save,
  ArrowRight,
  Sliders,
  Download,
} from 'lucide-react';
import { separateAudioBufferStems } from '../../ai/onnxWorkerClient';
import { getAudioContext } from '../../audio/context';
import { runDeconstructInWorker } from '../../audio/deconstructorWorkerClient';
import { mixDownToMono } from '../../audio/songDeconstructor';
import {
  attachStemMixerToAudioElement,
  DEFAULT_STEM_LEVELS,
  STEM_PRESETS,
  type StemId,
  type StemLevels,
  type StemMixerHandle,
} from '../../audio/stemSeparator';
import { NeuralAudioPackBar } from '../../components/NeuralAudioPackBar';
import { showToast } from '../../components/studioDialogBus';
import { useStudio } from '../../context/AppContext';

const STEM_META: { id: StemId; label: string; sub: string; accent: string }[] = [
  { id: 'vocals', label: 'Vocals / Lead', sub: 'Center Mid (220Hz–4.2kHz)', accent: 'accent-fuchsia-400' },
  { id: 'bass', label: 'Bass / Sub', sub: 'Low End (<220Hz)', accent: 'accent-emerald-400' },
  { id: 'instruments', label: 'Guitar / Keys', sub: 'Stereo Sides (Backing)', accent: 'accent-cyan-400' },
  { id: 'drums', label: 'Drums / Air', sub: 'Highs & Cymbals (>4.2kHz)', accent: 'accent-amber-400' },
];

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
  const [analysis, setAnalysis] = useState<{
    detectedKey: string;
    bpm: number;
    uniqueChords: string[];
    progressionLine: string;
    segments: Array<{ startSec: number; endSec: number; symbol: string; rootPc: number; qualityId: string }>;
  } | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Offline 4-Stem Isolator state
  const [stemLevels, setStemLevels] = useState<StemLevels>(DEFAULT_STEM_LEVELS);
  const [soloStem, setSoloStem] = useState<StemId | null>(null);
  const stemMixerRef = useRef<StemMixerHandle | null>(null);

  // Offline AI Worker 4-Stem Export state
  const [aiStemsBusy, setAiStemsBusy] = useState(false);
  const [aiStemUrls, setAiStemUrls] = useState<{ id: StemId; label: string; url: string }[]>([]);
  const [aiStemEngine, setAiStemEngine] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const ensureStemMixer = () => {
    if (!stemMixerRef.current && audioRef.current) {
      try {
        stemMixerRef.current = attachStemMixerToAudioElement(audioRef.current, stemLevels);
      } catch {
        // ignore if already attached
      }
    }
  };

  useEffect(() => {
    const effective: StemLevels = soloStem
      ? {
          vocals: soloStem === 'vocals' ? Math.max(1, stemLevels.vocals) : 0,
          bass: soloStem === 'bass' ? Math.max(1, stemLevels.bass) : 0,
          instruments: soloStem === 'instruments' ? Math.max(1, stemLevels.instruments) : 0,
          drums: soloStem === 'drums' ? Math.max(1, stemLevels.drums) : 0,
        }
      : stemLevels;
    stemMixerRef.current?.setLevels(effective);
  }, [stemLevels, soloStem]);

  useEffect(() => {
    return () => {
      stemMixerRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      aiStemUrls.forEach(s => URL.revokeObjectURL(s.url));
    };
  }, [aiStemUrls]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
      const el = audioRef.current as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      el.preservesPitch = true;
      el.webkitPreservesPitch = true;
    }
  }, [speed, audioUrl]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    aiStemUrls.forEach(s => URL.revokeObjectURL(s.url));
    setAiStemUrls([]);
    setAiStemEngine(null);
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
      const mono = mixDownToMono(decoded);
      const { analysis: res } = await runDeconstructInWorker(mono, decoded.sampleRate, false);
      setAnalysis({
        detectedKey: res.detectedKey,
        bpm: res.bpm,
        uniqueChords: res.uniqueChords,
        progressionLine: res.progressionLine,
        segments: res.chordTimeline.map(c => ({
          startSec: c.startSec,
          endSec: c.endSec,
          symbol: c.symbol,
          rootPc: c.rootPc,
          qualityId: c.qualityId,
        })),
      });
    } catch {
      setAnalyzeError('Could not decode audio file for chord analysis. Try an MP3 or WAV track.');
    } finally {
      setAnalyzing(false);
    }
  };

  const encodeMonoWavUrl = (samples: Float32Array, sampleRate: number): string => {
    const numSamples = samples.length;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
  };

  const handleAiSeparateStems = async () => {
    if (!rawFile || aiStemsBusy) return;
    setAiStemsBusy(true);
    setAnalyzeError(null);
    aiStemUrls.forEach(s => URL.revokeObjectURL(s.url));
    setAiStemUrls([]);
    try {
      const ab = await rawFile.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(ab);
      const res = await separateAudioBufferStems(decoded);
      if (res.truncated) {
        showToast('ONNX stem separation capped at 32s to keep browser memory safe.', 'warning');
      }
      setAiStemEngine(res.engine === 'onnx-stems' ? 'ONNX Neural Stems' : 'Offline Spectral-Mask Worker');
      setAiStemUrls([
        { id: 'vocals', label: 'Vocals', url: encodeMonoWavUrl(res.vocals, res.sampleRate) },
        { id: 'bass', label: 'Bass', url: encodeMonoWavUrl(res.bass, res.sampleRate) },
        { id: 'drums', label: 'Drums', url: encodeMonoWavUrl(res.drums, res.sampleRate) },
        { id: 'instruments', label: 'Instruments', url: encodeMonoWavUrl(res.instruments, res.sampleRate) },
      ]);
    } catch {
      setAnalyzeError('Could not run offline AI stem separation on this audio file.');
    } finally {
      setAiStemsBusy(false);
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    ensureStemMixer();
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      getAudioContext().resume().catch(() => {});
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  // High-precision rAF A-B loop check (replaces ~250ms onTimeUpdate overshoot)
  useEffect(() => {
    if (!playing || !abEnabled || loopA === null || loopB === null || loopB <= loopA) return;
    let raf = 0;
    const checkLoop = () => {
      const el = audioRef.current;
      if (el && !el.paused && el.currentTime >= loopB) {
        el.currentTime = loopA;
      }
      raf = requestAnimationFrame(checkLoop);
    };
    raf = requestAnimationFrame(checkLoop);
    return () => cancelAnimationFrame(raf);
  }, [playing, abEnabled, loopA, loopB]);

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
      bpm: analysis.bpm,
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
            Offline Audio Slowdowner, 4-Stem Isolator &amp; Chord Analyzer
          </h1>
          <p className="text-xs text-slate-400">
            Load any local MP3/WAV to isolate/mute stems (0 MB instant DSP or optional HTDemucs ONNX), slow down solos (50%–150%), loop A–B, and extract chords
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

          <button
            onClick={handleAiSeparateStems}
            disabled={!rawFile || aiStemsBusy}
            className="px-4 py-2 rounded-xl border border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Sliders className="w-4 h-4" />
            {aiStemsBusy ? 'Separating Stems…' : 'AI Separate 4 Stems (WAV)'}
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

      <NeuralAudioPackBar mode="stems" compact />

      {analyzeError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {analyzeError}
        </div>
      )}

      {aiStemUrls.length > 0 && (
        <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Separated Offline Stems ({aiStemEngine})
            </div>
            <span className="text-[10px] font-mono text-slate-400">Preview or download isolated WAV stems</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {aiStemUrls.map(stem => (
              <div key={stem.id} className="rounded-xl border border-slate-800 bg-[#070c18] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{stem.label}</span>
                  <a
                    href={stem.url}
                    download={`${(fileName || 'track').replace(/\.[^.]+$/, '')}-${stem.id}.wav`}
                    className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> WAV
                  </a>
                </div>
                <audio controls src={stem.url} className="w-full h-8" />
              </div>
            ))}
          </div>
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

        {/* Real-Time Offline 4-Stem Isolator & Mixer (Zero-Bloat Mid/Side + 3-Band Crossover) */}
        <div className="glass-subtle rounded-xl p-4 space-y-3 border border-cyan-500/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Offline 4-Stem Isolator &amp; Mixer (Real-Time DSP)
              </div>
              <div className="text-[11px] text-slate-400">
                Mute vocals for karaoke, cut stereo backing guitars to jam along, or solo the bassline — 100% offline with zero downloads
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STEM_PRESETS.map(p => (
                <button
                  key={p.id}
                  onClick={() => {
                    ensureStemMixer();
                    setSoloStem(null);
                    setStemLevels(p.levels);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 hover:border-cyan-400 text-[11px] text-slate-200 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STEM_META.map(stem => {
              const val = stemLevels[stem.id];
              const isSolo = soloStem === stem.id;
              const isMuted = val === 0 || (soloStem !== null && !isSolo);
              return (
                <div
                  key={stem.id}
                  className={`rounded-xl p-3 border space-y-2 ${
                    isSolo
                      ? 'border-emerald-400/60 bg-emerald-500/10'
                      : isMuted
                        ? 'border-slate-800 bg-slate-950/60 opacity-65'
                        : 'border-slate-800 bg-[#070c18]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <div className="text-xs font-bold text-white">{stem.label}</div>
                      <div className="text-[10px] text-slate-400">{stem.sub}</div>
                    </div>
                    <span className="font-mono text-xs text-cyan-300">
                      {Math.round(val * 100)}%
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={val}
                    onChange={e => {
                      ensureStemMixer();
                      setStemLevels(prev => ({ ...prev, [stem.id]: Number(e.target.value) }));
                    }}
                    className={`w-full cursor-pointer ${stem.accent}`}
                  />

                  <div className="flex gap-1.5">
                    <button
                      onClick={() => {
                        ensureStemMixer();
                        setStemLevels(prev => ({
                          ...prev,
                          [stem.id]: prev[stem.id] === 0 ? 1 : 0,
                        }));
                      }}
                      className={`flex-1 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                        val === 0
                          ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                          : 'border-slate-700 text-slate-300 hover:border-rose-400/40'
                      }`}
                    >
                      {val === 0 ? 'MUTED' : 'M'}
                    </button>
                    <button
                      onClick={() => {
                        ensureStemMixer();
                        setSoloStem(prev => (prev === stem.id ? null : stem.id));
                      }}
                      className={`flex-1 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                        isSolo
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                          : 'border-slate-700 text-slate-300 hover:border-emerald-400/40'
                      }`}
                    >
                      {isSolo ? 'SOLO' : 'S'}
                    </button>
                  </div>
                </div>
              );
            })}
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
