import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, Square, Download, Sparkles, Upload } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { getChannelInput, getMasterAnalyser, getMasterRecordStream } from '../../audio/studioBus';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { useStudio } from '../../context/AppContext';
import { freqToNoteInfo, pitchClassToName } from '../../theory/notes';

const RESYNTH_KEYS = Array.from({ length: 15 }, (_, i) => 60 + i); // C4..D5

export const ResynthReelView: React.FC = () => {
  const { a4Hz, bpm } = useStudio();

  // Granular / Chromatic Resynth state
  const [recordingSample, setRecordingSample] = useState(false);
  const [sampleBuffer, setSampleBuffer] = useState<AudioBuffer | null>(null);
  const [sampleRootMidi, setSampleRootMidi] = useState<number>(60);
  const [sampleName, setSampleName] = useState<string>('No sample loaded');
  const [grainMode, setGrainMode] = useState<'chromatic' | 'granular' | 'reverse'>('chromatic');
  const [grainSpread, setGrainSpread] = useState<number>(0.18);

  // Riff Reel Video Exporter state
  const [reelRecording, setReelRecording] = useState(false);
  const [reelTitle, setReelTitle] = useState('My SONIC.OS Riff');
  const [reelChords, setReelChords] = useState('Cmaj7 • Am7 • Fmaj7 • G13');
  const [reelDownloadUrl, setReelDownloadUrl] = useState<string | null>(null);
  const [reelExt, setReelExt] = useState<'webm' | 'mp4'>('webm');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleFileRef = useRef<HTMLInputElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const sampleStreamRef = useRef<MediaStream | null>(null);
  const sampleTimerRef = useRef<number | null>(null);
  const reverseBufferRef = useRef<{ src: AudioBuffer; rev: AudioBuffer } | null>(null);
  const reelRecRef = useRef<MediaRecorder | null>(null);
  const reelStreamRef = useRef<MediaStream | null>(null);
  const activeResynthSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const animRef = useRef<number>(0);

  const stopAllResynthAudio = () => {
    activeResynthSourcesRef.current.forEach(s => {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // ignore
      }
    });
    activeResynthSourcesRef.current = [];
  };

  // Reactive 60fps Neon Visualizer Canvas for Riff Reel
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    let frame = 0;
    const freqData = new Uint8Array(64);

    const draw = () => {
      frame++;
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.fillStyle = '#050812';
      ctx2d.fillRect(0, 0, w, h);

      // Subtle neon grid
      ctx2d.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx2d.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx2d.beginPath();
        ctx2d.moveTo(x, 0);
        ctx2d.lineTo(x, h);
        ctx2d.stroke();
      }

      // Live Studio Bus FFT bars (falls back to gentle idle wave when audio is silent)
      let liveEnergy = 0;
      try {
        const analyser = getMasterAnalyser();
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < 36; i++) liveEnergy += freqData[i];
      } catch {
        liveEnergy = 0;
      }
      const bars = 36;
      const barW = (w - 80) / bars;
      for (let i = 0; i < bars; i++) {
        const phase = frame * 0.08 + i * 0.35;
        const binAmp = liveEnergy > 20 ? (freqData[i] / 255) * 112 + 10 : 0;
        const idleAmp = 10 + Math.abs(Math.sin(phase * 0.5)) * (reelRecording ? 24 : 18);
        const amp = Math.max(binAmp, idleAmp);
        const x = 40 + i * barW;
        const grad = ctx2d.createLinearGradient(x, h / 2 - amp, x, h / 2 + amp);
        grad.addColorStop(0, '#00f0ff');
        grad.addColorStop(0.5, '#d078ff');
        grad.addColorStop(1, '#00ff9d');
        ctx2d.fillStyle = grad;
        ctx2d.fillRect(x + 2, h / 2 - amp / 2, Math.max(3, barW - 5), amp);
      }

      // Overlay Header & Chords
      ctx2d.fillStyle = '#00f0ff';
      ctx2d.font = 'bold 16px ui-monospace, monospace';
      ctx2d.fillText(`SONIC.OS  •  ${bpm} BPM`, 24, 30);

      ctx2d.fillStyle = '#ffffff';
      ctx2d.font = 'bold 20px system-ui, sans-serif';
      ctx2d.fillText(reelTitle || 'SONIC.OS Riff Reel', 24, h - 42);

      ctx2d.fillStyle = '#d078ff';
      ctx2d.font = 'bold 14px ui-monospace, monospace';
      ctx2d.fillText(reelChords, 24, h - 18);

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [bpm, reelTitle, reelChords, reelRecording]);

  useEffect(() => {
    return () => {
      if (reelDownloadUrl) URL.revokeObjectURL(reelDownloadUrl);
    };
  }, [reelDownloadUrl]);

  useEffect(() => {
    return () => {
      stopAllResynthAudio();
      if (sampleTimerRef.current !== null) window.clearTimeout(sampleTimerRef.current);
      sampleStreamRef.current?.getTracks().forEach(t => t.stop());
      reelStreamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const analyzeSamplePitch = (buf: AudioBuffer) => {
    const ch = buf.getChannelData(0);
    const slice = ch.slice(0, Math.min(ch.length, 4096));
    const pitch = detectPitchFromBuffer(slice, buf.sampleRate);
    if (pitch.freq) {
      const info = freqToNoteInfo(pitch.freq, a4Hz, false);
      setSampleRootMidi(info.midi);
      return `${info.note}${info.octave}`;
    }
    setSampleRootMidi(60);
    return 'C4 (default)';
  };

  const handleRecordSample = async () => {
    if (recordingSample) {
      mediaRecRef.current?.stop();
      setRecordingSample(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      sampleStreamRef.current = stream;
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = async () => {
        if (sampleTimerRef.current !== null) {
          window.clearTimeout(sampleTimerRef.current);
          sampleTimerRef.current = null;
        }
        stream.getTracks().forEach(t => t.stop());
        sampleStreamRef.current = null;
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        try {
          const ab = await blob.arrayBuffer();
          const decoded = await getAudioContext().decodeAudioData(ab);
          reverseBufferRef.current = null;
          setSampleBuffer(decoded);
          const rootLabel = analyzeSamplePitch(decoded);
          setSampleName(`Mic Sample (${decoded.duration.toFixed(1)}s • Root ${rootLabel})`);
          setStatusMsg('Sample captured! Tap any key below to play it chromatically or as granular pads.');
        } catch {
          setStatusMsg('Could not decode captured mic sample. Try holding the note a bit longer.');
        }
      };
      mediaRecRef.current = rec;
      rec.start();
      setRecordingSample(true);
      sampleTimerRef.current = window.setTimeout(() => {
        sampleTimerRef.current = null;
        if (rec.state === 'recording') {
          rec.stop();
          setRecordingSample(false);
        }
      }, 2200);
    } catch {
      sampleStreamRef.current?.getTracks().forEach(t => t.stop());
      sampleStreamRef.current = null;
      setStatusMsg('Microphone permission required to record a sample.');
    }
  };

  const handleUploadSample = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ab = await file.arrayBuffer();
      const decoded = await getAudioContext().decodeAudioData(ab);
      setSampleBuffer(decoded);
      const rootLabel = analyzeSamplePitch(decoded);
      setSampleName(`${file.name} (${decoded.duration.toFixed(1)}s • Root ${rootLabel})`);
    } catch {
      setStatusMsg('Could not decode audio sample.');
    }
    e.target.value = '';
  };

  const playResynthNote = (targetMidi: number) => {
    if (!sampleBuffer) return;
    const ctx = getAudioContext();
    const rate = Math.pow(2, (targetMidi - sampleRootMidi) / 12);

    const triggerGrain = (delaySec: number, offsetSec: number, durSec: number, gainAmp: number) => {
      const src = ctx.createBufferSource();
      if (grainMode === 'reverse') {
        if (!reverseBufferRef.current || reverseBufferRef.current.src !== sampleBuffer) {
          const rev = ctx.createBuffer(
            sampleBuffer.numberOfChannels,
            sampleBuffer.length,
            sampleBuffer.sampleRate
          );
          for (let c = 0; c < sampleBuffer.numberOfChannels; c++) {
            const orig = sampleBuffer.getChannelData(c);
            const out = rev.getChannelData(c);
            for (let i = 0; i < orig.length; i++) out[i] = orig[orig.length - 1 - i];
          }
          reverseBufferRef.current = { src: sampleBuffer, rev };
        }
        src.buffer = reverseBufferRef.current.rev;
      } else {
        src.buffer = sampleBuffer;
      }
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      const t0 = ctx.currentTime + delaySec;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gainAmp, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
      src.connect(g).connect(getChannelInput('other', ctx));
      activeResynthSourcesRef.current.push(src);
      src.onended = () => {
        activeResynthSourcesRef.current = activeResynthSourcesRef.current.filter(s => s !== src);
      };
      src.start(t0, Math.min(offsetSec, Math.max(0, sampleBuffer.duration - 0.05)), durSec);
    };

    if (grainMode === 'granular') {
      // 4 overlapping lush micro-grains
      for (let g = 0; g < 4; g++) {
        const offset = Math.min(sampleBuffer.duration * 0.5, g * grainSpread);
        triggerGrain(g * 0.075, offset, 0.55, 0.25);
      }
    } else {
      triggerGrain(0, 0, Math.min(2.4, sampleBuffer.duration / rate), 0.65);
    }
  };

  const toggleReelRecording = async () => {
    if (reelRecording) {
      reelRecRef.current?.stop();
      setReelRecording(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      reelStreamRef.current = audioStream;
      // Mix both live mic AND master studioBus output so Resynth pads are captured in the video
      const mixDest = ctx.createMediaStreamDestination();
      const micSrc = ctx.createMediaStreamSource(audioStream);
      micSrc.connect(mixDest);
      const busStream = getMasterRecordStream();
      let busSrc: MediaStreamAudioSourceNode | null = null;
      if (busStream.getAudioTracks().length > 0) {
        busSrc = ctx.createMediaStreamSource(busStream);
        busSrc.connect(mixDest);
      }
      const videoStream = canvas.captureStream(30);
      const combined = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...mixDest.stream.getAudioTracks(),
      ]);
      const mimeType =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/mp4')
            ? 'video/mp4'
            : '';
      const rec = mimeType ? new MediaRecorder(combined, { mimeType }) : new MediaRecorder(combined);
      const chunks: Blob[] = [];
      rec.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        try {
          micSrc.disconnect();
          busSrc?.disconnect();
          mixDest.disconnect();
        } catch {
          // ignore
        }
        audioStream.getTracks().forEach(t => t.stop());
        const outMime = mimeType || 'video/webm';
        setReelExt(outMime.includes('mp4') ? 'mp4' : 'webm');
        const blob = new Blob(chunks, { type: outMime });
        if (reelDownloadUrl) URL.revokeObjectURL(reelDownloadUrl);
        setReelDownloadUrl(URL.createObjectURL(blob));
        setStatusMsg(`Riff Reel rendered offline (${outMime})! Click Download Video.`);
      };
      reelRecRef.current = rec;
      rec.start();
      setReelRecording(true);
    } catch {
      setStatusMsg('Mic + Canvas capture permission required to record a Riff Reel.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-fuchsia-400" />
          Granular Resynth &amp; Zero-Server Riff Reel Video Studio
        </h1>
        <p className="text-xs text-slate-400">
          Record any 2-second kalimba, guitar, or vocal sound and play it polyphonically — or export a 60fps reactive neon Riff Reel video offline
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* SECTION 1: GRANULAR / CHROMATIC RESYNTH */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">1. Sample-to-Granular Resynthesis Engine</h2>
            <p className="text-xs text-slate-400">{sampleName}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRecordSample}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                recordingSample ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {recordingSample ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {recordingSample ? 'Recording 2s...' : 'Record 2s Mic Sample'}
            </button>
            <input ref={sampleFileRef} type="file" accept="audio/*" onChange={handleUploadSample} className="hidden" />
            <button
              onClick={() => sampleFileRef.current?.click()}
              className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Load WAV/MP3
            </button>
            <button
              onClick={stopAllResynthAudio}
              className="px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" /> Stop Sound
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(['chromatic', 'granular', 'reverse'] as const).map(m => (
            <button
              key={m}
              onClick={() => setGrainMode(m)}
              className={`px-3 py-1 rounded-lg border capitalize cursor-pointer ${
                grainMode === m ? 'pill-active' : 'border-slate-700 text-slate-400'
              }`}
            >
              {m} Mode
            </button>
          ))}
          {grainMode === 'granular' && (
            <label className="flex items-center gap-2 text-slate-300 ml-2">
              <span>Grain Spread: {Math.round(grainSpread * 1000)}ms</span>
              <input
                type="range"
                min={0.04}
                max={0.4}
                step={0.02}
                value={grainSpread}
                onChange={e => setGrainSpread(Number(e.target.value))}
                className="accent-fuchsia-400"
              />
            </label>
          )}
        </div>

        {/* Playable Chromatic Pad Keyboard */}
        <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-15 gap-1.5">
          {RESYNTH_KEYS.map(midi => {
            const label = `${pitchClassToName(midi % 12, false)}${Math.floor(midi / 12) - 1}`;
            return (
              <button
                key={midi}
                disabled={!sampleBuffer}
                onPointerDown={e => {
                  e.preventDefault();
                  playResynthNote(midi);
                }}
                className="touch-none py-3 rounded-xl border border-cyan-500/30 bg-[#080d1a] hover:border-cyan-400 hover:bg-cyan-500/20 font-mono text-xs text-cyan-200 cursor-pointer disabled:opacity-35"
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: ZERO-SERVER RIFF REEL VIDEO EXPORTER */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Video className="w-4 h-4 text-cyan-400" />
              2. Zero-Server &ldquo;Riff Reel&rdquo; Video Exporter
            </h2>
            <p className="text-xs text-slate-400">
              Capture live audio + reactive neon visualizer &amp; chords directly into a downloadable video file in your browser
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={toggleReelRecording}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                reelRecording ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {reelRecording ? <Square className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
              {reelRecording ? 'Stop & Render Reel' : 'Record Riff Reel'}
            </button>
            {reelDownloadUrl && (
              <a
                href={reelDownloadUrl}
                download={`${reelTitle.toLowerCase().replace(/\s+/g, '-') || 'riff-reel'}.${reelExt}`}
                className="px-3.5 py-2 rounded-xl border border-emerald-400 bg-emerald-500/15 text-xs font-semibold text-emerald-200 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download .{reelExt.toUpperCase()}
              </a>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            value={reelTitle}
            onChange={e => setReelTitle(e.target.value)}
            placeholder="Reel Title..."
            className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
          <input
            value={reelChords}
            onChange={e => setReelChords(e.target.value)}
            placeholder="Chords overlay (e.g. Cmaj7 • Am7 • Fmaj7 • G7)..."
            className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-fuchsia-200 outline-none focus:border-cyan-400"
          />
        </div>

        <canvas
          ref={canvasRef}
          width={720}
          height={240}
          className="w-full rounded-xl border border-cyan-500/30 bg-[#050812]"
        />
      </div>
    </div>
  );
};
