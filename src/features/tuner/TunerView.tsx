import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, AlertTriangle } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playReferenceTone } from '../../audio/synth';
import { SpectrumCanvas } from '../../components/SpectrumCanvas';
import { useApp } from '../../context/AppContext';
import { freqToNoteInfo, type NoteInfo } from '../../theory/notes';

interface TuningPreset {
  id: string;
  label: string;
  strings: { name: string; freq: number }[];
}

const TUNING_PRESETS: TuningPreset[] = [
  {
    id: 'guitar-std',
    label: 'Guitar Standard (EADGBE)',
    strings: [
      { name: 'E2', freq: 82.41 },
      { name: 'A2', freq: 110.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'B3', freq: 246.94 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-dropd',
    label: 'Guitar Drop D (DADGBE)',
    strings: [
      { name: 'D2', freq: 73.42 },
      { name: 'A2', freq: 110.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'B3', freq: 246.94 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-dadgad',
    label: 'Guitar DADGAD',
    strings: [
      { name: 'D2', freq: 73.42 },
      { name: 'A2', freq: 110.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'A3', freq: 220.0 },
      { name: 'D4', freq: 293.66 },
    ],
  },
  {
    id: 'guitar-eb',
    label: 'Guitar Half-Step Down (Eb)',
    strings: [
      { name: 'Eb2', freq: 77.78 },
      { name: 'Ab2', freq: 103.83 },
      { name: 'Db3', freq: 138.59 },
      { name: 'Gb3', freq: 185.0 },
      { name: 'Bb3', freq: 233.08 },
      { name: 'Eb4', freq: 311.13 },
    ],
  },
  {
    id: 'bass-4',
    label: 'Bass 4-String (EADG)',
    strings: [
      { name: 'E1', freq: 41.2 },
      { name: 'A1', freq: 55.0 },
      { name: 'D2', freq: 73.42 },
      { name: 'G2', freq: 98.0 },
    ],
  },
  {
    id: 'ukulele',
    label: 'Ukulele (GCEA)',
    strings: [
      { name: 'G4', freq: 392.0 },
      { name: 'C4', freq: 261.63 },
      { name: 'E4', freq: 329.63 },
      { name: 'A4', freq: 440.0 },
    ],
  },
  {
    id: 'violin',
    label: 'Violin (GDAE)',
    strings: [
      { name: 'G3', freq: 196.0 },
      { name: 'D4', freq: 293.66 },
      { name: 'A4', freq: 440.0 },
      { name: 'E5', freq: 659.25 },
    ],
  },
  {
    id: 'chromatic',
    label: 'Chromatic (Any Instrument)',
    strings: [
      { name: 'C4', freq: 261.63 },
      { name: 'A4', freq: 440.0 },
    ],
  },
];

export const TunerView: React.FC = () => {
  const { a4Hz, setA4Hz, preferFlats } = useApp();
  const [presetId, setPresetId] = useState('guitar-std');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detected, setDetected] = useState<{ info: NoteInfo; freq: number } | null>(null);
  const [peakHz, setPeakHz] = useState<number | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [sampleRate, setSampleRate] = useState(44100);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const smoothBufferRef = useRef<number[]>([]);

  const stopMic = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setAnalyserNode(null);
    setMicActive(false);
    setDetected(null);
    smoothBufferRef.current = [];
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const startMic = async () => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone API is unavailable in this browser. You can still tune by ear using the reference tones below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const ctx = getAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      streamRef.current = stream;
      setAnalyserNode(analyser);
      setSampleRate(ctx.sampleRate);
      setMicActive(true);

      const timeBuf = new Float32Array(analyser.fftSize);
      const loop = () => {
        analyser.getFloatTimeDomainData(timeBuf);
        const res = detectPitchFromBuffer(timeBuf, ctx.sampleRate);
        if (res.freq) {
          const hist = smoothBufferRef.current;
          hist.push(res.freq);
          if (hist.length > 5) hist.shift();
          const sorted = [...hist].sort((a, b) => a - b);
          const medianFreq = sorted[Math.floor(sorted.length / 2)];
          setDetected({
            freq: medianFreq,
            info: freqToNoteInfo(medianFreq, a4Hz, preferFlats),
          });
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicError('Microphone access was denied or no mic was found. Allow microphone permission in your browser, or use the reference tones below.');
    }
  };

  const preset = TUNING_PRESETS.find(p => p.id === presetId) ?? TUNING_PRESETS[0];
  const cents = detected ? Math.max(-50, Math.min(50, detected.info.cents)) : 0;
  const inTune = detected !== null && Math.abs(cents) <= 5;
  const needleAngle = (cents / 50) * 68; // -68deg to +68deg

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Instrument Tuner &amp; Spectrum Analyzer
          </h1>
          <p className="text-xs text-slate-400">
            Real-time YIN pitch detection, logarithmic frequency spectrum, and reference tones
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={presetId}
            onChange={e => setPresetId(e.target.value)}
            className="bg-[#0d1426] border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-cyan-200 outline-none"
          >
            {TUNING_PRESETS.map(p => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            onClick={micActive ? stopMic : startMic}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition ${
              micActive
                ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200 hover:bg-rose-500/30'
                : 'btn-neon'
            }`}
          >
            {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {micActive ? 'Stop Mic' : 'Start Mic Tuner'}
          </button>
        </div>
      </div>

      {micError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
          <span>{micError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Analog + Digital Pitch Gauge */}
        <div className="glass rounded-2xl p-5 flex flex-col items-center justify-between gap-4">
          <div className="w-full flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2 text-slate-400">
              <span>A4:</span>
              <button
                onClick={() => setA4Hz(a4Hz - 1)}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                -
              </button>
              <span className="text-cyan-300">{a4Hz} Hz</span>
              <button
                onClick={() => setA4Hz(a4Hz + 1)}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                +
              </button>
            </div>
            <span
              className={`font-semibold tracking-wider ${
                !detected
                  ? 'text-slate-500'
                  : inTune
                    ? 'neon-emerald'
                    : 'text-amber-300'
              }`}
            >
              {!detected
                ? micActive
                  ? 'LISTENING...'
                  : 'MIC IDLE'
                : inTune
                  ? 'IN TUNE'
                  : cents < 0
                    ? 'TUNE UP ↑'
                    : 'TUNE DOWN ↓'}
            </span>
          </div>

          {/* Semi-circular Neon Arc Meter */}
          <div className="relative w-full max-w-[280px] flex flex-col items-center">
            <svg viewBox="0 0 240 132" className="w-full svg-glow">
              {/* Background arc */}
              <path
                d="M 24 120 A 96 96 0 0 1 216 120"
                fill="none"
                stroke="#1e293b"
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* In-tune emerald center zone */}
              <path
                d="M 108 25 A 96 96 0 0 1 132 25"
                fill="none"
                stroke="#00ff9d"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Needle */}
              <g transform={`translate(120, 120) rotate(${needleAngle})`}>
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-86"
                  stroke={inTune ? '#00ff9d' : '#00f0ff'}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="6" fill={inTune ? '#00ff9d' : '#00f0ff'} />
              </g>
            </svg>

            <div className="text-center -mt-3">
              <div
                className={`text-6xl font-black font-mono tracking-tight ${
                  !detected ? 'text-slate-600' : inTune ? 'neon-emerald' : 'neon-cyan'
                }`}
              >
                {detected ? `${detected.info.note}${detected.info.octave}` : '--'}
              </div>
              <div className="text-sm font-mono text-cyan-300 mt-1">
                {detected
                  ? `${detected.freq.toFixed(2)} Hz  •  ${cents >= 0 ? '+' : ''}${cents.toFixed(1)} ¢`
                  : 'Play a note or tap a reference string'}
              </div>
            </div>
          </div>

          {/* Reference String Buttons */}
          <div className="w-full pt-3 border-t border-slate-800/90">
            <div className="text-[11px] text-slate-400 mb-2 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              Tap any string for a sustained reference tone:
            </div>
            <div className="flex flex-wrap gap-2">
              {preset.strings.map(s => (
                <button
                  key={s.name}
                  onClick={() => playReferenceTone((s.freq * a4Hz) / 440)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/15 font-mono text-xs text-cyan-200 cursor-pointer transition"
                >
                  {s.name} <span className="text-slate-500 text-[10px]">{s.freq.toFixed(0)}Hz</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real-Time Frequency Spectrum */}
        <div className="glass rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Real-Time FFT Spectrum Analyzer
            </span>
            <span className="text-xs font-mono text-fuchsia-300">
              {peakHz ? `Peak: ${peakHz.toFixed(1)} Hz` : 'Peak: -- Hz'}
            </span>
          </div>

          <SpectrumCanvas
            analyser={analyserNode}
            sampleRate={sampleRate}
            active={micActive}
            onPeakHz={setPeakHz}
          />

          <div className="flex justify-between text-[11px] font-mono text-slate-500">
            <span>50 Hz</span>
            <span>150 Hz</span>
            <span>440 Hz</span>
            <span>1 kHz</span>
            <span>2 kHz</span>
          </div>

          <div className="glass-subtle rounded-xl p-3 text-xs text-slate-400 leading-relaxed">
            Runs 100% locally via Web Audio <code className="text-cyan-300">AnalyserNode</code> with
            logarithmic frequency bins and peak-hold indicators so you can see both the fundamental
            pitch and harmonic overtones.
          </div>
        </div>
      </div>
    </div>
  );
};
