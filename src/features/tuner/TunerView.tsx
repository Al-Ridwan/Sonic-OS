import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, AlertTriangle, Sparkles } from 'lucide-react';
import { detectChordFromSpectrum, type LiveChordMatch } from '../../audio/chromagram';
import { getAudioContext } from '../../audio/context';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playReferenceTone } from '../../audio/synth';
import { SpectrumCanvas } from '../../components/SpectrumCanvas';
import { useStudio } from '../../context/AppContext';
import { freqToNoteInfo, type NoteInfo } from '../../theory/notes';

interface TuningPreset {
  id: string;
  label: string;
  vibe?: string;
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
    label: 'Guitar DADGAD (Celtic Dsus4)',
    vibe: 'Open Dsus4 modal drone — iconic acoustic fingerstyle & cinematic resonance',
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
    id: 'guitar-openc',
    label: 'Guitar Open C (CGCGCE) ★ Angelic',
    vibe: 'Massive orchestral C Major drone — 1-finger barres at frets 5 (F) & 7 (G) sound huge',
    strings: [
      { name: 'C2', freq: 65.41 },
      { name: 'G2', freq: 98.0 },
      { name: 'C3', freq: 130.81 },
      { name: 'G3', freq: 196.0 },
      { name: 'C4', freq: 261.63 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-angelic-cmaj9',
    label: 'Guitar Angelic Cmaj9 (CGDGBE) ★',
    vibe: 'Harp-like shimmering Cmaj9 open resonance — heavenly fingerpicking with 1–2 fingers',
    strings: [
      { name: 'C2', freq: 65.41 },
      { name: 'G2', freq: 98.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'B3', freq: 246.94 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-csus2',
    label: 'Guitar Open Csus2 (CGCGCD) ★',
    vibe: 'Hypnotic, floating cinematic acoustic drone (no fixed major/minor 3rd)',
    strings: [
      { name: 'C2', freq: 65.41 },
      { name: 'G2', freq: 98.0 },
      { name: 'C3', freq: 130.81 },
      { name: 'G3', freq: 196.0 },
      { name: 'C4', freq: 261.63 },
      { name: 'D4', freq: 293.66 },
    ],
  },
  {
    id: 'guitar-facgce',
    label: 'Guitar FACGCE (Lush Fmaj9 Twinkle) ★',
    vibe: 'Sparkling Midwest Emo / Math Rock Fmaj9 open tuning — effortless angelic hammer-ons',
    strings: [
      { name: 'F2', freq: 87.31 },
      { name: 'A2', freq: 110.0 },
      { name: 'C3', freq: 130.81 },
      { name: 'G3', freq: 196.0 },
      { name: 'C4', freq: 261.63 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-daeacse',
    label: 'Guitar DAEAC#E (Open Aadd9 Ambient) ★',
    vibe: 'Warm, glassy ethereal fingerstyle tuning — gorgeous open 9th harmonics',
    strings: [
      { name: 'D2', freq: 73.42 },
      { name: 'A2', freq: 110.0 },
      { name: 'E3', freq: 164.81 },
      { name: 'A3', freq: 220.0 },
      { name: 'C#4', freq: 277.18 },
      { name: 'E4', freq: 329.63 },
    ],
  },
  {
    id: 'guitar-orkney',
    label: 'Guitar Orkney (CGDGAD) ★ Celestial',
    vibe: 'Stacked 5ths & 2nds — almost any 2-finger grip rings like a cathedral harp',
    strings: [
      { name: 'C2', freq: 65.41 },
      { name: 'G2', freq: 98.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'A3', freq: 220.0 },
      { name: 'D4', freq: 293.66 },
    ],
  },
  {
    id: 'guitar-opend',
    label: 'Guitar Open D (DADF#AD)',
    vibe: 'Rich warm acoustic slide, folk & blues resonance',
    strings: [
      { name: 'D2', freq: 73.42 },
      { name: 'A2', freq: 110.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'F#3', freq: 185.0 },
      { name: 'A3', freq: 220.0 },
      { name: 'D4', freq: 293.66 },
    ],
  },
  {
    id: 'guitar-openg',
    label: 'Guitar Open G (DGDGBD)',
    vibe: 'Classic open folk, blues & rock resonance',
    strings: [
      { name: 'D2', freq: 73.42 },
      { name: 'G2', freq: 98.0 },
      { name: 'D3', freq: 146.83 },
      { name: 'G3', freq: 196.0 },
      { name: 'B3', freq: 246.94 },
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
    id: 'kalimba-17c',
    label: 'Kalimba 17-Key (C Major)',
    strings: [
      { name: 'C4 (1)', freq: 261.63 },
      { name: 'D4 (2)', freq: 293.66 },
      { name: 'E4 (3)', freq: 329.63 },
      { name: 'F4 (4)', freq: 349.23 },
      { name: 'G4 (5)', freq: 392.0 },
      { name: 'A4 (6)', freq: 440.0 },
      { name: 'B4 (7)', freq: 493.88 },
      { name: 'C5 (1•)', freq: 523.25 },
      { name: 'D5 (2•)', freq: 587.33 },
      { name: 'E5 (3•)', freq: 659.25 },
      { name: 'F5 (4•)', freq: 698.46 },
      { name: 'G5 (5•)', freq: 783.99 },
      { name: 'A5 (6•)', freq: 880.0 },
      { name: 'B5 (7•)', freq: 987.77 },
      { name: 'C6 (1••)', freq: 1046.5 },
      { name: 'D6 (2••)', freq: 1174.66 },
      { name: 'E6 (3••)', freq: 1318.51 },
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
  const { a4Hz, setA4Hz, preferFlats, openChord, tunerPresetId, setTunerPresetId } = useStudio();
  const presetId = tunerPresetId;
  const setPresetId = setTunerPresetId;
  const [meterMode, setMeterMode] = useState<'needle' | 'strobe'>('needle');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detected, setDetected] = useState<{ info: NoteInfo; freq: number } | null>(null);
  const [liveChord, setLiveChord] = useState<LiveChordMatch | null>(null);
  const [peakHz, setPeakHz] = useState<number | null>(null);
  const [strobePhase, setStrobePhase] = useState(0);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [sampleRate, setSampleRate] = useState(44100);

  // Refs fix live calibration closure so A4 changes apply immediately while mic is active
  const a4Ref = useRef(a4Hz);
  const flatsRef = useRef(preferFlats);
  a4Ref.current = a4Hz;
  flatsRef.current = preferFlats;

  const streamRef = useRef<MediaStream | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const startingMicRef = useRef(false);
  const rafRef = useRef<number>(0);
  const smoothBufferRef = useRef<number[]>([]);

  const stopMic = () => {
    cancelAnimationFrame(rafRef.current);
    try {
      micSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    micSourceRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setAnalyserNode(null);
    setMicActive(false);
    setDetected(null);
    setLiveChord(null);
    smoothBufferRef.current = [];
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const startMic = async () => {
    if (startingMicRef.current || micActive) return;
    startingMicRef.current = true;
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      startingMicRef.current = false;
      setMicError('Microphone API is unavailable in this browser. You can still tune by ear using the reference tones below.');
      return;
    }
    try {
      // Create & resume AudioContext inside synchronous user gesture BEFORE awaiting getUserMedia (fixes iOS Safari silence)
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      micSourceRef.current = source;
      streamRef.current = stream;
      setAnalyserNode(analyser);
      setSampleRate(ctx.sampleRate);
      setMicActive(true);

      const timeBuf = new Float32Array(analyser.fftSize);
      const freqBuf = new Uint8Array(analyser.frequencyBinCount);
      let frame = 0;
      let silentFrames = 0;

      const loop = () => {
        frame++;
        analyser.getFloatTimeDomainData(timeBuf);
        const res = detectPitchFromBuffer(timeBuf, ctx.sampleRate);
        if (res.freq) {
          silentFrames = 0;
          const hist = smoothBufferRef.current;
          hist.push(res.freq);
          if (hist.length > 5) hist.shift();
          const sorted = [...hist].sort((a, b) => a - b);
          const medianFreq = sorted[Math.floor(sorted.length / 2)];
          const info = freqToNoteInfo(medianFreq, a4Ref.current, flatsRef.current);
          setDetected({ freq: medianFreq, info });
          setStrobePhase(p => (p + info.cents * 0.45 + 360) % 360);
        } else {
          silentFrames++;
          if (silentFrames === 12) {
            smoothBufferRef.current = [];
            setDetected(null);
          }
        }

        // Live Audio-to-Chord Chromagram check every 6 frames
        if (frame % 6 === 0) {
          analyser.getByteFrequencyData(freqBuf);
          const match = detectChordFromSpectrum(freqBuf, ctx.sampleRate, a4Ref.current, flatsRef.current);
          setLiveChord(match);
        }

        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicError('Microphone access was denied or no mic was found. Allow microphone permission in your browser, or use the reference tones below.');
    } finally {
      startingMicRef.current = false;
    }
  };

  const preset = TUNING_PRESETS.find(p => p.id === presetId) ?? TUNING_PRESETS[0];
  const cents = detected ? Math.max(-50, Math.min(50, detected.info.cents)) : 0;
  const inTune = detected !== null && Math.abs(cents) <= 5;
  const needleAngle = (cents / 50) * 68;

  // Target-string auto-lock using logarithmic cents distance (not linear Hz)
  const closestString =
    detected && preset.id !== 'chromatic'
      ? preset.strings.reduce((best, s) => {
          const scaled = (s.freq * a4Hz) / 440;
          const bestScaled = (best.freq * a4Hz) / 440;
          return Math.abs(Math.log2(detected.freq / scaled)) < Math.abs(Math.log2(detected.freq / bestScaled))
            ? s
            : best;
        }, preset.strings[0])
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Instrument Tuner, Strobe &amp; Live Chord Detector
          </h1>
          <p className="text-xs text-slate-400">
            Real-time YIN pitch detection, Strobe mode, logarithmic FFT spectrum, and live Chromagram chord recognition
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-subtle rounded-xl p-1 flex gap-1">
            <button
              onClick={() => setMeterMode('needle')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                meterMode === 'needle' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              Needle
            </button>
            <button
              onClick={() => setMeterMode('strobe')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                meterMode === 'strobe' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              Strobe
            </button>
          </div>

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
        {/* Analog / Strobe Pitch Gauge */}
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
                !detected ? 'text-slate-500' : inTune ? 'neon-emerald' : 'text-amber-300'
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

          {meterMode === 'needle' ? (
            <div className="relative w-full max-w-[280px] flex flex-col items-center">
              <svg viewBox="0 0 240 132" className="w-full svg-glow">
                <path
                  d="M 24 120 A 96 96 0 0 1 216 120"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <path
                  d="M 108 25 A 96 96 0 0 1 132 25"
                  fill="none"
                  stroke="#00ff9d"
                  strokeWidth="10"
                  strokeLinecap="round"
                  opacity="0.7"
                />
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
          ) : (
            /* Strobe Ring Mode */
            <div className="flex flex-col items-center gap-2">
              <svg viewBox="0 0 180 180" className="w-44 h-44 svg-glow">
                <g transform={`rotate(${strobePhase} 90 90)`}>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <rect
                      key={i}
                      x="84"
                      y="8"
                      width="12"
                      height="20"
                      rx="4"
                      fill={inTune ? '#00ff9d' : i % 2 === 0 ? '#00f0ff' : '#d078ff'}
                      opacity={detected ? 0.9 : 0.2}
                      transform={`rotate(${i * 30} 90 90)`}
                    />
                  ))}
                </g>
                <circle cx="90" cy="90" r="54" fill="#060912" stroke="rgba(0,240,255,0.3)" />
                <text
                  x="90"
                  y="95"
                  textAnchor="middle"
                  fill={inTune ? '#00ff9d' : '#00f0ff'}
                  fontSize="32"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {detected ? `${detected.info.note}${detected.info.octave}` : '--'}
                </text>
                <text
                  x="90"
                  y="116"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {detected ? `${cents >= 0 ? '+' : ''}${cents.toFixed(1)}¢` : 'Strobe stops at 0¢'}
                </text>
              </svg>
            </div>
          )}

          {/* Reference Strings with Target Auto-Lock Highlight */}
          <div className="w-full pt-3 border-t border-slate-800/90">
            <div className="text-[11px] text-slate-400 mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                Tap any string for reference tone:
              </span>
              {closestString && (
                <span className="font-mono text-emerald-300">
                  Target: {closestString.name}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {preset.strings.map(s => {
                const isTarget = closestString?.name === s.name;
                return (
                  <button
                    key={s.name}
                    onClick={() => playReferenceTone((s.freq * a4Hz) / 440)}
                    className={`px-3 py-1.5 rounded-xl border font-mono text-xs cursor-pointer transition ${
                      isTarget
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(0,255,157,0.3)]'
                        : 'bg-slate-900/90 border-cyan-500/30 hover:border-cyan-400 text-cyan-200'
                    }`}
                  >
                    {s.name}{' '}
                    <span className="text-slate-500 text-[10px]">
                      {((s.freq * a4Hz) / 440).toFixed(0)}Hz
                    </span>
                  </button>
                );
              })}
            </div>
            {preset.vibe && (
              <div className="text-[11px] text-cyan-200/90 bg-cyan-500/10 border border-cyan-400/25 rounded-xl px-3 py-2">
                <span className="font-semibold text-cyan-300">Tuning Guide:</span> {preset.vibe}
              </div>
            )}
          </div>
        </div>

        {/* Spectrum + Live Audio-to-Chord Detector */}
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

          {/* Live Chromagram Chord Detector */}
          <div className="glass-subtle rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-fuchsia-300 font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Live Audio-to-Chord Detector
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {micActive
                  ? liveChord
                    ? `Detected chord (${Math.round(liveChord.confidence * 100)}% confidence)`
                    : 'Strum a chord on your guitar or piano...'
                  : 'Start Mic Tuner to identify chords live as you play'}
              </div>
            </div>
            {liveChord ? (
              <button
                onClick={() => openChord(liveChord.rootPc, liveChord.qualityId)}
                className="px-4 py-2 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/60 font-mono text-lg font-black neon-violet cursor-pointer hover:bg-fuchsia-500/30"
              >
                {liveChord.symbol}
              </button>
            ) : (
              <span className="font-mono text-lg text-slate-600 px-3">--</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
