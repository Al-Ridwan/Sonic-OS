import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Play, Trash2, Download, Volume2, VolumeX, AlertTriangle, Layers } from 'lucide-react';
import { separateAudioBufferStems } from '../../ai/onnxWorkerClient';
import { getAudioContext } from '../../audio/context';
import { getChannelInput } from '../../audio/studioBus';
import { encodeAudioBuffersToWav } from '../../audio/wavExport';
import { NeuralAudioPackBar } from '../../components/NeuralAudioPackBar';
import { showToast } from '../../components/studioDialogBus';
import { useStudio } from '../../context/AppContext';

interface LoopTrack {
  id: number;
  name: string;
  buffer: AudioBuffer | null;
  peaks: number[];
  volume: number;
  muted: boolean;
}

const INITIAL_TRACKS: LoopTrack[] = [
  { id: 1, name: 'Track 1 (Rhythm)', buffer: null, peaks: [], volume: 0.85, muted: false },
  { id: 2, name: 'Track 2 (Lead)', buffer: null, peaks: [], volume: 0.85, muted: false },
  { id: 3, name: 'Track 3 (Bass / Perc)', buffer: null, peaks: [], volume: 0.85, muted: false },
  { id: 4, name: 'Track 4 (Vocal / Idea)', buffer: null, peaks: [], volume: 0.85, muted: false },
];

function computePeaks(buf: AudioBuffer, bars = 40): number[] {
  const ch = buf.getChannelData(0);
  const block = Math.max(1, Math.floor(ch.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * block;
    for (let j = 0; j < block && start + j < ch.length; j++) {
      const v = Math.abs(ch[start + j]);
      if (v > max) max = v;
    }
    peaks.push(Math.min(1, max));
  }
  return peaks;
}

export const LooperView: React.FC = () => {
  const { bpm } = useStudio();
  const [tracks, setTracks] = useState<LoopTrack[]>(INITIAL_TRACKS);
  const [bars, setBars] = useState<2 | 4 | 8>(4);
  const [recordingTrack, setRecordingTrack] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [stemImporting, setStemImporting] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackNodesRef = useRef<Map<number, { source: AudioBufferSourceNode; gain: GainNode }>>(
    new Map()
  );
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);

  const loopDurationSec = (60 / bpm) * 4 * bars;

  const stopTrackNode = (trackId: number) => {
    const node = trackNodesRef.current.get(trackId);
    if (node) {
      try {
        node.source.stop();
        node.source.disconnect();
        node.gain.disconnect();
      } catch {
        // ignore already-stopped sources
      }
      trackNodesRef.current.delete(trackId);
    }
  };

  const stopPlayback = () => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    trackNodesRef.current.forEach(node => {
      try {
        node.gain.gain.cancelScheduledValues(now);
        node.gain.gain.setValueAtTime(node.gain.gain.value, now);
        node.gain.gain.linearRampToValueAtTime(0, now + 0.012);
        node.source.stop(now + 0.015);
      } catch {
        // ignore
      }
    });
    trackNodesRef.current.clear();
    cancelAnimationFrame(rafRef.current);
    setIsPlaying(false);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const startPlayback = async (overrideTracks?: LoopTrack[]) => {
    const list = overrideTracks ?? tracks;
    const playable = list.filter(t => t.buffer);
    if (playable.length === 0) return;

    stopPlayback();
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const t0 = ctx.currentTime + 0.03;

    playable.forEach(t => {
      if (!t.buffer) return;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = t.buffer;
      src.loop = true;
      gain.gain.setValueAtTime(t.muted ? 0 : t.volume, t0);
      src.connect(gain).connect(getChannelInput('looper', ctx));
      src.start(t0);
      trackNodesRef.current.set(t.id, { source: src, gain });
    });

    setIsPlaying(true);

    const masterDurSec = Math.max(0.5, playable[0]?.buffer?.duration ?? loopDurationSec);
    const startCtx = t0;
    const tick = () => {
      const elapsed = Math.max(0, ctx.currentTime - startCtx) % masterDurSec;
      setProgress(elapsed / masterDurSec);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startRecordingTrack = async (trackId: number) => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone recording (MediaRecorder) is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        setRecordingTrack(null);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        try {
          const arr = await blob.arrayBuffer();
          const ctx = getAudioContext();
          const decoded = await ctx.decodeAudioData(arr);
          // Quantize overdubs to the first existing track's exact length when present so tracks never drift out of sync
          const existingRef = tracks.find(t => t.buffer && t.id !== trackId)?.buffer ?? null;
          const targetSamples = existingRef
            ? Math.max(1024, Math.round(existingRef.duration * decoded.sampleRate))
            : Math.max(1024, Math.round(loopDurationSec * decoded.sampleRate));
          const quantized = ctx.createBuffer(1, targetSamples, decoded.sampleRate);
          const dst = quantized.getChannelData(0);
          const src0 = decoded.getChannelData(0);
          const src1 = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : null;
          const copyLen = Math.min(targetSamples, decoded.length);
          for (let i = 0; i < copyLen; i++) {
            dst[i] = src1 ? 0.5 * (src0[i] + src1[i]) : src0[i];
          }
          const fadeSamples = Math.min(Math.floor(decoded.sampleRate * 0.008), Math.floor(targetSamples / 4));
          for (let i = 0; i < fadeSamples; i++) {
            const g = i / fadeSamples;
            dst[i] *= g;
            dst[targetSamples - 1 - i] *= g;
          }
          const peaks = computePeaks(quantized);
          stopTrackNode(trackId);
          setTracks(prev => {
            const next = prev.map(t =>
              t.id === trackId ? { ...t, buffer: quantized, peaks, muted: false } : t
            );
            return next;
          });
        } catch {
          setError('Could not decode recorded audio clip. Try recording for at least 1 second.');
        }
      };

      // Play existing tracks while overdubbing
      if (tracks.some(t => t.buffer && t.id !== trackId)) {
        startPlayback();
      }

      setRecordingTrack(trackId);
      recorder.start();

      // Auto-stop at quantized bar boundary
      timerRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }, loopDurationSec * 1000);
    } catch {
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      setRecordingTrack(null);
      setError('Microphone access was denied. Allow mic permission to record loops.');
    }
  };

  const stopRecordingNow = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  const handleExportWav = () => {
    const valid = tracks
      .filter(t => t.buffer)
      .map(t => ({ buffer: t.buffer!, volume: t.volume, muted: t.muted }));
    const blob = encodeAudioBuffersToWav(valid);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonic-os-loop-${bpm}bpm.wav`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportSongStems = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStemImporting(`Separating "${file.name}" into 4 loop tracks (Demucs / Worker)...`);
    try {
      stopPlayback();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      const res = await separateAudioBufferStems(decoded);
      if (res.truncated) {
        showToast('ONNX stem separation capped at 32s to keep browser memory safe.', 'warning');
      }
      const makeBuf = (pcm: Float32Array) => {
        const ab = ctx.createBuffer(1, pcm.length, res.sampleRate);
        ab.getChannelData(0).set(pcm);
        return ab;
      };
      const stemDefs: Array<{ id: number; name: string; buf: AudioBuffer }> = [
        { id: 1, name: 'Track 1 (Guitar / Keys)', buf: makeBuf(res.instruments) },
        { id: 2, name: 'Track 2 (Vocals / Lead)', buf: makeBuf(res.vocals) },
        { id: 3, name: 'Track 3 (Bass)', buf: makeBuf(res.bass) },
        { id: 4, name: 'Track 4 (Drums)', buf: makeBuf(res.drums) },
      ];
      const nextTracks: LoopTrack[] = stemDefs.map(s => ({
        id: s.id,
        name: s.name,
        buffer: s.buf,
        peaks: computePeaks(s.buf),
        volume: 0.85,
        muted: false,
      }));
      setTracks(nextTracks);
    } catch {
      setError('Could not separate audio file into stems. Try an MP3 or WAV file.');
    } finally {
      setStemImporting(null);
      e.target.value = '';
    }
  };

  const hasAnyTrack = tracks.some(t => t.buffer !== null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">4-Track Quantized Riff Looper</h1>
          <p className="text-xs text-slate-400">
            Record up to 4 layered mic/instrument loops quantized to {bpm} BPM ({loopDurationSec.toFixed(1)}s) &bull; 100% offline WAV export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={bars}
            onChange={e => setBars(Number(e.target.value) as 2 | 4 | 8)}
            className="bg-[#0d1426] border border-cyan-500/35 rounded-xl px-3 py-2 text-xs font-mono text-cyan-200"
          >
            <option value={2}>2 Bars ({((60 / bpm) * 8).toFixed(1)}s)</option>
            <option value={4}>4 Bars ({((60 / bpm) * 16).toFixed(1)}s)</option>
            <option value={8}>8 Bars ({((60 / bpm) * 32).toFixed(1)}s)</option>
          </select>

          <button
            onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
            disabled={!hasAnyTrack && !isPlaying}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
              isPlaying
                ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200'
                : 'btn-neon'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {isPlaying ? 'Stop All' : 'Play All'}
          </button>

          <label className="px-3.5 py-2 rounded-xl border border-fuchsia-400/45 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition">
            <Layers className="w-3.5 h-3.5" />
            {stemImporting ? 'Splitting...' : 'Split Song → 4 Stems'}
            <input
              type="file"
              accept="audio/*"
              disabled={Boolean(stemImporting)}
              onChange={e => void handleImportSongStems(e)}
              className="hidden"
            />
          </label>

          <button
            onClick={handleExportWav}
            disabled={!hasAnyTrack}
            className="px-3.5 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Export WAV
          </button>
        </div>
      </div>

      {stemImporting && (
        <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200 flex items-center gap-2 font-mono">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          <span>{stemImporting}</span>
        </div>
      )}

      <NeuralAudioPackBar mode="stems" compact />

      {error && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loop playhead bar */}
      <div className="glass rounded-xl p-2">
        <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400 transition-all duration-75"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      {/* 4 Tracks */}
      <div className="space-y-3">
        {tracks.map(t => {
          const isRec = recordingTrack === t.id;
          return (
            <div
              key={t.id}
              className={`glass rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4 ${
                isRec ? 'border-rose-400/70 shadow-[0_0_20px_rgba(244,63,94,0.28)]' : ''
              }`}
            >
              <div className="w-full sm:w-44 shrink-0 flex items-center justify-between sm:block">
                <div className="text-sm font-semibold text-white">{t.name}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  {isRec ? 'RECORDING...' : t.buffer ? `${t.buffer.duration.toFixed(1)}s recorded` : 'Empty slot'}
                </div>
              </div>

              {/* Waveform visualizer */}
              <div className="flex-1 w-full h-14 rounded-xl bg-[#060a14] border border-slate-800 px-2 flex items-center gap-1 overflow-hidden">
                {t.peaks.length > 0 ? (
                  t.peaks.map((pk, idx) => (
                    <div
                      key={idx}
                      className="flex-1 rounded-full bg-gradient-to-t from-cyan-400 to-fuchsia-400"
                      style={{
                        height: `${Math.max(12, Math.round(pk * 100))}%`,
                        opacity: t.muted ? 0.25 : 0.9,
                      }}
                    />
                  ))
                ) : (
                  <span className="text-xs text-slate-600 font-mono mx-auto">
                    Hit Rec to capture a {bars}-bar loop
                  </span>
                )}
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => (isRec ? stopRecordingNow() : startRecordingTrack(t.id))}
                  disabled={recordingTrack !== null && !isRec}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                    isRec
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-rose-500/15 border border-rose-400/50 text-rose-200 hover:bg-rose-500/25'
                  }`}
                >
                  {isRec ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
                  {isRec ? 'Stop' : 'Rec'}
                </button>

                <button
                  onClick={() => {
                    const nextMuted = !t.muted;
                    const liveNode = trackNodesRef.current.get(t.id);
                    if (liveNode) {
                      const ctx = getAudioContext();
                      liveNode.gain.gain.setTargetAtTime(
                        nextMuted ? 0 : t.volume,
                        ctx.currentTime,
                        0.02
                      );
                    }
                    setTracks(prev =>
                      prev.map(x => (x.id === t.id ? { ...x, muted: nextMuted } : x))
                    );
                  }}
                  className={`p-2 rounded-xl border cursor-pointer ${
                    t.muted
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 text-slate-300 hover:border-cyan-400'
                  }`}
                  title={t.muted ? 'Unmute' : 'Mute'}
                >
                  {t.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={t.volume}
                  onChange={e => {
                    const nextVol = Number(e.target.value);
                    const liveNode = trackNodesRef.current.get(t.id);
                    if (liveNode && !t.muted) {
                      const ctx = getAudioContext();
                      liveNode.gain.gain.setTargetAtTime(nextVol, ctx.currentTime, 0.02);
                    }
                    setTracks(prev =>
                      prev.map(x => (x.id === t.id ? { ...x, volume: nextVol } : x))
                    );
                  }}
                  className="w-16 accent-cyan-400"
                  title="Track volume"
                />

                <button
                  onClick={() => {
                    stopTrackNode(t.id);
                    setTracks(prev => {
                      const next = prev.map(x =>
                        x.id === t.id ? { ...x, buffer: null, peaks: [] } : x
                      );
                      if (!next.some(x => x.buffer !== null)) {
                        stopPlayback();
                      }
                      return next;
                    });
                  }}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-400 cursor-pointer"
                  title="Clear track"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
