import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Wind, CheckCircle2, Disc, Play, Sparkles } from 'lucide-react';
import {
  recordSkillAttempt,
  saveVocalRange,
  type AcademyProfile,
} from '../../academy/masteryEngine';
import { getAudioContext } from '../../audio/context';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playSingleNote } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import { freqToNoteInfo, mod12, SHARP_NOTES } from '../../theory/notes';

function midiToLabel(midi: number): string {
  return `${SHARP_NOTES[mod12(midi)]}${Math.floor(midi / 12) - 1}`;
}

export const VocalCoachLab: React.FC<{
  profile: AcademyProfile;
  onUpdateProfile: (next: AcademyProfile) => void;
}> = ({ profile, onUpdateProfile }) => {
  const { a4Hz } = useStudio();
  const savedRange = profile.vocalRange;

  // 1. Auto Vocal Range Finder
  const [rangeMicOn, setRangeMicOn] = useState(false);
  const [detectedLow, setDetectedLow] = useState<number | null>(savedRange?.lowMidi ?? null);
  const [detectedHigh, setDetectedHigh] = useState<number | null>(savedRange?.highMidi ?? null);
  const [liveRangeNote, setLiveRangeNote] = useState<string>('—');
  const rangeStreamRef = useRef<MediaStream | null>(null);
  const rangeSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rangeRafRef = useRef<number>(0);

  // 2. Guided 5-Min Daily Warm-Up + Breath Pacer
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale (4s)' | 'Hold (2s)' | 'Steady Sing / Exhale (6s)'>('Inhale (4s)');
  const [breathSec, setBreathSec] = useState(4);
  const breathTimerRef = useRef<number | null>(null);

  // Adaptive root transposed strictly to the user's comfortable vocal range
  const vocalRootMidi = useMemo(() => {
    if (!savedRange) return 55; // G3 default comfortable baritone/alto middle
    return Math.round(savedRange.lowMidi + (savedRange.highMidi - savedRange.lowMidi) * 0.35);
  }, [savedRange]);

  const warmups = useMemo(
    () => [
      { id: 'wu-sustain', label: '1. Breath Support Sustain (Root Lock)', midis: [vocalRootMidi] },
      { id: 'wu-5note', label: '2. 5-Note Scale (1–2–3–4–5–4–3–2–1)', midis: [0, 2, 4, 5, 7, 5, 4, 2, 0].map(o => vocalRootMidi + o) },
      { id: 'wu-lip', label: '3. Lip Trill Passaggio Bridge (1–3–5–6–5–3–1)', midis: [0, 4, 7, 9, 7, 4, 0].map(o => vocalRootMidi + o) },
      { id: 'wu-arp', label: '4. Major Triad Arpeggio (1–3–5–8–5–3–1)', midis: [0, 4, 7, 12, 7, 4, 0].map(o => vocalRootMidi + o) },
      { id: 'wu-siren', label: '5. Octave Siren Glide (Chest → Head Mix)', midis: [vocalRootMidi, vocalRootMidi + 5, vocalRootMidi + 12, vocalRootMidi + 5, vocalRootMidi] },
      { id: 'wu-staccato', label: '6. Staccato Diaphragm Pulses (1–3–5–3–1)', midis: [0, 4, 7, 4, 0, 4, 7, 12].map(o => vocalRootMidi + o) },
      { id: 'wu-pent', label: '7. Minor Pentatonic Riff & Agility Run', midis: [0, 3, 5, 7, 10, 12, 10, 7, 5, 3, 0].map(o => vocalRootMidi + o) },
      { id: 'wu-jazz9', label: '8. Jazz 9th Interval Accuracy (1–3–5–7–9–7–5–3–1)', midis: [0, 4, 7, 11, 14, 11, 7, 4, 0].map(o => vocalRootMidi + o) },
    ],
    [vocalRootMidi]
  );

  // 3. Pitch Lock, No-Scooping & 4. Record-and-Review Melody Coach
  const [selectedWarmupIdx, setSelectedWarmupIdx] = useState(1);
  const activeWarmup = warmups[selectedWarmupIdx] ?? warmups[0];
  const activeWarmupRef = useRef(activeWarmup);
  activeWarmupRef.current = activeWarmup;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const a4Ref = useRef(a4Hz);
  a4Ref.current = a4Hz;
  const [coachMicOn, setCoachMicOn] = useState(false);
  const [recordingTake, setRecordingTake] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [livePitchText, setLivePitchText] = useState('—');
  const [pitchAccuracy, setPitchAccuracy] = useState(0);
  const [tendencyLabel, setTendencyLabel] = useState<'Centered' | 'Slightly Sharp' | 'Slightly Flat'>('Centered');
  const [lockProgress, setLockProgress] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coachStreamRef = useRef<MediaStream | null>(null);
  const coachSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const coachRafRef = useRef<number>(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const warmupTimersRef = useRef<number[]>([]);

  const stopRangeMic = useCallback(() => {
    cancelAnimationFrame(rangeRafRef.current);
    rangeStreamRef.current?.getTracks().forEach(t => t.stop());
    rangeStreamRef.current = null;
    try { rangeSrcRef.current?.disconnect(); } catch { /* ignore */ }
    rangeSrcRef.current = null;
    setRangeMicOn(false);
  }, []);

  const toggleRangeMic = async () => {
    if (rangeMicOn) {
      stopRangeMic();
      return;
    }
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      rangeStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      rangeSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setRangeMicOn(true);

      const tick = () => {
        if (!rangeStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (res.freq && res.rms > 0.022) {
          const info = freqToNoteInfo(res.freq, a4Ref.current, false);
          if (info.midi >= 36 && info.midi <= 88 && Math.abs(info.cents) < 35) {
            setLiveRangeNote(`${info.note}${info.octave}`);
            setDetectedLow(prev => (prev === null ? info.midi : Math.min(prev, info.midi)));
            setDetectedHigh(prev => (prev === null ? info.midi : Math.max(prev, info.midi)));
          }
        }
        rangeRafRef.current = requestAnimationFrame(tick);
      };
      rangeRafRef.current = requestAnimationFrame(tick);
    } catch {
      stopRangeMic();
    }
  };

  const toggleBreathPacer = () => {
    if (breathRunning) {
      if (breathTimerRef.current !== null) window.clearInterval(breathTimerRef.current);
      breathTimerRef.current = null;
      setBreathRunning(false);
      return;
    }
    setBreathRunning(true);
    let sec = 0;
    const tick = () => {
      const mod = sec % 12;
      if (mod < 4) {
        setBreathPhase('Inhale (4s)');
        setBreathSec(4 - mod);
      } else if (mod < 6) {
        setBreathPhase('Hold (2s)');
        setBreathSec(6 - mod);
      } else {
        setBreathPhase('Steady Sing / Exhale (6s)');
        setBreathSec(12 - mod);
      }
      sec++;
    };
    tick();
    breathTimerRef.current = window.setInterval(tick, 1000);
  };

  const playWarmupGuide = () => {
    warmupTimersRef.current.forEach(id => window.clearTimeout(id));
    warmupTimersRef.current = [];
    activeWarmup.midis.forEach((m, i) => {
      const id = window.setTimeout(() => playSingleNote(m, 'piano', 0.55, 0.22), i * 420);
      warmupTimersRef.current.push(id);
    });
  };

  const stopCoachMic = useCallback(() => {
    cancelAnimationFrame(coachRafRef.current);
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      try { mediaRecRef.current.stop(); } catch { /* ignore */ }
    }
    coachStreamRef.current?.getTracks().forEach(t => t.stop());
    coachStreamRef.current = null;
    try { coachSrcRef.current?.disconnect(); } catch { /* ignore */ }
    coachSrcRef.current = null;
    setCoachMicOn(false);
    setRecordingTake(false);
  }, []);

  const startCoachMic = async (withRecording: boolean) => {
    stopCoachMic();
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      coachStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      coachSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setCoachMicOn(true);

      if (withRecording && typeof MediaRecorder !== 'undefined') {
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(stream);
        rec.ondataavailable = e => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onstop = () => {
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            setRecordedUrl(prev => {
              if (prev) URL.revokeObjectURL(prev);
              return URL.createObjectURL(blob);
            });
          }
        };
        mediaRecRef.current = rec;
        rec.start();
        setRecordingTake(true);
      }

      const history: Array<{ midiFloat: number | null; inTune: boolean }> = [];
      let totalFrames = 0;
      let inTuneFrames = 0;
      let signedCentsSum = 0;
      let lockFrames = 0;
      const awardedWarmupIds = new Set<string>();

      const draw = () => {
        if (!coachStreamRef.current) return;
        const curWarmup = activeWarmupRef.current;
        const targets = curWarmup.midis;
        const minMidi = Math.min(...targets) - 3;
        const maxMidi = Math.max(...targets) + 3;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);

        if (res.freq && res.rms > 0.018) {
          const midiFloat = 69 + 12 * Math.log2(res.freq / a4Ref.current);
          const info = freqToNoteInfo(res.freq, a4Ref.current, false);
          const nearest = targets.reduce((b, t) => (Math.abs(t - midiFloat) < Math.abs(b - midiFloat) ? t : b), targets[0]);
          const signedCents = (midiFloat - nearest) * 100;
          const inTune = Math.abs(signedCents) <= 20;
          totalFrames++;
          signedCentsSum += signedCents;
          if (inTune) {
            inTuneFrames++;
            lockFrames = Math.min(60, lockFrames + 1);
          } else {
            lockFrames = Math.max(0, lockFrames - 1);
          }
          history.push({ midiFloat, inTune });

          if (totalFrames % 5 === 0) {
            const acc = Math.round((inTuneFrames / totalFrames) * 100);
            const avgSigned = signedCentsSum / totalFrames;
            setLivePitchText(`${info.note}${info.octave} (${info.cents > 0 ? '+' : ''}${Math.round(info.cents)}¢)`);
            setPitchAccuracy(acc);
            setLockProgress(Math.round((lockFrames / 60) * 100));
            setTendencyLabel(avgSigned > 10 ? 'Slightly Sharp' : avgSigned < -10 ? 'Slightly Flat' : 'Centered');
            if (lockFrames >= 60 && !awardedWarmupIds.has(curWarmup.id)) {
              awardedWarmupIds.add(curWarmup.id);
              onUpdateProfile(recordSkillAttempt(profileRef.current, 'vocal', curWarmup.id, true, 1200, 25));
            }
          }
        } else {
          history.push({ midiFloat: null, inTune: false });
        }
        if (history.length > 240) history.shift();

        const canvas = canvasRef.current;
        if (canvas) {
          const c2 = canvas.getContext('2d');
          if (c2) {
            const w = canvas.width;
            const h = canvas.height;
            c2.fillStyle = '#040812';
            c2.fillRect(0, 0, w, h);

            Array.from(new Set(targets)).forEach(tm => {
              const y = h - ((tm - minMidi) / Math.max(1, maxMidi - minMidi)) * h;
              c2.strokeStyle = 'rgba(34, 211, 238, 0.28)';
              c2.lineWidth = 1;
              c2.beginPath();
              c2.moveTo(0, y);
              c2.lineTo(w, y);
              c2.stroke();
              c2.fillStyle = '#94a3b8';
              c2.font = '10px monospace';
              c2.fillText(midiToLabel(tm), 6, y - 3);
            });

            history.forEach((pt, idx) => {
              if (pt.midiFloat === null) return;
              const x = (idx / 240) * w;
              const y = h - ((pt.midiFloat - minMidi) / Math.max(1, maxMidi - minMidi)) * h;
              c2.fillStyle = pt.inTune ? '#34d399' : '#fb7185';
              c2.beginPath();
              c2.arc(x, Math.max(4, Math.min(h - 4, y)), 2.8, 0, Math.PI * 2);
              c2.fill();
            });
          }
        }
        coachRafRef.current = requestAnimationFrame(draw);
      };
      coachRafRef.current = requestAnimationFrame(draw);
    } catch {
      stopCoachMic();
    }
  };

  useEffect(() => {
    return () => {
      stopRangeMic();
      stopCoachMic();
      if (breathTimerRef.current !== null) window.clearInterval(breathTimerRef.current);
      warmupTimersRef.current.forEach(id => window.clearTimeout(id));
    };
  }, [stopRangeMic, stopCoachMic]);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  return (
    <div className="space-y-4">
      {/* 1. AUTO VOCAL RANGE FINDER & 2. BREATH PACER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-4 space-y-3 border border-rose-500/30">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-rose-400" />
                1. Auto Vocal Range Finder
              </h2>
              <p className="text-xs text-slate-400">
                Sing your lowest and highest comfortable notes—all warm-ups auto-transpose to fit your voice
              </p>
            </div>
            <button
              onClick={toggleRangeMic}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                rangeMicOn ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {rangeMicOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {rangeMicOn ? `Listening (${liveRangeNote})` : 'Measure My Range'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Lowest</div>
              <div className="font-mono font-bold text-cyan-300">
                {detectedLow !== null ? midiToLabel(detectedLow) : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Highest</div>
              <div className="font-mono font-bold text-fuchsia-300">
                {detectedHigh !== null ? midiToLabel(detectedHigh) : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
              <div className="text-[10px] uppercase text-slate-400">Voice Type</div>
              <div className="font-mono font-bold text-emerald-300">
                {savedRange?.voiceType ?? 'Not Saved'}
              </div>
            </div>
          </div>

          <button
            disabled={detectedLow === null || detectedHigh === null || detectedHigh <= detectedLow}
            onClick={() => {
              if (detectedLow !== null && detectedHigh !== null) {
                stopRangeMic();
                onUpdateProfile(saveVocalRange(profile, detectedLow, detectedHigh));
              }
            }}
            className="w-full py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Save My Vocal Range (+35 XP)
          </button>
        </div>

        <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Wind className="w-4 h-4 text-cyan-400" />
                2. Daily Breath Support &amp; Diaphragm Pacer
              </h2>
              <p className="text-xs text-slate-400">
                Steady airflow stops pitch wobble—follow the 4s inhale, 2s hold, 6s sustained hum cycle
              </p>
            </div>
            <button
              onClick={toggleBreathPacer}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                breathRunning ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {breathRunning ? 'Stop Pacer' : 'Start 5-Min Warm-Up'}
            </button>
          </div>

          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-widest text-cyan-300">{breathPhase}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Transposed root for your voice: <strong className="text-white">{midiToLabel(vocalRootMidi)}</strong>
              </div>
            </div>
            <div className="text-3xl font-black font-mono text-white">{breathRunning ? `${breathSec}s` : 'Ready'}</div>
          </div>
        </div>
      </div>

      {/* 3. PITCH LOCK & NO-SCOOPING + 4. RECORD-AND-REVIEW MELODY COACH */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">
              3. Pitch Lock, No-Scooping &amp; Record-and-Review Melody Coach
            </h2>
            <p className="text-xs text-slate-400">
              Auto-transposed to your range ({midiToLabel(vocalRootMidi)}). Hold emerald (±20¢) to fill the Pitch Lock meter, or record &amp; review your take
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Vocal exercise"
              value={selectedWarmupIdx}
              onChange={e => setSelectedWarmupIdx(Number(e.target.value))}
              className="rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              {warmups.map((w, i) => (
                <option key={w.id} value={i}>
                  {w.label}
                </option>
              ))}
            </select>
            <button
              onClick={playWarmupGuide}
              className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Hear Guide
            </button>
            <button
              onClick={() => (coachMicOn ? stopCoachMic() : void startCoachMic(false))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                coachMicOn && !recordingTake ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {coachMicOn && !recordingTake ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {coachMicOn && !recordingTake ? 'Stop' : 'Live Pitch Coach'}
            </button>
            <button
              onClick={() => (recordingTake ? stopCoachMic() : void startCoachMic(true))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                recordingTake ? 'border-rose-400 bg-rose-500/25 text-rose-100' : 'border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-200'
              }`}
            >
              <Disc className="w-3.5 h-3.5" />
              {recordingTake ? 'Stop & Save Take' : 'Record & Review'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2">
            <span className="text-slate-400 block text-[10px]">LIVE PITCH</span>
            <span className="text-cyan-300 font-bold">{livePitchText}</span>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2">
            <span className="text-slate-400 block text-[10px]">IN-TUNE ACCURACY</span>
            <span className="text-emerald-300 font-bold">{pitchAccuracy}%</span>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2">
            <span className="text-slate-400 block text-[10px]">TENDENCY</span>
            <span className="text-amber-300 font-bold">{tendencyLabel}</span>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2">
            <span className="text-slate-400 block text-[10px]">PITCH LOCK</span>
            <span className="text-fuchsia-300 font-bold">{lockProgress}%</span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={680}
          height={185}
          className="w-full rounded-xl border border-emerald-500/30 bg-[#040812]"
        />

        {recordedUrl && (
          <div className="rounded-xl border border-fuchsia-500/35 bg-fuchsia-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fuchsia-200 flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" /> Review Your Vocal Recording (compare against the pitch trace above):
            </span>
            <audio controls src={recordedUrl} className="h-8 max-w-xs" />
          </div>
        )}
      </div>
    </div>
  );
};
