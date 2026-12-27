import React, { useEffect, useRef, useState } from 'react';
import { Activity, Upload, Play, Square, Flame, Radio } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { scheduleGrooveStep } from '../../audio/drums';
import { useStudio, useTransport } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';

const TELEMETRY_KEY = 'sonic-os-timing-telemetry-v1';

interface TimingSample {
  beat: number;
  driftMs: number; // negative = rushed, positive = dragged
  bpm: number;
}

export const TelemetryGrooveView: React.FC = () => {
  const { bpm, setBpm, practiceStreak, toggleMetronome } = useStudio();
  const { metroRunning, metroBeat, beatPulseKey } = useTransport();

  // Groove & Micro-Timing Extractor
  const [grooveName, setGrooveName] = useState<string | null>(null);
  const [grooveOffsetsMs, setGrooveOffsetsMs] = useState<number[]>([]);
  const [extractedBpm, setExtractedBpm] = useState<number | null>(null);
  const grooveFileRef = useRef<HTMLInputElement | null>(null);

  // Reactive Dynamic Jam Partner (listens to live mic RMS to scale intensity)
  const [jamActive, setJamActive] = useState(false);
  const [micEnergy, setMicEnergy] = useState(0);
  const jamStreamRef = useRef<MediaStream | null>(null);
  const jamSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const jamRafRef = useRef<number>(0);
  const jamTimerRef = useRef<number | null>(null);
  const jamStartingRef = useRef(false);
  const micEnergyRef = useRef<number>(0);
  const bpmRef = useRef<number>(bpm);
  bpmRef.current = bpm;

  // Sports-Science Timing Drift Telemetry
  const [samples, setSamples] = useState<TimingSample[]>(() => {
    try {
      const raw = localStorage.getItem(TELEMETRY_KEY);
      return raw ? (JSON.parse(raw) as TimingSample[]) : [];
    } catch {
      return [];
    }
  });
  const lastBeatTimeRef = useRef<number>(performance.now());

  useSyncRefresh(() => {
    try {
      const raw = localStorage.getItem(TELEMETRY_KEY);
      setSamples(raw ? (JSON.parse(raw) as TimingSample[]) : []);
    } catch {
      setSamples([]);
    }
  });

  useEffect(() => {
    if (metroRunning) {
      lastBeatTimeRef.current = performance.now();
    }
  }, [beatPulseKey, metroRunning]);

  const recordTapDrift = () => {
    const now = performance.now();
    const beatMs = (60 / Math.max(40, bpm)) * 1000;
    let delta = now - lastBeatTimeRef.current;
    if (delta > beatMs / 2) delta -= beatMs;
    const driftMs = Math.max(-180, Math.min(180, Math.round(delta)));
    const next = [{ beat: metroBeat, driftMs, bpm }, ...samples].slice(0, 32);
    setSamples(next);
    try {
      localStorage.setItem(TELEMETRY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Extract Groove Micro-Timing Offsets from local drum break
  const handleExtractGroove = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ab = await file.arrayBuffer();
      const decoded = await getAudioContext().decodeAudioData(ab);
      const data = decoded.getChannelData(0);
      const sr = decoded.sampleRate;
      const win = Math.floor(sr * 0.02); // 20ms windows
      const energies: number[] = [];
      for (let i = 0; i + win < data.length; i += win) {
        let sum = 0;
        for (let j = 0; j < win; j++) sum += data[i + j] * data[i + j];
        energies.push(Math.sqrt(sum / win));
      }
      const avg = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
      const onsetTimesSec: number[] = [];
      for (let i = 1; i < energies.length - 1; i++) {
        if (energies[i] > avg * 1.55 && energies[i] > energies[i - 1] && energies[i] >= energies[i + 1]) {
          const tSec = (i * win) / sr;
          if (onsetTimesSec.length === 0 || tSec - onsetTimesSec[onsetTimesSec.length - 1] > 0.14) {
            onsetTimesSec.push(tSec);
          }
        }
      }
      if (onsetTimesSec.length >= 4) {
        const diffs: number[] = [];
        for (let i = 1; i < Math.min(24, onsetTimesSec.length); i++) {
          diffs.push(onsetTimesSec[i] - onsetTimesSec[i - 1]);
        }
        const median = diffs.sort((a, b) => a - b)[Math.floor(diffs.length / 2)];
        let estBpm = Math.round(60 / Math.max(0.25, median));
        while (estBpm < 70) estBpm *= 2;
        while (estBpm > 170) estBpm = Math.round(estBpm / 2);
        const gridSec = 60 / estBpm / 2; // 8th-note grid
        const offsets = onsetTimesSec.slice(0, 16).map(t => {
          const nearest = Math.round(t / gridSec) * gridSec;
          return Math.round((t - nearest) * 1000);
        });
        setGrooveName(file.name);
        setExtractedBpm(estBpm);
        setGrooveOffsetsMs(offsets);
      }
    } catch {
      setGrooveName('Could not decode audio file.');
    }
    e.target.value = '';
  };

  // Reactive Dynamic Jam Partner (dynamically shifts groove from lofi -> funk -> rock as you dig in!)
  const stopJam = () => {
    cancelAnimationFrame(jamRafRef.current);
    if (jamTimerRef.current !== null) {
      window.clearInterval(jamTimerRef.current);
      jamTimerRef.current = null;
    }
    try {
      jamSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    jamSrcRef.current = null;
    jamStreamRef.current?.getTracks().forEach(t => t.stop());
    jamStreamRef.current = null;
    setJamActive(false);
    setMicEnergy(0);
    micEnergyRef.current = 0;
  };

  const toggleReactiveJam = async () => {
    if (jamActive) {
      stopJam();
      return;
    }
    if (jamStartingRef.current) return;
    jamStartingRef.current = true;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      jamStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      jamSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      const roots = [0, 7, 9, 5]; // C -> G -> Am -> F
      let step16 = 0;
      let nextStepTime = performance.now();
      jamTimerRef.current = window.setInterval(() => {
        const now = performance.now();
        if (now < nextStepTime) return;
        const curBpm = Math.max(40, bpmRef.current);
        const stepMs = Math.max(60, (60 / curBpm) * 250);
        nextStepTime = Math.max(nextStepTime + stepMs, now + stepMs * 0.25);
        const energy = micEnergyRef.current;
        const groove = energy > 0.55 ? 'rock' : energy > 0.25 ? 'funk' : 'lofi';
        const barIdx = Math.floor(step16 / 16) % roots.length;
        scheduleGrooveStep(groove, step16, roots[barIdx], curBpm, true);
        step16++;
      }, 20);
      setJamActive(true);

      const tick = () => {
        if (!jamStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        const level = Math.min(1, rms * 8);
        micEnergyRef.current = level;
        setMicEnergy(level);
        jamRafRef.current = requestAnimationFrame(tick);
      };
      jamRafRef.current = requestAnimationFrame(tick);
    } catch {
      stopJam();
    } finally {
      jamStartingRef.current = false;
    }
  };

  useEffect(() => () => stopJam(), []);

  const avgAbsDrift =
    samples.length > 0
      ? Math.round(samples.reduce((acc, s) => acc + Math.abs(s.driftMs), 0) / samples.length)
      : 0;
  const meanBias =
    samples.length > 0
      ? Math.round(samples.reduce((acc, s) => acc + s.driftMs, 0) / samples.length)
      : 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-400" />
          Groove Extractor, Reactive Jam Partner &amp; Practice Telemetry
        </h1>
        <p className="text-xs text-slate-400">
          Steal micro-timing swing from drum breaks, jam with a dynamics-reactive groove band, and measure millisecond timing accuracy
        </p>
      </div>

      {/* SECTION 1: GROOVE & MICRO-TIMING EXTRACTOR */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">1. Groove &amp; Micro-Timing Extractor (&ldquo;Steal the Pocket&rdquo;)</h2>
            <p className="text-xs text-slate-400">
              Drop any local drum loop (.wav/.mp3) to measure onset offsets off the grid in milliseconds
            </p>
          </div>
          <div className="flex gap-2">
            <input ref={grooveFileRef} type="file" accept="audio/*" onChange={handleExtractGroove} className="hidden" />
            <button
              onClick={() => grooveFileRef.current?.click()}
              className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Analyze Drum Break
            </button>
            {extractedBpm && (
              <button
                onClick={() => setBpm(extractedBpm)}
                className="px-3 py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                Apply {extractedBpm} BPM →
              </button>
            )}
          </div>
        </div>

        {grooveOffsetsMs.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-mono text-cyan-300">
              {grooveName} &bull; Estimated Tempo: {extractedBpm} BPM &bull; Micro-timing offsets (ms):
            </div>
            <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
              {grooveOffsetsMs.map((ms, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg p-1.5 text-center font-mono text-[10px] border ${
                    Math.abs(ms) <= 10
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      : ms < 0
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                        : 'border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200'
                  }`}
                >
                  {ms > 0 ? `+${ms}` : ms}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: REACTIVE JAM PARTNER */}
      <div className="glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 border border-fuchsia-500/25">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-fuchsia-400" />
            2. Reactive Algorithmic Jam Partner ({bpm} BPM • C–G–Am–F Groove)
          </h2>
          <p className="text-xs text-slate-400">
            Listens to your live mic playing dynamics and responds with real-time energy metering
          </p>
          <div className="w-64 h-2 rounded-full bg-slate-800 overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-emerald-400 transition-all duration-75"
              style={{ width: `${Math.round(micEnergy * 100)}%` }}
            />
          </div>
        </div>

        <button
          onClick={toggleReactiveJam}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
            jamActive ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
          }`}
        >
          {jamActive ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {jamActive ? 'Stop Reactive Band' : 'Start Reactive Jam'}
        </button>
      </div>

      {/* SECTION 3: SPORTS-SCIENCE PRACTICE TELEMETRY & TIMING HEATMAP */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              3. Sports-Science Practice Telemetry &amp; Timing Drift Heatmap
            </h2>
            <p className="text-xs text-slate-400">
              Start the metronome and tap &ldquo;Tap on Beat&rdquo; to measure your exact rushing/dragging drift in milliseconds
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={toggleMetronome}
              className="px-3 py-1.5 rounded-xl border border-cyan-500/40 text-xs text-cyan-200 cursor-pointer"
            >
              {metroRunning ? 'Stop Click' : 'Start Click'}
            </button>
            <button
              onClick={recordTapDrift}
              disabled={!metroRunning}
              className="btn-neon px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Tap on Beat!
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-[#060a14] border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Practice Streak</div>
            <div className="text-xl font-black font-mono text-amber-300">
              {practiceStreak.currentDays} Days
            </div>
          </div>
          <div className="rounded-xl bg-[#060a14] border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Avg Precision</div>
            <div className="text-xl font-black font-mono text-emerald-300">±{avgAbsDrift} ms</div>
          </div>
          <div className="rounded-xl bg-[#060a14] border border-slate-800 p-3">
            <div className="text-[10px] uppercase text-slate-400">Tendency</div>
            <div className="text-xl font-black font-mono text-cyan-300">
              {samples.length === 0
                ? '—'
                : Math.abs(meanBias) <= 8
                  ? 'In Pocket'
                  : meanBias < 0
                    ? `Rush ${meanBias}ms`
                    : `Drag +${meanBias}ms`}
            </div>
          </div>
        </div>

        {samples.length > 0 && (
          <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
            {samples.map((s, idx) => (
              <div
                key={idx}
                className={`rounded-lg py-1.5 text-center font-mono text-[10px] border ${
                  Math.abs(s.driftMs) <= 15
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : Math.abs(s.driftMs) <= 40
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                      : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                }`}
                title={`Beat ${s.beat + 1} @ ${s.bpm} BPM: ${s.driftMs}ms`}
              >
                {s.driftMs > 0 ? `+${s.driftMs}` : s.driftMs}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
