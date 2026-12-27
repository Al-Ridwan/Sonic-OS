import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Mic, MicOff, Sparkles, TrendingUp, Target, Volume2 } from 'lucide-react';
import { recordSkillAttempt, type AcademyProfile } from '../../academy/masteryEngine';
import { getAudioContext } from '../../audio/context';
import { scheduleGrooveStep, type GrooveId } from '../../audio/drums';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { useStudio } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { freqToNoteInfo, mod12, SHARP_NOTES } from '../../theory/notes';
import { getFretboardScalePositions, SCALE_DEFINITIONS } from '../../theory/scales';

interface BackingTrackDef {
  id: string;
  title: string;
  keyRoot: number;
  scaleId: string;
  groove: GrooveId;
  bpm: number;
  chords: { symbol: string; rootPc: number; qualityId: string }[];
  callLickMidis: number[];
}

const BACKING_TRACKS: BackingTrackDef[] = [
  {
    id: 'blues-a',
    title: 'Slow Blues in A (Minor Pentatonic)',
    keyRoot: 9,
    scaleId: 'Minor Pentatonic',
    groove: 'blues',
    bpm: 84,
    chords: [
      { symbol: 'A7', rootPc: 9, qualityId: '7' },
      { symbol: 'D7', rootPc: 2, qualityId: '7' },
      { symbol: 'A7', rootPc: 9, qualityId: '7' },
      { symbol: 'E7', rootPc: 4, qualityId: '7' },
    ],
    callLickMidis: [57, 60, 62, 64, 67, 64, 62, 60],
  },
  {
    id: 'neosoul-d',
    title: 'Neo-Soul Pocket in D Major',
    keyRoot: 2,
    scaleId: 'Major Pentatonic',
    groove: 'pop',
    bpm: 90,
    chords: [
      { symbol: 'Gmaj7', rootPc: 7, qualityId: 'maj7' },
      { symbol: 'F#m7', rootPc: 6, qualityId: 'm7' },
      { symbol: 'Em9', rootPc: 4, qualityId: 'm9' },
      { symbol: 'Dmaj7', rootPc: 2, qualityId: 'maj7' },
    ],
    callLickMidis: [62, 64, 66, 69, 71, 69, 66, 62],
  },
  {
    id: 'rock-em',
    title: 'Rock Ballad in E Minor',
    keyRoot: 4,
    scaleId: 'Natural Minor',
    groove: 'rock',
    bpm: 94,
    chords: [
      { symbol: 'Em', rootPc: 4, qualityId: 'Minor' },
      { symbol: 'C', rootPc: 0, qualityId: 'Major' },
      { symbol: 'G', rootPc: 7, qualityId: 'Major' },
      { symbol: 'D', rootPc: 2, qualityId: 'Major' },
    ],
    callLickMidis: [64, 67, 69, 71, 74, 71, 69, 67],
  },
  {
    id: 'dorian-dm',
    title: 'Dorian Funk Jam in D Minor',
    keyRoot: 2,
    scaleId: 'Dorian',
    groove: 'funk',
    bpm: 100,
    chords: [
      { symbol: 'Dm7', rootPc: 2, qualityId: 'm7' },
      { symbol: 'G7', rootPc: 7, qualityId: '7' },
      { symbol: 'Dm7', rootPc: 2, qualityId: 'm7' },
      { symbol: 'G9', rootPc: 7, qualityId: '9' },
    ],
    callLickMidis: [62, 65, 67, 69, 71, 69, 65, 62],
  },
];

const LICK_LIBRARY: { id: string; title: string; focus: string; startBpm: number; midis: number[] }[] = [
  { id: 'lick-blues', title: 'BB Box Target Bend Resolution', focus: 'Land on the major 3rd over I7', startBpm: 80, midis: [69, 72, 74, 76, 74, 72, 73] },
  { id: 'lick-neo', title: 'Neo-Soul 9th Sliding Motif', focus: 'Space + hammer-on into the 9th', startBpm: 86, midis: [62, 66, 69, 73, 71, 69, 66] },
  { id: 'lick-pent', title: '3-Note Motif Repetition', focus: 'Repeat rhythm, shift ending note', startBpm: 92, midis: [64, 67, 69, 64, 67, 71, 69] },
  { id: 'lick-dorian', title: 'Dorian Natural-6th Funk Line', focus: 'Accent the bright B natural over Dm7', startBpm: 96, midis: [62, 65, 69, 71, 69, 67, 65, 62] },
];

export const GuitarSoloLab: React.FC<{
  profile: AcademyProfile;
  onUpdateProfile: (next: AcademyProfile) => void;
}> = ({ profile, onUpdateProfile }) => {
  const { a4Hz } = useStudio();

  // 1. Dynamic Chord-Tone Targeting & Call-and-Response
  const [trackIdx, setTrackIdx] = useState(0);
  const track = BACKING_TRACKS[trackIdx] ?? BACKING_TRACKS[0];
  const [jamBpm, setJamBpm] = useState(track.bpm);
  const [playing, setPlaying] = useState(false);
  const [barIdx, setBarIdx] = useState(0);
  const [callResponseOn, setCallResponseOn] = useState(true);
  const [phaseLabel, setPhaseLabel] = useState<'CALL (Listen)' | 'RESPONSE (Your Solo!)'>('CALL (Listen)');
  const timerRef = useRef<number | null>(null);

  // Live Mic Note Grading (Chord-Tone Gold / In-Scale Emerald / Outside Rose)
  const [micOn, setMicOn] = useState(false);
  const [liveGrade, setLiveGrade] = useState<{ note: string; tier: 'chord' | 'scale' | 'outside' } | null>(null);
  const [counts, setCounts] = useState({ chord: 0, scale: 0, outside: 0 });
  const micStreamRef = useRef<MediaStream | null>(null);
  const micSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micRafRef = useRef<number>(0);

  // 2. Bend & Vibrato Pitch Accuracy Trainer
  const [bendTargetStep, setBendTargetStep] = useState<1 | 2>(2); // 1 = half-step, 2 = whole-step
  const [bendBaseMidi, setBendBaseMidi] = useState<number>(62); // D4 (G-string 7th fret)
  const [bendCentsDelta, setBendCentsDelta] = useState<number>(0);
  const [bendLocked, setBendLocked] = useState(false);
  const [bendMicOn, setBendMicOn] = useState(false);
  const bendStreamRef = useRef<MediaStream | null>(null);
  const bendSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const bendRafRef = useRef<number>(0);

  // 3. Lick Speed Ladder
  const [lickIdx, setLickIdx] = useState(0);
  const activeLick = LICK_LIBRARY[lickIdx] ?? LICK_LIBRARY[0];
  const [lickBpm, setLickBpm] = useState(activeLick.startBpm);
  const lickTimersRef = useRef<number[]>([]);

  const activeChord = track.chords[barIdx % track.chords.length];
  const activeChordPcs = useMemo(() => {
    const data = getChordData(activeChord.rootPc, activeChord.qualityId, false);
    return data.pitchClasses;
  }, [activeChord]);

  const scalePositions = useMemo(
    () => getFretboardScalePositions(track.keyRoot, track.scaleId, 15),
    [track.keyRoot, track.scaleId]
  );

  const scalePcs = useMemo(() => {
    const def = SCALE_DEFINITIONS[track.scaleId] ?? SCALE_DEFINITIONS['Minor Pentatonic'];
    return new Set(def.intervals.map(iv => mod12(track.keyRoot + iv)));
  }, [track.keyRoot, track.scaleId]);

  const activeChordPcsRef = useRef(activeChordPcs);
  activeChordPcsRef.current = activeChordPcs;
  const scalePcsRef = useRef(scalePcs);
  scalePcsRef.current = scalePcs;
  const a4Ref = useRef(a4Hz);
  a4Ref.current = a4Hz;
  const bendBaseMidiRef = useRef(bendBaseMidi);
  bendBaseMidiRef.current = bendBaseMidi;
  const bendTargetStepRef = useRef(bendTargetStep);
  bendTargetStepRef.current = bendTargetStep;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const onUpdateProfileRef = useRef(onUpdateProfile);
  onUpdateProfileRef.current = onUpdateProfile;
  const jamStateRef = useRef({ track, jamBpm, callResponseOn });
  jamStateRef.current = { track, jamBpm, callResponseOn };

  const stopJam = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(false);
  }, []);

  const startJam = () => {
    stopJam();
    setPlaying(true);
    let step = 0;
    let bar = 0;
    let nextStepTs = performance.now();

    const scheduler = () => {
      const { track: curTrack, jamBpm: curBpm, callResponseOn: crOn } = jamStateRef.current;
      const now = performance.now();
      if (nextStepTs < now - 150) nextStepTs = now;
      while (nextStepTs < now + 60) {
        const chord = curTrack.chords[bar % curTrack.chords.length];
        if (step === 0) {
          setBarIdx(bar % curTrack.chords.length);
          const data = getChordData(chord.rootPc, chord.qualityId, false);
          playChordAudio(data.midiNotes, 'guitar', (60 / Math.max(50, curBpm)) * 3.9);
          const isCallBar = crOn && bar % 4 < 2;
          setPhaseLabel(isCallBar ? 'CALL (Listen)' : 'RESPONSE (Your Solo!)');
        }
        if (crOn && bar % 4 < 2 && step % 2 === 0) {
          const noteIdx = ((bar % 2) * 8 + step / 2) % curTrack.callLickMidis.length;
          const m = curTrack.callLickMidis[noteIdx];
          if (m) playSingleNote(m, 'guitar', 0.45, 0.2);
        }
        scheduleGrooveStep(curTrack.groove, step, chord.rootPc, curBpm, true);
        nextStepTs += (60_000 / Math.max(50, curBpm)) / 4;
        step++;
        if (step >= 16) {
          step = 0;
          bar++;
        }
      }
    };

    scheduler();
    timerRef.current = window.setInterval(scheduler, 25);
  };

  const stopSoloMic = useCallback(() => {
    cancelAnimationFrame(micRafRef.current);
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    micStreamRef.current = null;
    try { micSrcRef.current?.disconnect(); } catch { /* ignore */ }
    micSrcRef.current = null;
    setMicOn(false);
  }, []);

  const toggleSoloMic = async () => {
    if (micOn) {
      stopSoloMic();
      return;
    }
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      micStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      micSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setMicOn(true);
      let lastHit = 0;

      const listen = () => {
        if (!micStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (res.freq && res.rms > 0.022 && performance.now() - lastHit > 340) {
          const info = freqToNoteInfo(res.freq, a4Ref.current, false);
          if (Math.abs(info.cents) < 35) {
            lastHit = performance.now();
            const pc = mod12(info.midi);
            const tier: 'chord' | 'scale' | 'outside' = activeChordPcsRef.current.includes(pc)
              ? 'chord'
              : scalePcsRef.current.has(pc)
                ? 'scale'
                : 'outside';
            setLiveGrade({ note: `${info.note}${info.octave}`, tier });
            setCounts(prev => ({ ...prev, [tier]: prev[tier] + 1 }));
          }
        }
        micRafRef.current = requestAnimationFrame(listen);
      };
      micRafRef.current = requestAnimationFrame(listen);
    } catch {
      stopSoloMic();
    }
  };

  const stopBendMic = useCallback(() => {
    cancelAnimationFrame(bendRafRef.current);
    bendStreamRef.current?.getTracks().forEach(t => t.stop());
    bendStreamRef.current = null;
    try { bendSrcRef.current?.disconnect(); } catch { /* ignore */ }
    bendSrcRef.current = null;
    setBendMicOn(false);
  }, []);

  const toggleBendMic = async () => {
    if (bendMicOn) {
      stopBendMic();
      return;
    }
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      bendStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      bendSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setBendMicOn(true);

      let lastLockKey = '';

      const tick = () => {
        if (!bendStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (res.freq && res.rms > 0.02) {
          const step = bendTargetStepRef.current;
          const base = bendBaseMidiRef.current;
          const targetCents = step * 100;
          const midiFloat = 69 + 12 * Math.log2(res.freq / a4Ref.current);
          const centsFromBase = Math.round((midiFloat - base) * 100);
          setBendCentsDelta(centsFromBase);
          const isLock = Math.abs(centsFromBase - targetCents) <= 18;
          setBendLocked(isLock);
          const lockKey = `${base}-${step}`;
          if (isLock && lastLockKey !== lockKey) {
            lastLockKey = lockKey;
            onUpdateProfileRef.current(
              recordSkillAttempt(profileRef.current, 'solo', `bend-${step}`, true, 900, 15)
            );
          }
        }
        bendRafRef.current = requestAnimationFrame(tick);
      };
      bendRafRef.current = requestAnimationFrame(tick);
    } catch {
      stopBendMic();
    }
  };

  const playLickPreview = () => {
    lickTimersRef.current.forEach(id => window.clearTimeout(id));
    lickTimersRef.current = [];
    const eighthMs = (60_000 / Math.max(50, lickBpm)) / 2;
    activeLick.midis.forEach((m, i) => {
      const id = window.setTimeout(() => playSingleNote(m, 'guitar', 0.65, 0.24), i * eighthMs);
      lickTimersRef.current.push(id);
    });
  };

  useEffect(() => {
    return () => {
      stopJam();
      stopSoloMic();
      stopBendMic();
      lickTimersRef.current.forEach(id => window.clearTimeout(id));
    };
  }, [stopJam, stopSoloMic, stopBendMic]);

  const targetBendMidi = bendBaseMidi + bendTargetStep;
  const targetCents = bendTargetStep * 100;

  return (
    <div className="space-y-4">
      {/* 1. DYNAMIC CHORD-TONE TARGETING & CALL-AND-RESPONSE */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              1. Dynamic Chord-Tone Targeting &amp; Call-and-Response Jam
            </h2>
            <p className="text-xs text-slate-400">
              Highlighted fretboard chord tones shift live as each chord changes—aim for gold chord tones on strong beats
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Backing track"
              value={trackIdx}
              onChange={e => {
                stopJam();
                const next = Number(e.target.value);
                setTrackIdx(next);
                setJamBpm(BACKING_TRACKS[next].bpm);
                setBarIdx(0);
              }}
              className="rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              {BACKING_TRACKS.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.title}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={callResponseOn}
                onChange={e => setCallResponseOn(e.target.checked)}
                className="accent-cyan-400"
              />
              Call &amp; Response
            </label>
            <button
              onClick={playing ? stopJam : startJam}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                playing ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Stop Jam' : `Jam (${jamBpm} BPM)`}
            </button>
            <button
              onClick={toggleSoloMic}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                micOn ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
              }`}
            >
              {micOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {micOn ? 'Grading Mic ON' : 'Grade My Solo'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {track.chords.map((c, i) => (
              <span
                key={`${c.symbol}-${i}`}
                className={`px-3 py-1 rounded-xl font-mono text-xs border ${
                  i === barIdx && playing
                    ? 'border-amber-300 bg-amber-500/25 text-amber-100 font-bold'
                    : 'border-slate-800 bg-[#070c18] text-slate-400'
                }`}
              >
                {c.symbol}
              </span>
            ))}
          </div>
          {playing && (
            <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-200">
              {phaseLabel}
            </span>
          )}
        </div>

        <GuitarFretboardSVG
          positions={scalePositions}
          highlightChordPcs={activeChordPcs}
          maxFrets={15}
        />

        {micOn && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#070c18] border border-slate-800 px-3.5 py-2 text-xs font-mono">
            <span>
              Last Note:{' '}
              <strong
                className={
                  liveGrade?.tier === 'chord'
                    ? 'text-amber-300'
                    : liveGrade?.tier === 'scale'
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                }
              >
                {liveGrade ? `${liveGrade.note} (${liveGrade.tier.toUpperCase()})` : 'Play a note…'}
              </strong>
            </span>
            <div className="flex gap-3">
              <span className="text-amber-300">Chord Tones: {counts.chord}</span>
              <span className="text-emerald-300">In-Scale: {counts.scale}</span>
              <span className="text-rose-300">Outside: {counts.outside}</span>
            </div>
          </div>
        )}
      </div>

      {/* 2. BEND & VIBRATO PITCH ACCURACY TRAINER + 3. LICK SPEED LADDER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-4 space-y-3 border border-amber-500/25">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-400" />
                2. String Bend Pitch Accuracy Trainer
              </h2>
              <p className="text-xs text-slate-400">
                Bend from {SHARP_NOTES[mod12(bendBaseMidi)]} up to {SHARP_NOTES[mod12(targetBendMidi)]} (+{targetCents}¢) until the meter locks green
              </p>
            </div>
            <button
              onClick={toggleBendMic}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                bendMicOn ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
              }`}
            >
              {bendMicOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {bendMicOn ? 'Stop' : 'Start Bend Mic'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => setBendTargetStep(1)}
              className={`px-3 py-1 rounded-lg border cursor-pointer ${bendTargetStep === 1 ? 'nav-active' : 'border-slate-700 text-slate-300'}`}
            >
              Half-Step (+100¢)
            </button>
            <button
              onClick={() => setBendTargetStep(2)}
              className={`px-3 py-1 rounded-lg border cursor-pointer ${bendTargetStep === 2 ? 'nav-active' : 'border-slate-700 text-slate-300'}`}
            >
              Whole-Step (+200¢)
            </button>
            <button
              onClick={() => {
                playSingleNote(bendBaseMidi, 'guitar', 0.6, 0.22);
                window.setTimeout(() => playSingleNote(targetBendMidi, 'guitar', 0.9, 0.24), 450);
              }}
              className="px-3 py-1 rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3 h-3" /> Hear Target
            </button>
            <select
              aria-label="Base bend note"
              value={bendBaseMidi}
              onChange={e => setBendBaseMidi(Number(e.target.value))}
              className="rounded-lg bg-[#060a14] border border-slate-700 px-2 py-1 text-xs text-white"
            >
              <option value={62}>D4 (G str, 7th fret)</option>
              <option value={67}>G4 (B str, 8th fret)</option>
              <option value={69}>A4 (B str, 10th fret)</option>
              <option value={74}>D5 (e str, 10th fret)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">0¢ (Base)</span>
              <span className={bendLocked ? 'text-emerald-300 font-bold' : 'text-amber-200'}>
                {bendCentsDelta > 0 ? `+${bendCentsDelta}` : bendCentsDelta}¢ {bendLocked ? '• LOCKED!' : ''}
              </span>
              <span className="text-cyan-300">+{targetCents}¢ Target</span>
            </div>
            <div className="h-3 rounded-full bg-slate-800 overflow-hidden relative">
              <div
                className={`h-full transition-all ${bendLocked ? 'bg-emerald-400' : 'bg-gradient-to-r from-cyan-400 to-amber-400'}`}
                style={{ width: `${Math.max(0, Math.min(100, (bendCentsDelta / (targetCents + 40)) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/25">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-fuchsia-400" />
                3. Phrasing Lick Library &amp; +4 BPM Speed Ladder
              </h2>
              <p className="text-xs text-slate-400">{activeLick.focus}</p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-200">
              {lickBpm} BPM
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LICK_LIBRARY.map((l, i) => (
              <button
                key={l.id}
                onClick={() => {
                  setLickIdx(i);
                  setLickBpm(l.startBpm);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  i === lickIdx ? 'nav-active' : 'border-slate-800 bg-[#070c18] text-slate-300'
                }`}
              >
                {l.title}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {activeLick.midis.map((m, i) => (
              <span key={i} className="px-2 py-1 rounded-md bg-[#070c18] border border-fuchsia-500/30 text-fuchsia-200">
                {SHARP_NOTES[mod12(m)]}
                {Math.floor(m / 12) - 1}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={playLickPreview} className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer">
              Play Lick ({lickBpm} BPM)
            </button>
            <button
              onClick={() => {
                setLickBpm(b => Math.min(180, b + 4));
                onUpdateProfile(recordSkillAttempt(profile, 'solo', activeLick.id, true, 1000, 18));
              }}
              className="px-3.5 py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-xs font-semibold text-emerald-200 cursor-pointer"
            >
              Nailed It! Level Up +4 BPM (+18 XP)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
