import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Mic,
  MicOff,
  Play,
  Square,
  CheckCircle2,
  Sparkles,
  Trophy,
  Music,
  Headphones,
  Activity,
  BookOpen,
  Flame,
  Volume2,
  RotateCcw,
  Zap,
  Guitar,
} from 'lucide-react';
import { TIER_LABELS } from '../../academy/conservatoryCurriculum';
import {
  completeCurriculumLesson,
  CURRICULUM_LESSONS,
  CURRICULUM_PATHS,
  getPillarMastery,
  getRankInfo,
  loadAcademyProfile,
  pickAdaptiveItem,
  recordSkillAttempt,
  recordSongScore,
  RHYTHM_PATTERNS,
  scoreRhythmHits,
  THEORY_QUIZ_BANK,
  type AcademyPillar,
  type AcademyProfile,
  type CurriculumLesson,
} from '../../academy/masteryEngine';
import { detectChordFromSpectrum } from '../../audio/chromagram';
import { getAudioContext } from '../../audio/context';
import { triggerDrumPad } from '../../audio/drumMachine';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { GuitarChordSVG } from '../../components/GuitarChordSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useMidi, useStudio } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';
import { getChordData, getGuitarVoicings, parseChordSymbol } from '../../theory/chords';
import { freqToNoteInfo, mod12, SHARP_NOTES } from '../../theory/notes';
import { PUBLIC_DOMAIN_SONGBOOK } from '../../theory/publicDomainSongs';
import { BASS_NOTES, CHROMATIC_BASS_NOTES, CHROMATIC_TREBLE_NOTES, TREBLE_NOTES, type StaffNoteDef } from '../../academy/staffNotes';
import { GuitarSoloLab } from './GuitarSoloLab';
import { ProDrillsLab } from './ProDrillsLab';
import { RhythmStaffSVG } from './RhythmStaffSVG';
import { StaffSVG } from './StaffSVG';
import { VocalCoachLab } from './VocalCoachLab';

type AcademySubTab =
  | 'curriculum'
  | 'workout'
  | 'solo'
  | 'vocal'
  | 'waitmode'
  | 'sight'
  | 'rhythm'
  | 'ear'
  | 'dictation'
  | 'sprint'
  | 'theory';

const EAR_ITEMS: { id: string; label: string; kind: 'interval' | 'chord'; offsets: number[] }[] = [
  { id: 'm3', label: 'Minor 3rd', kind: 'interval', offsets: [0, 3] },
  { id: 'M3', label: 'Major 3rd', kind: 'interval', offsets: [0, 4] },
  { id: 'P4', label: 'Perfect 4th', kind: 'interval', offsets: [0, 5] },
  { id: 'TT', label: 'Tritone', kind: 'interval', offsets: [0, 6] },
  { id: 'P5', label: 'Perfect 5th', kind: 'interval', offsets: [0, 7] },
  { id: 'm6', label: 'Minor 6th', kind: 'interval', offsets: [0, 8] },
  { id: 'M6', label: 'Major 6th', kind: 'interval', offsets: [0, 9] },
  { id: 'Oct', label: 'Octave', kind: 'interval', offsets: [0, 12] },
  { id: 'Maj', label: 'Major Triad', kind: 'chord', offsets: [0, 4, 7] },
  { id: 'Min', label: 'Minor Triad', kind: 'chord', offsets: [0, 3, 7] },
  { id: 'maj7', label: 'Major 7th', kind: 'chord', offsets: [0, 4, 7, 11] },
  { id: 'm7', label: 'Minor 7th', kind: 'chord', offsets: [0, 3, 7, 10] },
  { id: 'dom7', label: 'Dominant 7th', kind: 'chord', offsets: [0, 4, 7, 10] },
  { id: 'm7b5', label: 'Half-Dim (m7b5)', kind: 'chord', offsets: [0, 3, 6, 10] },
];

const VOCAL_LANES: { id: string; label: string; targetMidis: number[] }[] = [
  { id: 'c-major-scale', label: 'C Major Scale (C4–C5)', targetMidis: [60, 62, 64, 65, 67, 69, 71, 72] },
  { id: 'a-minor-pent', label: 'A Minor Pentatonic (A3–A4)', targetMidis: [57, 60, 62, 64, 67, 69] },
  { id: 'triad-arp', label: 'Major Triad Arpeggio (C4–E4–G4–C5)', targetMidis: [60, 64, 67, 72] },
  { id: 'sustain-a4', label: 'Sustained Pitch Hold (A4 • 440 Hz)', targetMidis: [69] },
];

function extractSongChords(content: string): string[] {
  const matches = [...content.matchAll(/\[([^\]]+)\]/g)];
  const chords: string[] = [];
  for (const m of matches) {
    const token = m[1].trim();
    if (parseChordSymbol(token)) chords.push(token);
  }
  return chords.slice(0, 24);
}

export const AcademyView: React.FC = () => {
  const { store, instrument, a4Hz, setActiveTab } = useStudio();
  const { lastMidiEvent } = useMidi();

  const [subTab, setSubTab] = useState<AcademySubTab>('curriculum');
  const [activeLesson, setActiveLesson] = useState<CurriculumLesson | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<CurriculumLesson['pathId']>('guitar');
  const [selectedTier, setSelectedTier] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6>(0);
  const [profile, setProfile] = useState<AcademyProfile>(() => loadAcademyProfile());
  const [banner, setBanner] = useState<string | null>(null);

  useSyncRefresh(() => {
    setProfile(loadAcademyProfile());
  });

  const rank = useMemo(() => getRankInfo(profile.xp), [profile.xp]);
  const dailyPct = Math.min(100, Math.round((profile.dailyXp / Math.max(1, profile.dailyGoalXp)) * 100));

  const verifyActiveLesson = useCallback(
    (reason: string) => {
      if (!activeLesson) return;
      setProfile(prev => completeCurriculumLesson(prev, activeLesson.id, activeLesson.xpReward, true));
      setBanner(`Verified! "${activeLesson.title}" passed (${reason}) +${activeLesson.xpReward} XP`);
    },
    [activeLesson]
  );

  // ---------- 1. WAIT-MODE LIVE SONG COACH ----------
  const allSongs = useMemo(() => [...store.songs, ...PUBLIC_DOMAIN_SONGBOOK], [store.songs]);
  const [selectedSongId, setSelectedSongId] = useState<string>(() => PUBLIC_DOMAIN_SONGBOOK[0]?.id ?? '');
  const activeSong = useMemo(
    () => allSongs.find(s => s.id === selectedSongId) ?? allSongs[0],
    [allSongs, selectedSongId]
  );
  const usingLessonChords = Boolean(
    activeLesson?.targetTab === 'waitmode' && activeLesson.drillConfig?.chords?.length
  );
  const songChords = useMemo(() => {
    if (activeLesson?.targetTab === 'waitmode' && activeLesson.drillConfig?.chords?.length) {
      return activeLesson.drillConfig.chords;
    }
    const extracted = activeSong ? extractSongChords(activeSong.content) : [];
    return extracted.length >= 4 ? extracted : ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'];
  }, [activeLesson, activeSong]);

  const [waitIdx, setWaitIdx] = useState(0);
  const [waitCombo, setWaitCombo] = useState(0);
  const [waitHits, setWaitHits] = useState(0);
  const [waitMicOn, setWaitMicOn] = useState(false);
  const [waitHeard, setWaitHeard] = useState<string>('—');
  const waitStreamRef = useRef<MediaStream | null>(null);
  const waitSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const waitRafRef = useRef<number>(0);
  const waitLastMatchTsRef = useRef<number>(0);
  const waitIdxRef = useRef(0);
  waitIdxRef.current = waitIdx;

  const targetChordSym = songChords[waitIdx] ?? songChords[0];
  const targetParsed = useMemo(() => parseChordSymbol(targetChordSym), [targetChordSym]);
  const targetChordData = useMemo(
    () => (targetParsed ? getChordData(targetParsed.rootPc, targetParsed.qualityId, false) : null),
    [targetParsed]
  );
  const targetVoicing = useMemo(() => {
    if (!targetParsed) return null;
    return getGuitarVoicings(targetParsed.rootPc, targetParsed.qualityId)[0] ?? null;
  }, [targetParsed]);

  const stopWaitMic = useCallback(() => {
    cancelAnimationFrame(waitRafRef.current);
    waitStreamRef.current?.getTracks().forEach(t => t.stop());
    waitStreamRef.current = null;
    try {
      waitSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    waitSrcRef.current = null;
    setWaitMicOn(false);
  }, []);

  const advanceWaitChord = useCallback(
    (wasCorrect: boolean) => {
      const nextHits = waitHits + (wasCorrect ? 1 : 0);
      const nextCombo = wasCorrect ? waitCombo + 1 : 0;
      setWaitHits(nextHits);
      setWaitCombo(nextCombo);
      setProfile(prev => recordSkillAttempt(prev, 'songs', targetChordSym, wasCorrect, 1000, 12));

      if (waitIdxRef.current + 1 >= songChords.length) {
        const acc = Math.round((nextHits / songChords.length) * 100);
        if (activeSong && !usingLessonChords) {
          setProfile(prev => recordSongScore(prev, activeSong.id, acc, nextCombo));
        }
        if (
          activeLesson &&
          activeLesson.targetTab === 'waitmode' &&
          acc >= (activeLesson.drillConfig?.requiredAccuracyPct ?? 85)
        ) {
          verifyActiveLesson(`${acc}% accuracy, max combo ${nextCombo}x`);
        } else {
          setBanner(
            `Completed "${usingLessonChords && activeLesson ? activeLesson.title : (activeSong?.title ?? 'Song')}" in Wait-Mode! Accuracy: ${acc}% • Max Combo: ${nextCombo}x`
          );
        }
        setWaitIdx(0);
        setWaitHits(0);
        setWaitCombo(0);
      } else {
        setWaitIdx(i => i + 1);
      }
    },
    [activeLesson, activeSong, songChords.length, targetChordSym, usingLessonChords, verifyActiveLesson, waitCombo, waitHits]
  );

  const a4Ref = useRef(a4Hz);
  a4Ref.current = a4Hz;
  const songChordsRef = useRef(songChords);
  songChordsRef.current = songChords;
  const advanceWaitRef = useRef(advanceWaitChord);
  advanceWaitRef.current = advanceWaitChord;

  const toggleWaitMic = async () => {
    if (waitMicOn) {
      stopWaitMic();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      waitStreamRef.current = stream;
      const ctx = getAudioContext();
      await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      waitSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      setWaitMicOn(true);

      const tick = () => {
        if (!waitStreamRef.current) return;
        analyser.getByteFrequencyData(bins);
        const a4 = a4Ref.current;
      const match = detectChordFromSpectrum(bins, ctx.sampleRate, a4, false);
        if (match && match.confidence > 0.55) {
          setWaitHeard(match.symbol);
          const now = performance.now();
          const curSym = songChordsRef.current[waitIdxRef.current];
          const curParsed = curSym ? parseChordSymbol(curSym) : null;
          if (
            curParsed &&
            match.rootPc === curParsed.rootPc &&
            match.qualityId === curParsed.qualityId &&
            now - waitLastMatchTsRef.current > 750
          ) {
            waitLastMatchTsRef.current = now;
            advanceWaitRef.current(true);
          }
        }
        waitRafRef.current = requestAnimationFrame(tick);
      };
      waitRafRef.current = requestAnimationFrame(tick);
    } catch {
      setBanner('Microphone permission denied for Wait-Mode listening.');
      stopWaitMic();
    }
  };

  // ---------- 2. STAFF SIGHT-READING COACH ----------
  const [clefMode, setClefMode] = useState<'treble' | 'bass' | 'grand'>('treble');
  const [chromaticSight, setChromaticSight] = useState(false);
  const sightPool = useMemo<StaffNoteDef[]>(() => {
    const treble = chromaticSight ? CHROMATIC_TREBLE_NOTES : TREBLE_NOTES;
    const bass = chromaticSight ? CHROMATIC_BASS_NOTES : BASS_NOTES;
    return clefMode === 'treble' ? treble : clefMode === 'bass' ? bass : [...treble, ...bass];
  }, [clefMode, chromaticSight]);
  const [sightNote, setSightNote] = useState<StaffNoteDef>(() => TREBLE_NOTES[2]);
  const [sightStatus, setSightStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [sightStreak, setSightStreak] = useState(0);
  const [sightMicOn, setSightMicOn] = useState(false);
  const [sightStartTs, setSightStartTs] = useState(() => performance.now());
  const sightStreamRef = useRef<MediaStream | null>(null);
  const sightSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const sightRafRef = useRef<number>(0);
  const timeoutIdsRef = useRef<Set<number>>(new Set());

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeoutIdsRef.current.delete(id);
      fn();
    }, ms);
    timeoutIdsRef.current.add(id);
    return id;
  }, []);

  const nextSightNote = useCallback(
    (prof: AcademyProfile, excludeId?: string) => {
      const picked = pickAdaptiveItem(sightPool, prof, 'sight', excludeId);
      setSightNote(picked);
      setSightStatus('idle');
      setSightStartTs(performance.now());
    },
    [sightPool]
  );

  const checkSightPitchClass = useCallback(
    (pc: number) => {
      const targetPc = mod12(sightNote.midi);
      const ok = pc === targetPc;
      const latency = Math.round(performance.now() - sightStartTs);
      playSingleNote(sightNote.midi, instrument, 0.7, 0.22);
      setSightStatus(ok ? 'correct' : 'wrong');
      const nextStreak = ok ? sightStreak + 1 : 0;
      setSightStreak(nextStreak);
      setProfile(prev => {
        const updated = recordSkillAttempt(prev, 'sight', sightNote.id, ok, latency, 12);
        if (ok) {
          scheduleTimeout(() => nextSightNote(updated, sightNote.id), 420);
        }
        return updated;
      });
      if (
        ok &&
        activeLesson?.targetTab === 'sight' &&
        nextStreak >= (activeLesson.drillConfig?.requiredStreak ?? 8)
      ) {
        verifyActiveLesson(`${nextStreak}x Sight-Reading streak`);
      }
    },
    [activeLesson, instrument, nextSightNote, scheduleTimeout, sightNote, sightStartTs, sightStreak, verifyActiveLesson]
  );

  // Web MIDI triggers Sight-Reading when on sight tab
  useEffect(() => {
    if (subTab !== 'sight' || !lastMidiEvent || lastMidiEvent.type !== 'on') return;
    checkSightPitchClass(mod12(lastMidiEvent.midi));
  }, [lastMidiEvent, subTab, checkSightPitchClass]);

  const stopSightMic = useCallback(() => {
    cancelAnimationFrame(sightRafRef.current);
    sightStreamRef.current?.getTracks().forEach(t => t.stop());
    sightStreamRef.current = null;
    try {
      sightSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    sightSrcRef.current = null;
    setSightMicOn(false);
  }, []);

  const sightNoteRef = useRef(sightNote);
  sightNoteRef.current = sightNote;
  const checkSightRef = useRef(checkSightPitchClass);
  checkSightRef.current = checkSightPitchClass;

  const toggleSightMic = async () => {
    if (sightMicOn) {
      stopSightMic();
      return;
    }
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      sightStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      sightSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setSightMicOn(true);
      let lastHit = 0;

      const tick = () => {
        if (!sightStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (res.freq && res.rms > 0.025 && performance.now() - lastHit > 650) {
          const info = freqToNoteInfo(res.freq, a4Ref.current, false);
          if (Math.abs(info.cents) < 35 && mod12(info.midi) === mod12(sightNoteRef.current.midi)) {
            lastHit = performance.now();
            checkSightRef.current(mod12(info.midi));
          }
        }
        sightRafRef.current = requestAnimationFrame(tick);
      };
      sightRafRef.current = requestAnimationFrame(tick);
    } catch {
      setBanner('Microphone permission denied for Sight-Reading.');
      stopSightMic();
    }
  };

  // ---------- 3. RHYTHM SIGHT-READING & CLAP COACH ----------
  const [rhythmIdx, setRhythmIdx] = useState(0);
  const activeRhythm = RHYTHM_PATTERNS[rhythmIdx] ?? RHYTHM_PATTERNS[0];
  const [rhythmRunning, setRhythmRunning] = useState(false);
  const [rhythmPhase, setRhythmPhase] = useState<'idle' | 'countin' | 'play'>('idle');
  const [rhythmCursorBeat, setRhythmCursorBeat] = useState<number | null>(null);
  const [tappedBeats, setTappedBeats] = useState<number[]>([]);
  const [rhythmResult, setRhythmResult] = useState<{ accuracyPct: number; meanOffsetMs: number; grade: string } | null>(null);
  const rhythmStartTsRef = useRef<number>(0);
  const rhythmRafRef = useRef<number>(0);
  const rhythmTimersRef = useRef<number[]>([]);
  const tappedBeatsRef = useRef<number[]>([]);

  const stopRhythmCoach = useCallback(() => {
    cancelAnimationFrame(rhythmRafRef.current);
    rhythmTimersRef.current.forEach(id => window.clearTimeout(id));
    rhythmTimersRef.current = [];
    setRhythmRunning(false);
    setRhythmPhase('idle');
    setRhythmCursorBeat(null);
  }, []);

  const recordRhythmTap = useCallback(() => {
    if (!rhythmRunning || rhythmPhase !== 'play') return;
    const totalBeats = activeRhythm.beatsPerBar ?? 4;
    const secPerBeat = 60 / activeRhythm.bpm;
    const elapsedSec = (performance.now() - rhythmStartTsRef.current) / 1000;
    const beatPos = elapsedSec / secPerBeat;
    if (beatPos >= -0.25 && beatPos <= totalBeats + 0.25) {
      triggerDrumPad('snare', 'acoustic', 0.75, false);
      const clamped = Math.max(0, Math.min(totalBeats, beatPos));
      tappedBeatsRef.current = [...tappedBeatsRef.current, clamped];
      setTappedBeats(tappedBeatsRef.current);
    }
  }, [activeRhythm.beatsPerBar, activeRhythm.bpm, rhythmPhase, rhythmRunning]);

  const startRhythmCoach = () => {
    stopRhythmCoach();
    tappedBeatsRef.current = [];
    setTappedBeats([]);
    setRhythmResult(null);
    setRhythmRunning(true);
    setRhythmPhase('countin');

    const totalBeats = activeRhythm.beatsPerBar ?? 4;
    const beatMs = (60 / activeRhythm.bpm) * 1000;
    // Count-in clicks matching pattern meter
    for (let i = 0; i < totalBeats; i++) {
      const id = window.setTimeout(() => {
        triggerDrumPad('closedHat', 'acoustic', i === 0 ? 0.9 : 0.6, i === 0);
      }, i * beatMs);
      rhythmTimersRef.current.push(id);
    }

    // Start performance bar
    const startId = window.setTimeout(() => {
      setRhythmPhase('play');
      rhythmStartTsRef.current = performance.now();
      for (let i = 0; i < totalBeats; i++) {
        const clickId = window.setTimeout(() => {
          triggerDrumPad('kick', 'acoustic', i === 0 ? 0.5 : 0.3, i === 0);
        }, i * beatMs);
        rhythmTimersRef.current.push(clickId);
      }

      const animate = () => {
        const elapsed = (performance.now() - rhythmStartTsRef.current) / beatMs;
        if (elapsed <= totalBeats + 0.15) {
          setRhythmCursorBeat(elapsed);
          rhythmRafRef.current = requestAnimationFrame(animate);
        } else {
          const scored = scoreRhythmHits(activeRhythm.hits, tappedBeatsRef.current, activeRhythm.bpm);
          setRhythmResult(scored);
          setProfile(prev =>
            recordSkillAttempt(prev, 'rhythm', activeRhythm.id, scored.accuracyPct >= 75, Math.abs(scored.meanOffsetMs), 25)
          );
          if (
            activeLesson &&
            activeLesson.targetTab === 'rhythm' &&
            scored.accuracyPct >= (activeLesson.drillConfig?.requiredAccuracyPct ?? 85)
          ) {
            verifyActiveLesson(`${scored.accuracyPct}%, grade ${scored.grade}`);
          }
          stopRhythmCoach();
        }
      };
      rhythmRafRef.current = requestAnimationFrame(animate);
    }, totalBeats * beatMs);
    rhythmTimersRef.current.push(startId);
  };

  useEffect(() => {
    if (subTab !== 'rhythm' || !rhythmRunning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        recordRhythmTap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subTab, rhythmRunning, recordRhythmTap]);

  // ---------- 4. VOCAL & INSTRUMENT PITCH-CONTOUR STUDIO ----------
  const [vocalLaneIdx, setVocalLaneIdx] = useState(0);
  const activeVocalLane = VOCAL_LANES[vocalLaneIdx] ?? VOCAL_LANES[0];
  const [vocalMicOn, setVocalMicOn] = useState(false);
  const [vocalNoteLabel, setVocalNoteLabel] = useState('—');
  const [vocalScore, setVocalScore] = useState(0);
  const vocalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vocalStreamRef = useRef<MediaStream | null>(null);
  const vocalSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const vocalRafRef = useRef<number>(0);

  const stopVocalMic = useCallback(() => {
    cancelAnimationFrame(vocalRafRef.current);
    vocalStreamRef.current?.getTracks().forEach(t => t.stop());
    vocalStreamRef.current = null;
    try {
      vocalSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    vocalSrcRef.current = null;
    setVocalMicOn(false);
  }, []);

  const vocalLaneRef = useRef(activeVocalLane);
  vocalLaneRef.current = activeVocalLane;

  const toggleVocalMic = async () => {
    if (vocalMicOn) {
      stopVocalMic();
      return;
    }
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      vocalStreamRef.current = stream;
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      vocalSrcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setVocalMicOn(true);

      const history: Array<{ midiFloat: number | null; inTune: boolean }> = [];
      let totalFrames = 0;
      let inTuneFrames = 0;

      const draw = () => {
        if (!vocalStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        const targets = vocalLaneRef.current.targetMidis;
        const minMidi = Math.min(...targets) - 3;
        const maxMidi = Math.max(...targets) + 3;

        if (res.freq && res.rms > 0.018) {
          const midiFloat = 69 + 12 * Math.log2(res.freq / a4Ref.current);
          const info = freqToNoteInfo(res.freq, a4Ref.current, false);
          const nearestTarget = targets.reduce((best, t) => (Math.abs(t - midiFloat) < Math.abs(best - midiFloat) ? t : best), targets[0]);
          const centsErr = Math.abs((midiFloat - nearestTarget) * 100);
          const inTune = centsErr <= 22;
          totalFrames++;
          if (inTune) inTuneFrames++;
          history.push({ midiFloat, inTune });
          if (totalFrames % 6 === 0) {
            setVocalNoteLabel(`${info.note}${info.octave} (${info.cents > 0 ? '+' : ''}${Math.round(info.cents)}¢)`);
            setVocalScore(Math.round((inTuneFrames / totalFrames) * 100));
          }
        } else {
          history.push({ midiFloat: null, inTune: false });
        }
        if (history.length > 220) history.shift();

        const canvas = vocalCanvasRef.current;
        if (canvas) {
          const c2 = canvas.getContext('2d');
          if (c2) {
            const w = canvas.width;
            const h = canvas.height;
            c2.fillStyle = '#040812';
            c2.fillRect(0, 0, w, h);

            // Target note lanes
            targets.forEach(tm => {
              const y = h - ((tm - minMidi) / Math.max(1, maxMidi - minMidi)) * h;
              c2.strokeStyle = 'rgba(34, 211, 238, 0.25)';
              c2.lineWidth = 1;
              c2.beginPath();
              c2.moveTo(0, y);
              c2.lineTo(w, y);
              c2.stroke();
              c2.fillStyle = '#64748b';
              c2.font = '10px monospace';
              c2.fillText(`${SHARP_NOTES[mod12(tm)]}${Math.floor(tm / 12) - 1}`, 6, y - 3);
            });

            // Scrolling pitch contour
            history.forEach((pt, idx) => {
              if (pt.midiFloat === null) return;
              const x = (idx / 220) * w;
              const y = h - ((pt.midiFloat - minMidi) / Math.max(1, maxMidi - minMidi)) * h;
              c2.fillStyle = pt.inTune ? '#34d399' : '#f472b6';
              c2.beginPath();
              c2.arc(x, Math.max(4, Math.min(h - 4, y)), 2.8, 0, Math.PI * 2);
              c2.fill();
            });
          }
        }
        vocalRafRef.current = requestAnimationFrame(draw);
      };
      vocalRafRef.current = requestAnimationFrame(draw);
    } catch {
      setBanner('Microphone permission denied for Vocal Pitch Studio.');
      stopVocalMic();
    }
  };

  // ---------- 5. ADAPTIVE SPACED-REPETITION EAR LAB ----------
  const [earTarget, setEarTarget] = useState(() => EAR_ITEMS[0]);
  const [earRoot, setEarRoot] = useState(60);
  const [earFeedback, setEarFeedback] = useState<string | null>(null);
  const [earStreak, setEarStreak] = useState(0);
  const [earStartTs, setEarStartTs] = useState(() => performance.now());

  const playEarPrompt = useCallback(
    (item = earTarget, root = earRoot) => {
      const notes = item.offsets.map(o => root + o);
      if (item.kind === 'interval') {
        playSingleNote(notes[0], instrument, 0.85, 0.24);
        scheduleTimeout(() => playSingleNote(notes[1], instrument, 0.95, 0.24), 480);
      } else {
        playChordAudio(notes, instrument, 1.5);
      }
    },
    [earRoot, earTarget, instrument, scheduleTimeout]
  );

  const nextEarDrill = useCallback(
    (prof: AcademyProfile, excludeId?: string) => {
      const picked = pickAdaptiveItem(EAR_ITEMS, prof, 'ear', excludeId);
      const nextRoot = 55 + Math.floor(Math.random() * 12);
      setEarTarget(picked);
      setEarRoot(nextRoot);
      setEarFeedback(null);
      setEarStartTs(performance.now());
      scheduleTimeout(() => playEarPrompt(picked, nextRoot), 120);
    },
    [playEarPrompt, scheduleTimeout]
  );

  const answerEar = (choiceId: string) => {
    const ok = choiceId === earTarget.id;
    const latency = Math.round(performance.now() - earStartTs);
    const nextStreak = ok ? earStreak + 1 : 0;
    setEarStreak(nextStreak);
    setEarFeedback(ok ? `Correct! That was ${earTarget.label}.` : `Not quite — that was ${earTarget.label}.`);
    setProfile(prev => {
      const updated = recordSkillAttempt(prev, 'ear', earTarget.id, ok, latency, 15);
      if (ok) scheduleTimeout(() => nextEarDrill(updated, earTarget.id), 700);
      return updated;
    });
    if (
      ok &&
      activeLesson?.targetTab === 'ear' &&
      nextStreak >= (activeLesson.drillConfig?.requiredStreak ?? 8)
    ) {
      verifyActiveLesson(`${nextStreak}x Ear streak`);
    }
  };

  // ---------- 6. INTERACTIVE THEORY QUIZZES ----------
  const [quizIdx, setQuizIdx] = useState(0);
  const activeQuiz = THEORY_QUIZ_BANK[quizIdx] ?? THEORY_QUIZ_BANK[0];
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);

  const answerQuiz = (optIdx: number) => {
    if (quizChoice !== null) return;
    setQuizChoice(optIdx);
    const ok = optIdx === activeQuiz.answerIndex;
    const nextStreak = ok ? quizStreak + 1 : 0;
    setQuizStreak(nextStreak);
    setProfile(prev => recordSkillAttempt(prev, 'theory', activeQuiz.id, ok, 2000, 20));
    if (ok && activeLesson?.targetTab === 'theory' && nextStreak >= 3) {
      verifyActiveLesson(`${nextStreak}x Theory streak`);
    }
  };

  // Global cleanup on unmount
  useEffect(() => {
    const timers = timeoutIdsRef.current;
    return () => {
      timers.forEach(id => window.clearTimeout(id));
      timers.clear();
      stopWaitMic();
      stopSightMic();
      stopRhythmCoach();
      stopVocalMic();
    };
  }, [stopWaitMic, stopSightMic, stopRhythmCoach, stopVocalMic]);

  const handleLaunchLesson = (lesson: CurriculumLesson) => {
    setActiveLesson(lesson);
    if (lesson.targetTab === 'kalimba') {
      setActiveTab('kalimba');
      return;
    }
    const cfg = lesson.drillConfig;
    if (lesson.targetTab === 'waitmode') {
      setWaitIdx(0);
      setWaitHits(0);
      setWaitCombo(0);
    }
    if (lesson.targetTab === 'sight') {
      const nextClef = cfg?.clef ?? clefMode;
      const nextChromatic = typeof cfg?.chromatic === 'boolean' ? cfg.chromatic : chromaticSight;
      setClefMode(nextClef);
      setChromaticSight(nextChromatic);
      const treble = nextChromatic ? CHROMATIC_TREBLE_NOTES : TREBLE_NOTES;
      const bass = nextChromatic ? CHROMATIC_BASS_NOTES : BASS_NOTES;
      const nextPool = nextClef === 'treble' ? treble : nextClef === 'bass' ? bass : [...treble, ...bass];
      setSightNote(nextPool[0]);
      setSightStatus('idle');
      setSightStreak(0);
    } else {
      if (cfg?.clef) setClefMode(cfg.clef);
      if (typeof cfg?.chromatic === 'boolean') setChromaticSight(cfg.chromatic);
    }
    if (lesson.targetTab === 'rhythm') {
      stopRhythmCoach();
      setRhythmResult(null);
      setTappedBeats([]);
      if (cfg?.rhythmPatternId) {
        const idx = RHYTHM_PATTERNS.findIndex(p => p.id === cfg.rhythmPatternId);
        if (idx >= 0) setRhythmIdx(idx);
      }
    }
    if (lesson.targetTab === 'ear') setEarStreak(0);
    if (lesson.targetTab === 'theory') setQuizStreak(0);
    setSubTab(lesson.targetTab);
    setBanner(`Active Lesson: "${lesson.title}" — hit the benchmark to earn a Verified badge (+${lesson.xpReward} XP)`);
  };

  const pillars: { id: AcademyPillar; label: string; tab: AcademySubTab }[] = [
    { id: 'solo', label: 'Guitar Soloing', tab: 'solo' },
    { id: 'vocal', label: 'Vocal Coach', tab: 'vocal' },
    { id: 'songs', label: 'Wait-Mode Songs', tab: 'waitmode' },
    { id: 'sight', label: 'Sight-Reading', tab: 'sight' },
    { id: 'rhythm', label: 'Rhythm Reading', tab: 'rhythm' },
    { id: 'ear', label: 'Adaptive Ear', tab: 'ear' },
    { id: 'dictation', label: 'Dictation', tab: 'dictation' },
    { id: 'theory', label: 'Theory Quizzes', tab: 'theory' },
  ];

  return (
    <div className="space-y-4">
      {/* Academy Header & Rank Bar */}
      <div className="glass rounded-2xl p-4 border border-cyan-500/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-cyan-400" />
              SONIC.OS Music Academy
            </h1>
            <p className="text-xs text-slate-400">
              World-class offline music training: live mic Wait-Mode songs, staff sight-reading, rhythm reading, pitch contour, adaptive ear &amp; theory quizzes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl border border-amber-400/40 bg-amber-500/15 text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              Lv.{rank.level} {rank.title}
            </span>
            <span className="px-3 py-1 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-xs font-mono text-cyan-200">
              {profile.xp} XP
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Rank Progress ({rank.title})</span>
              <span className="font-mono text-cyan-300">{rank.progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: `${rank.progressPct}%` }} />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span className="flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" /> Daily Academy Goal
              </span>
              <span className="font-mono text-emerald-300">
                {profile.dailyXp} / {profile.dailyGoalXp} XP ({dailyPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ width: `${dailyPct}%` }} />
            </div>
          </div>
        </div>

        {/* Academy Sub-Navigation */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            { id: 'curriculum' as const, label: 'Curriculum', icon: Sparkles },
            { id: 'workout' as const, label: '10-Min Workout', icon: Flame },
            { id: 'solo' as const, label: 'Guitar Solo Lab', icon: Guitar },
            { id: 'vocal' as const, label: 'Vocal Coach', icon: Mic },
            { id: 'waitmode' as const, label: 'Wait-Mode Songs', icon: Music },
            { id: 'sight' as const, label: 'Sight-Reading', icon: BookOpen },
            { id: 'rhythm' as const, label: 'Rhythm Coach', icon: Activity },
            { id: 'ear' as const, label: 'Adaptive Ear', icon: Headphones },
            { id: 'dictation' as const, label: 'Dictation', icon: Volume2 },
            { id: 'sprint' as const, label: '60s Sprint', icon: Zap },
            { id: 'theory' as const, label: 'Theory Quiz', icon: GraduationCap },
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition ${
                  subTab === tab.id
                    ? 'nav-active'
                    : 'border-slate-800 bg-[#070c18] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {banner && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{banner}</span>
          <button onClick={() => setBanner(null)} className="text-[11px] text-emerald-300 hover:text-white cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {activeLesson && (activeLesson.tier ?? 1) >= 5 && subTab !== 'curriculum' && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
          <div>
            <span className="font-bold text-amber-300">Tier {activeLesson.tier} Artistry Check:</span>{' '}
            Record a 15s take &amp; verify (1) clean tone, (2) clear soft-to-loud dynamic contrast, (3) zero wrist/throat tension.
          </div>
          <button
            onClick={() => verifyActiveLesson(`Tier ${activeLesson.tier} Artistry Capstone`)}
            className="px-3 py-1 rounded-lg border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 font-semibold text-amber-200 cursor-pointer"
          >
            Sign Off Capstone
          </button>
        </div>
      )}

      {/* TAB 1: CURRICULUM & MASTERY HEATMAP */}
      {subTab === 'curriculum' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {pillars.map(p => {
              const m = getPillarMastery(profile, p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => setSubTab(p.tab)}
                  className="glass rounded-xl p-3 text-left border border-slate-800 hover:border-cyan-400/50 transition cursor-pointer space-y-1"
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">{p.label}</div>
                  <div className="text-lg font-mono font-bold text-white">{m.pct}%</div>
                  <div className="text-[10px] text-cyan-300">{m.attempts} drills logged</div>
                </button>
              );
            })}
          </div>

          {/* Berklee-Style 6-Path × 6-Tier Conservatory Selector (144 Total Lessons) */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {CURRICULUM_PATHS.map(path => {
                const pathLessons = CURRICULUM_LESSONS.filter(l => l.pathId === path.id);
                const doneCount = pathLessons.filter(l => profile.completedLessonIds.includes(l.id)).length;
                const active = selectedPathId === path.id;
                return (
                  <button
                    key={path.id}
                    type="button"
                    onClick={() => {
                      setSelectedPathId(path.id);
                      setSelectedTier(0);
                    }}
                    className={`rounded-xl p-3 text-left border transition cursor-pointer ${
                      active
                        ? 'pill-active'
                        : 'glass border-slate-800 hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="text-xs font-bold text-white truncate">
                      {path.title.replace(' Path', '').replace(' Mastery', '')}
                    </div>
                    <div className="text-[10px] font-mono text-cyan-300 mt-0.5">
                      {doneCount}/{pathLessons.length} Lessons
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {([0, 1, 2, 3, 4, 5, 6] as const).map(tier => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                    selectedTier === tier
                      ? 'pill-active'
                      : 'border-slate-800 bg-black/40 text-slate-300 hover:border-cyan-400/40'
                  }`}
                >
                  {tier === 0 ? 'All 6 Tiers (24)' : TIER_LABELS[tier]}
                </button>
              ))}
            </div>

            {(() => {
              const activePath =
                CURRICULUM_PATHS.find(p => p.id === selectedPathId) ?? CURRICULUM_PATHS[0];
              const pathLessons = CURRICULUM_LESSONS.filter(
                l => l.pathId === activePath.id && (selectedTier === 0 || l.tier === selectedTier)
              );
              const tiersToShow = (selectedTier === 0 ? [1, 2, 3, 4, 5, 6] : [selectedTier]) as Array<
                1 | 2 | 3 | 4 | 5 | 6
              >;

              return (
                <div className={`glass rounded-2xl p-4 sm:p-5 space-y-5 border ${activePath.accent}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div>
                      <h2 className="text-base font-bold text-white">{activePath.title}</h2>
                      <p className="text-xs text-slate-400">{activePath.subtitle}</p>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 rounded-full bg-black/50 border border-white/15 text-cyan-300">
                      {CURRICULUM_LESSONS.filter(
                        l => l.pathId === activePath.id && profile.completedLessonIds.includes(l.id)
                      ).length}
                      /24 Completed • Zero to Virtuoso
                    </span>
                  </div>

                  {tiersToShow.map(tierNum => {
                    const tierLessons = pathLessons.filter(l => (l.tier ?? 1) === tierNum);
                    if (tierLessons.length === 0) return null;
                    return (
                      <div key={tierNum} className="space-y-2.5">
                        <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-cyan-300">
                          {TIER_LABELS[tierNum]}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {tierLessons.map((lesson, idx) => {
                            const done = profile.completedLessonIds.includes(lesson.id);
                            const isVerified = (profile.verifiedLessonIds ?? []).includes(lesson.id);
                            const moduleNum = String((tierNum - 1) * 4 + idx + 1).padStart(2, '0');
                            return (
                              <div
                                key={lesson.id}
                                className="rounded-xl bg-[#070c18] border border-slate-800 p-3.5 flex items-start justify-between gap-3"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 shrink-0">
                                      M{moduleNum}
                                    </span>
                                    {done && (
                                      <span
                                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded border shrink-0 flex items-center gap-0.5 ${
                                          isVerified
                                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                                            : 'border-slate-600 bg-slate-800/70 text-slate-300'
                                        }`}
                                      >
                                        <CheckCircle2 className="w-2.5 h-2.5" />
                                        {isVerified ? 'Verified' : 'Self-Checked'}
                                      </span>
                                    )}
                                    <span className="text-xs font-bold text-white leading-snug">{lesson.title}</span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 leading-snug">{lesson.description}</p>
                                  <div className="text-[10px] font-mono text-cyan-300">
                                    {lesson.level} • {lesson.durationMin}m • +{lesson.xpReward} XP
                                  </div>
                                  {lesson.keyPoints && lesson.keyPoints.length > 0 && (
                                    <details className="pt-1 text-[11px] text-slate-300">
                                      <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200 font-semibold">
                                        Syllabus, Drills &amp; Benchmark
                                      </summary>
                                      <div className="mt-1.5 space-y-1 pl-2 border-l border-cyan-500/30">
                                        {lesson.keyPoints.map((kp, i) => (
                                          <div key={i}>• {kp}</div>
                                        ))}
                                        {lesson.practiceSteps?.map((st, i) => (
                                          <div key={i} className="text-emerald-300">
                                            → {st}
                                          </div>
                                        ))}
                                      </div>
                                    </details>
                                  )}
                                </div>
                                <div className="flex flex-col gap-1.5 shrink-0">
                                  <button
                                    onClick={() => handleLaunchLesson(lesson)}
                                    className="btn-neon px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                                  >
                                    Start
                                  </button>
                                  {!done && (
                                    <button
                                      onClick={() =>
                                        setProfile(prev =>
                                          completeCurriculumLesson(prev, lesson.id, lesson.xpReward, false)
                                        )
                                      }
                                      className="px-2 py-1 rounded-lg border border-slate-700 text-[10px] text-slate-300 hover:text-emerald-300 cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE MIC WAIT-MODE SONG COACH */}
      {subTab === 'waitmode' && (
        <div className="glass rounded-2xl p-4 space-y-4 border border-cyan-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Live Mic &amp; Tap Wait-Mode Song Coach</h2>
              <p className="text-xs text-slate-400">
                The progression waits until you strum or play the highlighted chord into your mic (or tap Verify for silent practice)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {usingLessonChords && activeLesson && (
                <span className="px-2.5 py-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-[10px] font-mono text-cyan-200">
                  Lesson Drill: {activeLesson.title}
                </span>
              )}
              <select
                aria-label="Select song"
                value={selectedSongId}
                onChange={e => {
                  if (activeLesson?.targetTab === 'waitmode') setActiveLesson(null);
                  setSelectedSongId(e.target.value);
                  setWaitIdx(0);
                  setWaitHits(0);
                  setWaitCombo(0);
                }}
                className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white max-w-[220px]"
              >
                {allSongs.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.key})
                  </option>
                ))}
              </select>
              <button
                onClick={toggleWaitMic}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                  waitMicOn ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
                }`}
              >
                {waitMicOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {waitMicOn ? `Listening (${waitHeard})` : 'Enable Mic Wait-Mode'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {songChords.map((sym, idx) => (
              <span
                key={`${sym}-${idx}`}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs border ${
                  idx === waitIdx
                    ? 'border-cyan-300 bg-cyan-500/25 text-white font-bold scale-105'
                    : idx < waitIdx
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-800 bg-[#070c18] text-slate-400'
                }`}
              >
                {sym}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="rounded-2xl bg-[#060a14] border border-slate-800 p-4 flex flex-col items-center justify-center gap-2">
              <div className="text-xs uppercase tracking-widest text-cyan-300">Play This Chord</div>
              <div className="text-3xl font-black font-mono text-white">{targetChordSym}</div>
              {instrument === 'guitar' && targetVoicing && targetParsed ? (
                <GuitarChordSVG voicing={targetVoicing} rootPc={targetParsed.rootPc} />
              ) : targetChordData ? (
                <PianoKeyboardSVG
                  activeMidiNotes={targetChordData.midiNotes}
                  rootPc={targetChordData.rootPc}
                  startMidi={48}
                  endMidi={72}
                />
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400">Progress</div>
                  <div className="font-mono text-sm font-bold text-white">
                    {waitIdx + 1}/{songChords.length}
                  </div>
                </div>
                <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400">Combo</div>
                  <div className="font-mono text-sm font-bold text-amber-300">{waitCombo}x</div>
                </div>
                <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400">Mic Heard</div>
                  <div className="font-mono text-sm font-bold text-cyan-300">{waitHeard}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    if (targetChordData) playChordAudio(targetChordData.midiNotes, instrument, 1.5);
                  }}
                  className="flex-1 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-xs font-semibold text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Hear Reference
                </button>
                <button
                  onClick={() => {
                    if (targetChordData) playChordAudio(targetChordData.midiNotes, instrument, 1.1);
                    advanceWaitChord(true);
                  }}
                  className="flex-1 btn-neon py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Verify &amp; Next →
                </button>
                <button
                  onClick={() => {
                    setWaitIdx(0);
                    setWaitHits(0);
                    setWaitCombo(0);
                  }}
                  className="p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  title="Restart song"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE STAFF SIGHT-READING */}
      {subTab === 'sight' && (
        <div className="glass rounded-2xl p-4 space-y-4 border border-fuchsia-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Grand Staff Sight-Reading Coach (Spaced Repetition)</h2>
              <p className="text-xs text-slate-400">
                Play the shown note on your MIDI keyboard, via live microphone, or tap the note name below
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['treble', 'bass', 'grand'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => {
                    setClefMode(mode);
                    const treble = chromaticSight ? CHROMATIC_TREBLE_NOTES : TREBLE_NOTES;
                    const bass = chromaticSight ? CHROMATIC_BASS_NOTES : BASS_NOTES;
                    const nextPool = mode === 'treble' ? treble : mode === 'bass' ? bass : [...treble, ...bass];
                    setSightNote(nextPool[0]);
                    setSightStatus('idle');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    clefMode === mode ? 'nav-active' : 'border-slate-700 text-slate-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
              <button
                onClick={() => {
                  const next = !chromaticSight;
                  setChromaticSight(next);
                  const treble = next ? CHROMATIC_TREBLE_NOTES : TREBLE_NOTES;
                  const bass = next ? CHROMATIC_BASS_NOTES : BASS_NOTES;
                  const nextPool = clefMode === 'treble' ? treble : clefMode === 'bass' ? bass : [...treble, ...bass];
                  setSightNote(nextPool[0]);
                  setSightStatus('idle');
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                  chromaticSight
                    ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {chromaticSight ? 'Chromatic (#/b)' : 'Natural Only'}
              </button>
              <button
                onClick={toggleSightMic}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                  sightMicOn ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
                }`}
              >
                {sightMicOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {sightMicOn ? 'Stop Mic' : 'Mic Input'}
              </button>
            </div>
          </div>

          <StaffSVG note={sightNote} status={sightStatus} showHint={sightStatus !== 'idle'} />

          <div className="flex items-center justify-center gap-4 text-xs font-mono">
            <span className="text-cyan-300">Streak: {sightStreak}x</span>
            <button
              onClick={() => playSingleNote(sightNote.midi, instrument, 0.9, 0.25)}
              className="text-fuchsia-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Hear Note
            </button>
          </div>

          <div
            className={
              chromaticSight
                ? 'grid grid-cols-6 sm:grid-cols-12 gap-1.5 max-w-2xl mx-auto'
                : 'grid grid-cols-7 gap-2 max-w-md mx-auto'
            }
          >
            {(chromaticSight
              ? SHARP_NOTES.map((label, pc) => ({ label, pc }))
              : [
                  { label: 'C', pc: 0 },
                  { label: 'D', pc: 2 },
                  { label: 'E', pc: 4 },
                  { label: 'F', pc: 5 },
                  { label: 'G', pc: 7 },
                  { label: 'A', pc: 9 },
                  { label: 'B', pc: 11 },
                ]
            ).map(btn => (
              <button
                key={btn.label}
                onClick={() => checkSightPitchClass(btn.pc)}
                className="py-3 rounded-xl border border-slate-700 bg-[#070c18] hover:border-cyan-400 text-sm font-bold font-mono text-white cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: RHYTHM SIGHT-READING & CLAP COACH */}
      {subTab === 'rhythm' && (
        <div className="glass rounded-2xl p-4 space-y-4 border border-fuchsia-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Rhythm Sight-Reading &amp; Pocket Coach</h2>
              <p className="text-xs text-slate-400">
                Listen to the {activeRhythm.beatsPerBar ?? 4}-beat count-in, then tap the pad or Spacebar in sync with the written rhythm
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Rhythm pattern"
                value={rhythmIdx}
                onChange={e => {
                  stopRhythmCoach();
                  setRhythmIdx(Number(e.target.value));
                  setRhythmResult(null);
                  setTappedBeats([]);
                }}
                className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              >
                {RHYTHM_PATTERNS.map((p, i) => (
                  <option key={p.id} value={i}>
                    {p.title} ({p.level} • {p.bpm} BPM)
                  </option>
                ))}
              </select>
              <button
                onClick={rhythmRunning ? stopRhythmCoach : startRhythmCoach}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                  rhythmRunning ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
                }`}
              >
                {rhythmRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {rhythmRunning ? (rhythmPhase === 'countin' ? 'Count-In…' : 'Stop') : `Start ${activeRhythm.beatsPerBar ?? 4}-Beat Count-In`}
              </button>
            </div>
          </div>

          <RhythmStaffSVG pattern={activeRhythm} activeBeat={rhythmCursorBeat} tappedBeats={tappedBeats} />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              onPointerDown={e => {
                e.preventDefault();
                recordRhythmTap();
              }}
              disabled={!rhythmRunning || rhythmPhase !== 'play'}
              className="w-full sm:w-64 py-5 rounded-2xl border-2 border-cyan-400/60 bg-cyan-500/15 active:bg-cyan-400/35 text-sm font-black tracking-wider text-cyan-100 cursor-pointer disabled:opacity-40"
            >
              TAP / SPACEBAR
            </button>

            {rhythmResult && (
              <div className="flex-1 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-emerald-200">
                    Accuracy: {rhythmResult.accuracyPct}% • Mean Offset:{' '}
                    {rhythmResult.meanOffsetMs > 0 ? `+${rhythmResult.meanOffsetMs}` : rhythmResult.meanOffsetMs} ms
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {rhythmResult.meanOffsetMs < -15
                      ? 'Slightly rushing — relax into the back of the beat.'
                      : rhythmResult.meanOffsetMs > 15
                        ? 'Slightly dragging — anticipate the subdivision.'
                        : 'Locked dead-center in the pocket!'}
                  </div>
                </div>
                <span className="text-2xl font-black font-mono text-amber-300 px-2">{rhythmResult.grade}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: GUITAR SOLOING & IMPROVISATION LAB */}
      {subTab === 'solo' && (
        <GuitarSoloLab profile={profile} onUpdateProfile={setProfile} />
      )}

      {/* TAB: FULL VOCAL COACH & SINGING ACADEMY */}
      {subTab === 'vocal' && (
        <div className="space-y-4">
          <VocalCoachLab profile={profile} onUpdateProfile={setProfile} />
          <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Vocal &amp; Melodic Pitch-Contour Studio</h2>
              <p className="text-xs text-slate-400">
                Sing or play along with the target note lanes—emerald dots mean you are within ±22 cents of target pitch
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pitch contour drill"
                value={vocalLaneIdx}
                onChange={e => setVocalLaneIdx(Number(e.target.value))}
                className="rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              >
                {VOCAL_LANES.map((lane, i) => (
                  <option key={lane.id} value={i}>
                    {lane.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  activeVocalLane.targetMidis.forEach((m, i) => {
                    scheduleTimeout(() => playSingleNote(m, instrument, 0.55, 0.2), i * 380);
                  });
                }}
                className="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-xs text-cyan-200 cursor-pointer"
              >
                Play Guide
              </button>
              <button
                onClick={toggleVocalMic}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                  vocalMicOn ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
                }`}
              >
                {vocalMicOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {vocalMicOn ? 'Stop Mic' : 'Start Pitch Trace'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-cyan-300">Live Pitch: {vocalNoteLabel}</span>
            <span className="text-emerald-300">Intonation Accuracy: {vocalScore}%</span>
          </div>

          <canvas
            ref={vocalCanvasRef}
            width={680}
            height={190}
            className="w-full rounded-xl border border-emerald-500/30 bg-[#040812]"
          />
          </div>
        </div>
      )}

      {/* TAB: DICTATION, 10-MIN DAILY WORKOUT, AND 60s FLUENCY SPRINT */}
      {(subTab === 'dictation' || subTab === 'workout' || subTab === 'sprint') && (
        <ProDrillsLab
          mode={subTab}
          profile={profile}
          onUpdateProfile={setProfile}
          onNavigateSubTab={next => setSubTab(next)}
        />
      )}

      {/* TAB 6: ADAPTIVE SPACED-REPETITION EAR LAB */}
      {subTab === 'ear' && (
        <div className="glass rounded-2xl p-4 space-y-4 border border-emerald-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Adaptive Spaced-Repetition Ear Lab</h2>
              <p className="text-xs text-slate-400">
                Automatically drills your weakest intervals and 7th chord qualities based on your live mastery heatmap
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => playEarPrompt()}
                className="btn-neon px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Play Sound
              </button>
              <button
                onClick={() => nextEarDrill(profile, earTarget.id)}
                className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Skip →
              </button>
            </div>
          </div>

          {earFeedback && (
            <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-100">
              {earFeedback}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {EAR_ITEMS.map(item => {
              const stat = profile.skillStats[`ear:${item.id}`];
              const acc = stat && stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : null;
              const heatBorder =
                acc === null
                  ? 'border-slate-800'
                  : acc >= 80
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : acc >= 50
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : 'border-rose-500/50 bg-rose-500/10';
              return (
                <button
                  key={item.id}
                  onClick={() => answerEar(item.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer hover:border-cyan-400 transition bg-[#070c18] ${heatBorder}`}
                >
                  <div className="text-xs font-bold text-white">{item.label}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    {acc !== null ? `${acc}% (${stat.attempts})` : 'New'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: INTERACTIVE THEORY QUIZZES */}
      {subTab === 'theory' && (
        <div className="glass rounded-2xl p-4 space-y-4 border border-amber-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
                {activeQuiz.topic} • Question {quizIdx + 1} / {THEORY_QUIZ_BANK.length}
              </span>
              <h2 className="text-base font-bold text-white mt-0.5">{activeQuiz.prompt}</h2>
            </div>
            {activeQuiz.audioMidi && (
              <button
                onClick={() => playChordAudio(activeQuiz.audioMidi!, instrument, 1.4)}
                className="px-3 py-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 text-xs font-semibold text-amber-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Hear Audio Hint
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeQuiz.options.map((opt, idx) => {
              const chosen = quizChoice === idx;
              const isCorrect = idx === activeQuiz.answerIndex;
              let cls = 'border-slate-700 bg-[#070c18] text-slate-200 hover:border-cyan-400';
              if (quizChoice !== null) {
                if (isCorrect) cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                else if (chosen) cls = 'border-rose-400 bg-rose-500/20 text-rose-100';
              }
              return (
                <button
                  key={opt}
                  onClick={() => answerQuiz(idx)}
                  className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer transition ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {quizChoice !== null && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-100">
              <span>{activeQuiz.explanation}</span>
              <button
                onClick={() => {
                  setQuizChoice(null);
                  setQuizIdx(i => (i + 1) % THEORY_QUIZ_BANK.length);
                }}
                className="btn-neon px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              >
                Next Challenge →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
