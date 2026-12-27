import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Cpu,
  Upload,
  CheckCircle2,
  HardDrive,
  ScanText,
  Hand,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  cacheLocalModelFile,
  clearAllCachedModels,
  detectWebGpuSupport,
  formatBytes,
  listCachedModels,
  parseNamCapture,
  removeCachedModel,
  type CachedModelRecord,
  type NamProfileSummary,
} from '../../ai/modelCache';
import { createNamAmpNode, type NamAmpNodeHandle } from '../../ai/namAmpEngine';
import {
  createHandTracker,
  runOfflineChartOcr,
  type HandPostureMetrics,
  type HandTrackerSession,
} from '../../ai/visionOcr';
import { getAudioContext } from '../../audio/context';
import { getChannelInput } from '../../audio/studioBus';
import { NeuralAudioPackBar, PACKS_UPDATED_EVENT } from '../../components/NeuralAudioPackBar';
import { useStudio } from '../../context/AppContext';

interface ModularPack {
  id: string;
  name: string;
  sizeLabel: string;
  engine: string;
  status: 'Built-In (0 MB)' | 'Opt-In / Drop-In';
  description: string;
}

const MODULAR_PACKS: ModularPack[] = [
  {
    id: 'pack-stems',
    name: 'Offline 4-Stem Isolator + ONNX Worker',
    sizeLabel: '0 MB Built-In / Local .onnx',
    engine: 'STFT Spectral Worker + ONNX WebGPU/WASM',
    status: 'Built-In (0 MB)',
    description: 'Run offline 4-stem separation in Audio Slowdowner; drop a quantized .onnx stem model below to upgrade.',
  },
  {
    id: 'pack-basic-pitch',
    name: 'Polyphonic Audio→MIDI (Basic Pitch Slot)',
    sizeLabel: '0 MB HPS Worker / ~3 MB .onnx',
    engine: 'HPS Polyphonic Worker + ONNX Basic Pitch',
    status: 'Opt-In / Drop-In',
    description: 'Transcribes chords & melodies in Audio→MIDI & TAB; drop a basic-pitch .onnx file to enable neural inference.',
  },
  {
    id: 'pack-nam',
    name: 'Neural Amp Modeler (.nam) AudioWorklet',
    sizeLabel: '~50 KB per .nam capture',
    engine: 'WASM/AudioWorklet WaveNet + Cab Filter',
    status: 'Opt-In / Drop-In',
    description: 'Drop any open-source .nam JSON capture below to inspect its weights and audition it live with your guitar/mic.',
  },
  {
    id: 'pack-vision',
    name: 'MediaPipe Hand Tracker + Tesseract OCR',
    sizeLabel: 'Lazy-Loaded On Demand',
    engine: 'MediaPipe Tasks Vision + Tesseract.js WASM',
    status: 'Opt-In / Drop-In',
    description: 'Live wrist-angle & finger-arch posture coaching plus offline chord-chart OCR straight into Songbook.',
  },
];

export const AiLabsView: React.FC = () => {
  const { saveSong, setActiveTab } = useStudio();

  // Harmonic Waterfall & Room RT60 Acoustic Analyzer
  const [specLive, setSpecLive] = useState(false);
  const [rt60Sec, setRt60Sec] = useState<number | null>(null);
  const [muddyHz, setMuddyHz] = useState<number | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specStreamRef = useRef<MediaStream | null>(null);
  const specSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const specStartingRef = useRef(false);
  const specRafRef = useRef<number>(0);

  // Webcam Posture Mirror, MediaPipe Hand Tracking & OCR Snapshot
  const [camLive, setCamLive] = useState(false);
  const [handAiOn, setHandAiOn] = useState(false);
  const [handLoading, setHandLoading] = useState(false);
  const [posture, setPosture] = useState<HandPostureMetrics | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [chartTitle, setChartTitle] = useState('Whiteboard Rehearsal Chart');
  const [chartText, setChartText] = useState('[C]Type or paste chords from your snapshot [G]here\n[Am]Second line [F]here');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const handTrackerRef = useRef<HandTrackerSession | null>(null);
  const handRafRef = useRef<number>(0);

  // Local .nam / .onnx Modular Cache & Live NAM Amp Audition
  const [cachedModels, setCachedModels] = useState<CachedModelRecord[]>(() => listCachedModels());

  useEffect(() => {
    const sync = () => setCachedModels(listCachedModels());
    window.addEventListener(PACKS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PACKS_UPDATED_EVENT, sync);
  }, []);
  const [namProfile, setNamProfile] = useState<NamProfileSummary | null>(null);
  const [namLive, setNamLive] = useState(false);
  const [namMode, setNamMode] = useState<string | null>(null);
  const namStreamRef = useRef<MediaStream | null>(null);
  const namSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const namHandleRef = useRef<NamAmpNodeHandle | null>(null);
  const namStartingRef = useRef(false);
  const camStartingRef = useRef(false);
  const [packMsg, setPackMsg] = useState<string | null>(null);
  const modelFileRef = useRef<HTMLInputElement | null>(null);

  const webGpuReady = detectWebGpuSupport();

  const stopSpectrogram = () => {
    cancelAnimationFrame(specRafRef.current);
    try {
      specSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    specSrcRef.current = null;
    specStreamRef.current?.getTracks().forEach(t => t.stop());
    specStreamRef.current = null;
    setSpecLive(false);
  };

  const toggleSpectrogram = async () => {
    if (specLive) {
      stopSpectrogram();
      return;
    }
    if (specStartingRef.current) return;
    specStartingRef.current = true;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      specStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      specSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      setSpecLive(true);

      let peakTime = 0;
      let peakVal = 0;

      const draw = () => {
        if (!specStreamRef.current) return;
        analyser.getByteFrequencyData(freqData);
        const canvas = specCanvasRef.current;
        if (canvas) {
          const c2 = canvas.getContext('2d');
          if (c2) {
            const w = canvas.width;
            const h = canvas.height;
            c2.drawImage(canvas, 0, 0, w, h - 2, 0, 2, w, h - 2);

            let maxBin = 0;
            let maxAmp = 0;
            const bins = Math.min(256, freqData.length);
            for (let i = 0; i < bins; i++) {
              const v = freqData[i];
              if (v > maxAmp && i > 4 && i < 60) {
                maxAmp = v;
                maxBin = i;
              }
              const x = Math.floor((i / bins) * w);
              const bw = Math.ceil(w / bins) + 1;
              const hue = 190 + (v / 255) * 110;
              c2.fillStyle = `hsla(${hue}, 100%, ${Math.round((v / 255) * 58)}%, 1)`;
              c2.fillRect(x, 0, bw, 2);
            }

            const now = performance.now();
            if (maxAmp > 210) {
              peakTime = now;
              peakVal = maxAmp;
              setMuddyHz(Math.round((maxBin * ctx.sampleRate) / analyser.fftSize));
            } else if (peakVal > 210 && maxAmp < 75 && now - peakTime > 80 && now - peakTime < 3500) {
              const decaySec = Number((((now - peakTime) / 1000) * 2.2).toFixed(2));
              setRt60Sec(decaySec);
              peakVal = 0;
            }
          }
        }
        specRafRef.current = requestAnimationFrame(draw);
      };
      specRafRef.current = requestAnimationFrame(draw);
    } catch {
      stopSpectrogram();
    } finally {
      specStartingRef.current = false;
    }
  };

  const stopHandTracking = () => {
    cancelAnimationFrame(handRafRef.current);
    handTrackerRef.current?.close();
    handTrackerRef.current = null;
    setHandAiOn(false);
    setPosture(null);
    const canvas = overlayCanvasRef.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const stopCamera = () => {
    stopHandTracking();
    camStreamRef.current?.getTracks().forEach(t => t.stop());
    camStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamLive(false);
  };

  const toggleCamera = async () => {
    if (camLive) {
      stopCamera();
      return;
    }
    if (camStartingRef.current) return;
    camStartingRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamLive(true);
    } catch {
      setPackMsg('Camera permission denied or no webcam available.');
      stopCamera();
    } finally {
      camStartingRef.current = false;
    }
  };

  const toggleHandTracking = async () => {
    if (handAiOn) {
      stopHandTracking();
      return;
    }
    if (!camLive || !videoRef.current || !overlayCanvasRef.current) {
      setPackMsg('Enable the webcam first to start MediaPipe AI Hand Tracking.');
      return;
    }
    setHandLoading(true);
    try {
      const session = await createHandTracker();
      handTrackerRef.current = session;
      setHandAiOn(true);
      let lastReport = 0;
      const tick = () => {
        if (!handTrackerRef.current || !videoRef.current || !overlayCanvasRef.current) return;
        const now = performance.now();
        const metrics = handTrackerRef.current.detectAndDraw(videoRef.current, overlayCanvasRef.current, now);
        if (now - lastReport > 220) {
          setPosture(metrics);
          lastReport = now;
        }
        handRafRef.current = requestAnimationFrame(tick);
      };
      handRafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      setPackMsg(
        err instanceof Error
          ? `Hand tracking unavailable offline until cached: ${err.message}`
          : 'Could not initialize MediaPipe Hand Tracker.'
      );
      stopHandTracking();
    } finally {
      setHandLoading(false);
    }
  };

  const captureChartSnapshot = () => {
    const v = videoRef.current;
    if (!v || !camLive) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth || 640;
    c.height = v.videoHeight || 360;
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    setSnapshotUrl(c.toDataURL('image/png'));
    setPackMsg('Captured chart photo! Click "Auto-Read Chords (OCR)" to extract text offline.');
  };

  const handleRunOcr = async () => {
    if (!snapshotUrl || ocrRunning) return;
    setOcrRunning(true);
    setOcrProgress(0);
    try {
      const res = await runOfflineChartOcr(snapshotUrl, pct => setOcrProgress(pct));
      if (res.formatted) {
        setChartText(res.formatted);
        setPackMsg('OCR complete! Review extracted chords and send to Songbook & Stage.');
      } else {
        setPackMsg('OCR finished but found no readable text. Try brighter lighting or a closer snapshot.');
      }
    } catch (err) {
      setPackMsg(err instanceof Error ? `OCR error: ${err.message}` : 'Offline OCR failed.');
    } finally {
      setOcrRunning(false);
    }
  };

  const stopNamAmp = () => {
    try {
      namSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    namSrcRef.current = null;
    namStreamRef.current?.getTracks().forEach(t => t.stop());
    namStreamRef.current = null;
    namHandleRef.current?.destroy();
    namHandleRef.current = null;
    setNamLive(false);
  };

  const toggleNamAmpLive = async () => {
    if (namLive) {
      stopNamAmp();
      return;
    }
    if (!namProfile) {
      setPackMsg('Drop a .nam amp capture file first to audition it live.');
      return;
    }
    if (namStartingRef.current) return;
    namStartingRef.current = true;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      namStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      namSrcRef.current = src;
      const handle = await createNamAmpNode(ctx, namProfile);
      namHandleRef.current = handle;
      src.connect(handle.input);
      handle.output.connect(getChannelInput('other', ctx));
      setNamMode(handle.mode);
      setNamLive(true);
      setPackMsg(`Live .NAM Amp "${namProfile.name}" running (${handle.mode}). Use headphones to avoid feedback.`);
    } catch {
      setPackMsg('Microphone/guitar interface permission denied for live .NAM audition.');
      stopNamAmp();
    } finally {
      namStartingRef.current = false;
    }
  };

  const handleCacheLocalModel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let extraMeta: Record<string, string | number> | undefined;
      if (file.name.toLowerCase().endsWith('.nam') || file.name.toLowerCase().endsWith('.json')) {
        try {
          const text = await file.text();
          const summary = parseNamCapture(file.name, text);
          setNamProfile(summary);
          namHandleRef.current?.applyProfile(summary);
          extraMeta = {
            architecture: summary.architecture,
            sampleRate: summary.sampleRate,
            layers: summary.layers,
          };
        } catch {
          // non-NAM json, still cache it
        }
      }

      const rec = await cacheLocalModelFile(file, undefined, extraMeta);
      setCachedModels(listCachedModels());
      setPackMsg(`Cached "${rec.name}" (${formatBytes(rec.sizeBytes)}) permanently offline in Browser Cache Storage!`);
    } catch {
      setPackMsg(`Loaded "${file.name}" in session memory.`);
    }
    e.target.value = '';
  };

  const handleRemovePack = async (cacheKey: string) => {
    const next = await removeCachedModel(cacheKey);
    setCachedModels(next);
    setPackMsg('Removed pack from offline Cache Storage.');
  };

  const handleClearAllPacks = async () => {
    await clearAllCachedModels();
    setCachedModels([]);
    setNamProfile(null);
    stopNamAmp();
    setPackMsg('Cleared all cached local AI packs.');
  };

  useEffect(() => {
    return () => {
      cancelAnimationFrame(specRafRef.current);
      try { specSrcRef.current?.disconnect(); } catch { /* ignore */ }
      specStreamRef.current?.getTracks().forEach(t => t.stop());
      cancelAnimationFrame(handRafRef.current);
      handTrackerRef.current?.close();
      camStreamRef.current?.getTracks().forEach(t => t.stop());
      try { namSrcRef.current?.disconnect(); } catch { /* ignore */ }
      namStreamRef.current?.getTracks().forEach(t => t.stop());
      namHandleRef.current?.destroy();
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            Acoustic Waterfall, AI Posture Cam, OCR &amp; Modular Pack Hub
          </h1>
          <p className="text-xs text-slate-400">
            60fps harmonic waterfall + room RT60 clap meter, MediaPipe hand tracking, Tesseract chart OCR, and .NAM / .ONNX offline pack cache
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-200">
            Runtime: {webGpuReady ? 'WebGPU + WASM Ready' : 'WASM CPU Ready'}
          </span>
          <button
            onClick={() => setActiveTab('aicoach')}
            className="btn-neon px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Open AI Coach →
          </button>
        </div>
      </div>

      {packMsg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {packMsg}
        </div>
      )}

      {/* SECTION 1: HARMONIC WATERFALL & ROOM RT60 ANALYZER */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">1. Real-Time Harmonic Waterfall &amp; Room RT60 Soundcheck</h2>
            <p className="text-xs text-slate-400">
              Enable mic and clap once loudly to estimate room reverb decay (RT60) &amp; flag muddy low-mid resonance
            </p>
          </div>
          <div className="flex items-center gap-3">
            {rt60Sec !== null && (
              <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                RT60 ≈ {rt60Sec}s {muddyHz ? `• Peak ${muddyHz} Hz` : ''}
              </span>
            )}
            <button
              onClick={toggleSpectrogram}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                specLive ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {specLive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {specLive ? 'Stop Analyzer' : 'Start Waterfall'}
            </button>
          </div>
        </div>

        <canvas
          ref={specCanvasRef}
          width={720}
          height={150}
          className="w-full rounded-xl border border-cyan-500/30 bg-[#04070e]"
        />
      </div>

      {/* SECTION 2: WEBCAM POSTURE MIRROR, MEDIAPIPE HAND TRACKING & OCR */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">2. AI Hand Posture Coach &amp; Offline Chart OCR</h2>
            <p className="text-xs text-slate-400">
              Track wrist angle &amp; finger arch with MediaPipe Hand Landmarker, or snap a chord sheet and run Tesseract OCR offline
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={toggleCamera}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                camLive ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {camLive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
              {camLive ? 'Stop Camera' : 'Enable Camera'}
            </button>
            <button
              onClick={toggleHandTracking}
              disabled={!camLive || handLoading}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                handAiOn
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              {handLoading ? 'Loading Vision AI…' : handAiOn ? 'Stop Hand AI' : 'AI Hand Tracking'}
            </button>
            <button
              onClick={captureChartSnapshot}
              disabled={!camLive}
              className="px-3 py-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-xs text-fuchsia-200 cursor-pointer disabled:opacity-40"
            >
              Snap Chart Photo
            </button>
            <button
              onClick={handleRunOcr}
              disabled={!snapshotUrl || ocrRunning}
              className="px-3 py-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 text-xs font-semibold text-amber-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ScanText className="w-3.5 h-3.5" />
              {ocrRunning ? `OCR ${ocrProgress}%…` : 'Auto-Read Chords (OCR)'}
            </button>
          </div>
        </div>

        {posture && (
          <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-2">
            <span>{posture.feedback}</span>
            <span className="font-mono text-[11px] text-cyan-300">
              Hands: {posture.handsDetected} • Wrist Tilt: {posture.wristAngleDeg}° • Arch Score: {posture.fingerArchScore}/100
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#050812] min-h-[200px] flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-cover scale-x-[-1] ${camLive ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={overlayCanvasRef}
              width={640}
              height={360}
              className={`absolute inset-0 w-full h-full pointer-events-none ${camLive && handAiOn ? 'block' : 'hidden'}`}
            />
            {camLive && !handAiOn && (
              <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-cyan-400/25 m-4 rounded-lg" />
            )}
            {!camLive && snapshotUrl && (
              <img src={snapshotUrl} alt="Captured chord chart" className="w-full h-full object-contain" />
            )}
            {!camLive && !snapshotUrl && (
              <span className="text-xs text-slate-500">Camera inactive (100% local, never leaves device)</span>
            )}
          </div>

          <div className="space-y-2">
            <input
              value={chartTitle}
              onChange={e => setChartTitle(e.target.value)}
              className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
            />
            <textarea
              rows={5}
              value={chartText}
              onChange={e => setChartText(e.target.value)}
              className="w-full rounded-xl bg-[#060a14] border border-cyan-500/30 p-2.5 font-mono text-xs text-cyan-100 outline-none"
            />
            <button
              onClick={() => {
                saveSong({
                  id: `cam-song-${Date.now()}`,
                  title: chartTitle.trim() || 'Captured Chart',
                  artist: 'Camera OCR Capture',
                  key: 'C Major',
                  bpm: 100,
                  capo: 0,
                  content: chartText,
                  updatedAt: Date.now(),
                });
                setActiveTab('songbook');
              }}
              className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Send Chart to Songbook &amp; Stage →
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 3: MODULAR ON-DEMAND AI & .NAM / .ONNX PACK HUB */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-emerald-400" />
              3. Modular Offline Pack Manager (Cache Storage / Local .NAM &amp; .ONNX)
            </h2>
            <p className="text-xs text-slate-400">
              Core app stays ultra-fast. Drop local .nam amp captures or .onnx weights to cache them permanently offline
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={modelFileRef} type="file" accept=".nam,.onnx,.json,.wasm" onChange={handleCacheLocalModel} className="hidden" />
            <button
              onClick={() => modelFileRef.current?.click()}
              className="px-3.5 py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Drop .NAM / .ONNX
            </button>
            {cachedModels.length > 0 && (
              <button
                onClick={handleClearAllPacks}
                className="px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Cache
              </button>
            )}
          </div>
        </div>

        <NeuralAudioPackBar mode="both" compact />

        {namProfile && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs space-y-0.5">
              <div className="font-bold text-amber-200">
                Loaded .NAM Profile: {namProfile.name} ({namProfile.architecture})
              </div>
              <div className="text-[11px] font-mono text-amber-100/80">
                {namProfile.sampleRate} Hz • {namProfile.layers} layers • Gain {namProfile.gainDb} dB • Drive {Math.round(namProfile.driveHint * 100)}%
                {namMode ? ` • Engine: ${namMode}` : ''}
              </div>
            </div>
            <button
              onClick={toggleNamAmpLive}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                namLive ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {namLive ? 'Stop Live .NAM Amp' : 'Audition .NAM Live (AudioWorklet)'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {MODULAR_PACKS.map(p => (
            <div key={p.id} className="rounded-xl p-3 border border-slate-800 bg-[#070c18] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{p.name}</span>
                <span className="text-[10px] font-mono text-emerald-300 flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="w-3 h-3" /> {p.status}
                </span>
              </div>
              <div className="text-[10px] font-mono text-cyan-300">
                {p.engine} &bull; {p.sizeLabel}
              </div>
              <p className="text-[11px] text-slate-400">{p.description}</p>
            </div>
          ))}
        </div>

        {cachedModels.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Cached Offline Packs ({cachedModels.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {cachedModels.map(m => (
                <div
                  key={m.cacheKey}
                  className="px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs font-mono text-emerald-200 flex items-center gap-2"
                >
                  <span>
                    {m.name} ({formatBytes(m.sizeBytes)}) [{m.kind}]
                  </span>
                  <button
                    onClick={() => handleRemovePack(m.cacheKey)}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer"
                    title="Remove pack"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
