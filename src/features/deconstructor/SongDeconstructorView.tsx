import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  BookOpen,
  Download,
  Guitar,
  Layers,
  Mic,
  Music,
  Play,
  Repeat,
  Send,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { askNeuralCoach, analyzeStudioTelemetry } from '../../ai/coachEngine';
import {
  separateAudioBufferStems,
  transcribePolyphonicAudioBuffer,
} from '../../ai/onnxWorkerClient';
import { getAudioContext } from '../../audio/context';
import { getChannelInput } from '../../audio/studioBus';
import {
  runDeconstructInWorker,
  runDissectSoloInWorker,
} from '../../audio/deconstructorWorkerClient';
import {
  buildMusicologyReport,
  buildSyntheticDemoBuffer,
  dissectSoloFromPolyphonicNotes,
  mixDownToMono,
  rekeySongDeconstruction,
  SECTION_COLORS,
  type RomanChordItem,
  type SoloDissection,
  type SongDeconstruction,
  type SongSection,
} from '../../audio/songDeconstructor';
import { playChordAudio } from '../../audio/synth';
import { encodeAudioBuffersToWav } from '../../audio/wavExport';
import { GuitarChordSVG } from '../../components/GuitarChordSVG';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { NeuralAudioPackBar } from '../../components/NeuralAudioPackBar';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { showToast } from '../../components/studioDialogBus';
import { Button, Panel } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { getChordData, getGuitarVoicings } from '../../theory/chords';
import { downloadMidiFile } from '../../theory/midiExport';
import { mod12, pitchClassToName } from '../../theory/notes';
import { STANDARD_GUITAR_HIGH_TO_LOW, type FretPosition } from '../../theory/scales';

type StemSoloMode = 'full' | 'lead' | 'guitar' | 'bass' | 'air';

const STEM_MODES: { id: StemSoloMode; label: string; desc: string }[] = [
  { id: 'full', label: 'Full Mix', desc: 'Unfiltered master mix' },
  { id: 'lead', label: 'Vocals / Lead', desc: '320 Hz – 4.2 kHz vocal & solo focus' },
  { id: 'guitar', label: 'Guitar / Chords', desc: '160 Hz – 2.6 kHz harmonic chord body' },
  { id: 'bass', label: 'Bass Solo', desc: 'Sub & bass guitar fundamentals < 230 Hz' },
  { id: 'air', label: 'Drums / Air', desc: 'Snare crack, hi-hats & transients > 2.6 kHz' },
];

const SECTION_LABEL_ORDER: SongSection['label'][] = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Solo',
  'Outro',
];

const KEY_OPTIONS: Array<{ rootPc: number; isMinor: boolean; label: string }> = [
  { rootPc: 0, isMinor: false, label: 'C Major' },
  { rootPc: 9, isMinor: true, label: 'A Minor' },
  { rootPc: 7, isMinor: false, label: 'G Major' },
  { rootPc: 4, isMinor: true, label: 'E Minor' },
  { rootPc: 2, isMinor: false, label: 'D Major' },
  { rootPc: 11, isMinor: true, label: 'B Minor' },
  { rootPc: 9, isMinor: false, label: 'A Major' },
  { rootPc: 6, isMinor: true, label: 'F# Minor' },
  { rootPc: 4, isMinor: false, label: 'E Major' },
  { rootPc: 1, isMinor: true, label: 'C# Minor' },
  { rootPc: 11, isMinor: false, label: 'B Major' },
  { rootPc: 8, isMinor: true, label: 'G# Minor' },
  { rootPc: 5, isMinor: false, label: 'F Major' },
  { rootPc: 2, isMinor: true, label: 'D Minor' },
  { rootPc: 10, isMinor: false, label: 'Bb Major' },
  { rootPc: 7, isMinor: true, label: 'G Minor' },
  { rootPc: 3, isMinor: false, label: 'Eb Major' },
  { rootPc: 0, isMinor: true, label: 'C Minor' },
  { rootPc: 8, isMinor: false, label: 'Ab Major' },
  { rootPc: 5, isMinor: true, label: 'F Minor' },
  { rootPc: 1, isMinor: false, label: 'Db Major' },
  { rootPc: 10, isMinor: true, label: 'Bb Minor' },
  { rootPc: 6, isMinor: false, label: 'Gb Major' },
  { rootPc: 3, isMinor: true, label: 'Eb Minor' },
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const SongDeconstructorView: React.FC = () => {
  const { instrument, preferFlats, setBpm, saveSong, setActiveTab } = useStudio();

  const [songTitle, setSongTitle] = useState('Untitled Track');
  const [userNotes, setUserNotes] = useState('');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<SongDeconstruction | null>(null);
  const [solo, setSolo] = useState<SoloDissection | null>(null);
  const [selectedChord, setSelectedChord] = useState<RomanChordItem | null>(null);
  const [showCapoShapes, setShowCapoShapes] = useState(false);
  const [soloEngineLabel, setSoloEngineLabel] = useState<string>('Harmonic Salience DSP');
  const [neuralBusy, setNeuralBusy] = useState<string | null>(null);
  const [stemsSeparated, setStemsSeparated] = useState(false);

  // Playback + Beato Stem Soloing + A-B Loop state
  const [playing, setPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [stemMode, setStemMode] = useState<StemSoloMode>('full');
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopA, setLoopA] = useState(0);
  const [loopB, setLoopB] = useState(8);

  // Optional grounded AI Q&A
  const [qaInput, setQaInput] = useState('');
  const [qaBusy, setQaBusy] = useState(false);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string }>>([]);

  const bufferRef = useRef<AudioBuffer | null>(null);
  const stemBuffersRef = useRef<Partial<Record<StemSoloMode, AudioBuffer>>>({});
  const stemUrlsRef = useRef<Partial<Record<StemSoloMode, string>>>({});
  const monoRef = useRef<Float32Array | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaSrcRef = useRef<MediaElementAudioSourceNode | null>(null);
  const filterStage1Ref = useRef<BiquadFilterNode | null>(null);
  const filterStage2Ref = useRef<BiquadFilterNode | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const activeLoopRef = useRef<{ enabled: boolean; a: number; b: number; maxDur: number }>({
    enabled: false,
    a: 0,
    b: 8,
    maxDur: 0,
  });
  const speedRef = useRef(1);
  const chordListRef = useRef<HTMLDivElement | null>(null);
  const activeChordBtnRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef(0);

  const revokeStemUrls = useCallback(() => {
    Object.values(stemUrlsRef.current).forEach(url => {
      if (url) URL.revokeObjectURL(url);
    });
    stemUrlsRef.current = {};
    activeUrlRef.current = null;
  }, []);

  const ensureAudioChain = useCallback(() => {
    const ctx = getAudioContext();
    if (!audioElRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      const pitchEl = el as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      pitchEl.preservesPitch = true;
      pitchEl.webkitPreservesPitch = true;
      pitchEl.mozPreservesPitch = true;
      audioElRef.current = el;
    }
    if (!mediaSrcRef.current) {
      const mediaSrc = ctx.createMediaElementSource(audioElRef.current);
      const f1 = ctx.createBiquadFilter();
      const f2 = ctx.createBiquadFilter();
      mediaSrc.connect(f1);
      f1.connect(f2);
      f2.connect(getChannelInput('other', ctx));
      mediaSrcRef.current = mediaSrc;
      filterStage1Ref.current = f1;
      filterStage2Ref.current = f2;
    }
    return {
      ctx,
      el: audioElRef.current,
      f1: filterStage1Ref.current!,
      f2: filterStage2Ref.current!,
    };
  }, []);

  const getOrCreateAudioUrl = useCallback((mode: StemSoloMode, useStem: boolean): string | null => {
    const key: StemSoloMode = useStem ? mode : 'full';
    const cached = stemUrlsRef.current[key];
    if (cached) return cached;
    const buf = useStem ? stemBuffersRef.current[mode] : bufferRef.current;
    if (!buf) return null;
    const wav = encodeAudioBuffersToWav([{ buffer: buf, volume: 1, muted: false }]);
    if (!wav) return null;
    const url = URL.createObjectURL(wav);
    stemUrlsRef.current[key] = url;
    return url;
  }, []);

  const stopPlayback = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    const el = audioElRef.current;
    if (el) {
      el.pause();
    }
    setPlaying(false);
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      audioElRef.current?.pause();
      if (audioElRef.current) {
        audioElRef.current.removeAttribute('src');
        audioElRef.current.load();
      }
      mediaSrcRef.current?.disconnect();
      filterStage1Ref.current?.disconnect();
      filterStage2Ref.current?.disconnect();
      mediaSrcRef.current = null;
      filterStage1Ref.current = null;
      filterStage2Ref.current = null;
      audioElRef.current = null;
      revokeStemUrls();
    },
    [revokeStemUrls]
  );

  // 2-stage natural studio crossover EQ for instant 0 MB stem soloing (avoiding boxy telephone bandpass!)
  const applyFilterChainMode = useCallback(
    (f1: BiquadFilterNode, f2: BiquadFilterNode, mode: StemSoloMode) => {
      if (mode === 'full') {
        f1.type = 'allpass';
        f1.frequency.value = 1000;
        f1.Q.value = 0.707;
        f2.type = 'allpass';
        f2.frequency.value = 1000;
        f2.Q.value = 0.707;
      } else if (mode === 'bass') {
        f1.type = 'lowpass';
        f1.frequency.value = 230;
        f1.Q.value = 0.85;
        f2.type = 'lowpass';
        f2.frequency.value = 250;
        f2.Q.value = 0.707;
      } else if (mode === 'guitar') {
        f1.type = 'highpass';
        f1.frequency.value = 155;
        f1.Q.value = 0.75;
        f2.type = 'lowpass';
        f2.frequency.value = 2650;
        f2.Q.value = 0.75;
      } else if (mode === 'lead') {
        f1.type = 'highpass';
        f1.frequency.value = 310;
        f1.Q.value = 0.75;
        f2.type = 'lowpass';
        f2.frequency.value = 4400;
        f2.Q.value = 0.8;
      } else if (mode === 'air') {
        f1.type = 'highpass';
        f1.frequency.value = 2600;
        f1.Q.value = 0.8;
        f2.type = 'highpass';
        f2.frequency.value = 2800;
        f2.Q.value = 0.707;
      }
    },
    []
  );

  const startPlaybackAt = useCallback(
    async (
      offsetSec: number,
      opts?: { mode?: StemSoloMode; loop?: boolean; a?: number; b?: number }
    ) => {
      const activeMode = opts?.mode ?? stemMode;
      const useLoop = opts?.loop ?? loopEnabled;
      const effA = opts?.a ?? loopA;
      const effB = opts?.b ?? loopB;
      const candidateStem = activeMode !== 'full' ? stemBuffersRef.current[activeMode] : undefined;
      const separatedStemBuf =
        candidateStem && offsetSec < candidateStem.duration - 0.15 ? candidateStem : undefined;
      const buf = separatedStemBuf ?? bufferRef.current;
      if (!buf) return;
      const url = getOrCreateAudioUrl(activeMode, Boolean(separatedStemBuf));
      if (!url) return;

      cancelAnimationFrame(rafRef.current);
      const { ctx, el, f1, f2 } = ensureAudioChain();
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // ignore resume error
        }
      }

      applyFilterChainMode(f1, f2, separatedStemBuf ? 'full' : activeMode);

      if (activeUrlRef.current !== url) {
        activeUrlRef.current = url;
        el.src = url;
      }
      const pitchEl = el as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      pitchEl.preservesPitch = true;
      pitchEl.webkitPreservesPitch = true;
      pitchEl.mozPreservesPitch = true;
      el.playbackRate = speedRef.current;

      const safeOffset = Math.max(0, Math.min(buf.duration - 0.05, offsetSec));
      activeLoopRef.current = {
        enabled: useLoop && effB > effA + 0.5 && effA < buf.duration - 0.1,
        a: Math.max(0, effA),
        b: Math.min(buf.duration, effB),
        maxDur: buf.duration,
      };
      try {
        el.currentTime = safeOffset;
      } catch {
        // metadata not ready yet; seek once loaded
        el.addEventListener(
          'loadedmetadata',
          () => {
            el.currentTime = Math.max(0, Math.min(buf.duration - 0.05, safeOffset));
          },
          { once: true }
        );
      }

      setPlayheadSec(safeOffset);
      el.onended = () => {
        cancelAnimationFrame(rafRef.current);
        setPlaying(false);
      };

      try {
        await el.play();
      } catch {
        setPlaying(false);
        return;
      }
      setPlaying(true);

      const tick = () => {
        const audio = audioElRef.current;
        if (!audio || audio.paused) return;
        let cur = audio.currentTime;
        const lp = activeLoopRef.current;
        if (lp.enabled && cur >= lp.b) {
          audio.currentTime = lp.a;
          cur = lp.a;
        } else if (cur >= lp.maxDur) {
          cur = lp.maxDur;
        }
        setPlayheadSec(cur);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [applyFilterChainMode, ensureAudioChain, getOrCreateAudioUrl, loopA, loopB, loopEnabled, stemMode]
  );

  // Live-update stem filter or swap to separated stem buffer while playing
  useEffect(() => {
    if (playing && stemsSeparated) {
      void startPlaybackAt(playheadSec, { mode: stemMode });
      return;
    }
    if (filterStage1Ref.current && filterStage2Ref.current) {
      applyFilterChainMode(filterStage1Ref.current, filterStage2Ref.current, stemMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stemMode]);

  useEffect(() => {
    speedRef.current = speed;
    const el = audioElRef.current;
    if (el) {
      const pitchEl = el as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      pitchEl.preservesPitch = true;
      pitchEl.webkitPreservesPitch = true;
      pitchEl.mozPreservesPitch = true;
      el.playbackRate = speed;
    }
  }, [speed]);

  useEffect(() => {
    const buf = bufferRef.current;
    if (!playing || !buf) return;
    const active = loopEnabled && loopB > loopA + 0.5 && loopA < buf.duration - 0.1;
    activeLoopRef.current = {
      enabled: active,
      a: Math.max(0, loopA),
      b: Math.min(buf.duration, loopB),
      maxDur: buf.duration,
    };
    if (active && (playheadSec < loopA || playheadSec >= loopB)) {
      void startPlaybackAt(loopA, { loop: true, a: loopA, b: loopB });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loopEnabled, loopA, loopB]);

  const runAnalysisOnBuffer = useCallback(
    async (buf: AudioBuffer, title: string, sourceFile?: File) => {
      stopPlayback();
      revokeStemUrls();
      if (sourceFile) {
        stemUrlsRef.current.full = URL.createObjectURL(sourceFile);
      }
      bufferRef.current = buf;
      stemBuffersRef.current = {};
      setStemsSeparated(false);
      setShowCapoShapes(false);
      setSoloEngineLabel('Harmonic Salience DSP');
      const mono = mixDownToMono(buf);
      monoRef.current = mono;

      const { analysis: res, autoSolo } = await runDeconstructInWorker(
        mono,
        buf.sampleRate,
        preferFlats,
        msg => setBusyMsg(msg)
      );

      setSongTitle(title);
      setAnalysis(res);
      setPlayheadSec(0);
      setLoopA(res.suggestedSoloRegion.startSec);
      setLoopB(res.suggestedSoloRegion.endSec);
      setSelectedChord(res.chordTimeline[0] ?? null);
      setQaHistory([]);
      setSolo(autoSolo);
      showToast(
        `Deconstructed "${title}" — ${res.detectedKey} @ ${res.bpm} BPM (${res.uniqueChords.length} chords)`,
        'success'
      );
    },
    [preferFlats, revokeStemUrls, stopPlayback]
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyMsg(`Decoding "${file.name}" audio stream...`);
    try {
      const ctx = getAudioContext();
      const arr = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      await runAnalysisOnBuffer(decoded, cleanName, file);
    } catch {
      showToast('Could not decode audio file. Try MP3, WAV, M4A, or OGG.', 'danger');
    } finally {
      setBusyMsg(null);
      e.target.value = '';
    }
  };

  const handleLoadDemo = async () => {
    setBusyMsg('Synthesizing B Minor → D Major Ballad + Guitar Solo demo...');
    try {
      const ctx = getAudioContext();
      const demoBuf = buildSyntheticDemoBuffer(ctx);
      setUserNotes(
        'Demo inspired by classic progressive rock ballads: dark B Minor verse lifting to bright relative D Major chorus, followed by a soaring B Minor pentatonic guitar solo with expressive bends.'
      );
      await runAnalysisOnBuffer(demoBuf, 'Progressive Ballad Demo (Bm → D)');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDissectCustomSolo = async () => {
    if (!analysis || !monoRef.current) return;
    const a = Math.max(0, Math.min(analysis.durationSec - 0.5, loopA));
    const b = Math.max(a + 0.5, Math.min(analysis.durationSec, loopB));
    setNeuralBusy(`Extracting predominant lead melody (${a.toFixed(1)}s–${b.toFixed(1)}s)...`);
    try {
      const res = await runDissectSoloInWorker(
        monoRef.current,
        analysis.sampleRate,
        a,
        b,
        analysis.keyRootPc,
        analysis.isMinorKey,
        analysis.chordTimeline,
        analysis.bpm
      );
      setSolo(res);
      setSoloEngineLabel('Harmonic Salience DSP');
      showToast(`Solo dissected (${a.toFixed(1)}s–${b.toFixed(1)}s): ${res.detectedScale}`, 'success');
    } finally {
      setNeuralBusy(null);
    }
  };

  const handleNeuralSoloDissect = async () => {
    if (!analysis || !bufferRef.current || neuralBusy) return;
    const buf = bufferRef.current;
    const a = Math.max(0, Math.min(analysis.durationSec - 0.5, loopA));
    const b = Math.max(a + 0.5, Math.min(analysis.durationSec, Math.min(a + 24, loopB)));
    setNeuralBusy('Running polyphonic neural transcription in Web Worker...');
    try {
      const ctx = getAudioContext();
      const s0 = Math.floor(a * buf.sampleRate);
      const s1 = Math.min(buf.length, Math.floor(b * buf.sampleRate));
      const sliceLen = Math.max(1024, s1 - s0);
      const sliceBuf = ctx.createBuffer(1, sliceLen, buf.sampleRate);
      const dst = sliceBuf.getChannelData(0);
      const ch0 = buf.getChannelData(0);
      const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
      for (let i = 0; i < sliceLen; i++) {
        dst[i] = ch1 ? 0.5 * (ch0[s0 + i] + ch1[s0 + i]) : ch0[s0 + i];
      }

      const result = await transcribePolyphonicAudioBuffer(sliceBuf);
      const dissected = dissectSoloFromPolyphonicNotes(
        result.notes,
        a,
        b,
        analysis.keyRootPc,
        analysis.isMinorKey,
        analysis.chordTimeline,
        analysis.bpm
      );
      setSolo(dissected);
      const engLabel =
        result.engine === 'onnx-basic-pitch' ? 'ONNX Basic Pitch (Neural)' : 'Polyphonic HPS Worker';
      setSoloEngineLabel(engLabel);
      showToast(`${engLabel}: ${dissected.noteCount} notes • ${dissected.detectedScale}`, 'success');
    } catch {
      showToast('Neural solo transcription fell back — try DSP Dissect.', 'danger');
    } finally {
      setNeuralBusy(null);
    }
  };

  const handleSeparateStemsAndReanalyze = async () => {
    if (!analysis || !bufferRef.current || neuralBusy) return;
    const buf = bufferRef.current;
    setNeuralBusy('Separating Vocals, Guitar/Instruments, Bass & Drums in Web Worker...');
    try {
      const res = await separateAudioBufferStems(buf, msg => setNeuralBusy(msg));
      const ctx = getAudioContext();
      const makeMonoBuf = (pcm: Float32Array) => {
        const ab = ctx.createBuffer(1, pcm.length, res.sampleRate);
        ab.getChannelData(0).set(pcm);
        return ab;
      };
      stemBuffersRef.current = {
        lead: makeMonoBuf(res.vocals),
        guitar: makeMonoBuf(res.instruments),
        bass: makeMonoBuf(res.bass),
        air: makeMonoBuf(res.drums),
      };
      // Clear cached stem URLs (keeping 'full') so newly separated stems encode on demand
      (['lead', 'guitar', 'bass', 'air'] as StemSoloMode[]).forEach(k => {
        if (stemUrlsRef.current[k]) {
          URL.revokeObjectURL(stemUrlsRef.current[k]!);
          delete stemUrlsRef.current[k];
        }
      });
      setStemsSeparated(true);

      if (res.engine === 'onnx-stems') {
        const harmonicLen = Math.min(res.instruments.length, res.bass.length);
        const cleanHarmonic = new Float32Array(harmonicLen);
        for (let i = 0; i < harmonicLen; i++) {
          cleanHarmonic[i] = 0.65 * res.instruments[i] + 0.35 * res.bass[i];
        }
        const { analysis: cleaned } = await runDeconstructInWorker(
          cleanHarmonic,
          res.sampleRate,
          preferFlats,
          msg => setNeuralBusy(msg)
        );
        const stemDurSec = cleanHarmonic.length / res.sampleRate;
        setAnalysis(prev => {
          if (!prev) return cleaned;
          const tailChords = prev.chordTimeline.filter(c => c.startSec >= stemDurSec);
          const mergedTimeline = [...cleaned.chordTimeline, ...tailChords];
          const mergedUnique = Array.from(new Set(mergedTimeline.map(c => c.symbol)));
          return {
            ...prev,
            detectedKey: cleaned.detectedKey,
            keyRootPc: cleaned.keyRootPc,
            isMinorKey: cleaned.isMinorKey,
            modulationHint: cleaned.modulationHint,
            signatureMoments: cleaned.signatureMoments,
            chordTimeline: mergedTimeline,
            uniqueChords: mergedUnique,
            progressionLine: mergedTimeline.map(c => c.symbol).join(' '),
            capoSuggestion: cleaned.capoSuggestion,
          };
        });
        setSelectedChord(cleaned.chordTimeline[0] ?? null);
        showToast('HTDemucs ONNX separated 4 stems & re-analyzed drum-free chords!', 'success');
      } else {
        showToast(
          '4 Stems isolated (Spectral Mask) — click Vocals, Guitar, Bass, or Drums below to solo any layer!',
          'success'
        );
      }
    } catch {
      showToast('Stem separation failed on this audio file.', 'danger');
    } finally {
      setNeuralBusy(null);
    }
  };

  const handleKeyOverrideChange = (val: string) => {
    if (!analysis) return;
    const [rootStr, minStr] = val.split(':');
    const nextRoot = Number(rootStr);
    const nextMinor = minStr === '1';
    if (Number.isNaN(nextRoot)) return;
    const updated = rekeySongDeconstruction(analysis, nextRoot, nextMinor, preferFlats);
    setAnalysis(updated);
    setSelectedChord(updated.chordTimeline[0] ?? null);
    showToast(`Key updated to ${updated.detectedKey} — Roman numerals refreshed`, 'info');
  };

  const handleExportSoloMidi = () => {
    if (!solo || solo.midiSteps.length === 0 || !analysis) return;
    downloadMidiFile(solo.midiSteps, analysis.bpm, `${songTitle.replace(/\s+/g, '-').toLowerCase()}-solo.mid`);
    showToast('Exported dissected solo to MIDI!', 'success');
  };

  const handleSendToSongbook = () => {
    if (!analysis) return;
    const capoHeader = analysis.capoSuggestion
      ? `# Guitar Capo ${analysis.capoSuggestion.capoFret} (${analysis.capoSuggestion.shapeKeyLabel} shapes: ${analysis.capoSuggestion.mappedChords.map(m => `${m.concert}=${m.shape}`).join(', ')})\n\n`
      : '';
    const chartLines =
      capoHeader +
      analysis.sections
        .map(sec => {
          const seq = sec.progressionSeq?.length ? sec.progressionSeq : sec.dominantChords;
          return (
            `[${sec.label.toUpperCase()} — ${formatTime(sec.startSec)}]\n` +
            (seq.length ? seq.map(c => `[${c}]`).join('   ') : analysis.progressionLine)
          );
        })
        .join('\n\n');
    saveSong({
      id: `decon-${Date.now()}`,
      title: `${songTitle} (Analyzed)`,
      artist: 'Song Deconstructor',
      key: analysis.detectedKey,
      bpm: analysis.bpm,
      capo: analysis.capoSuggestion?.capoFret ?? 0,
      content: chartLines,
      updatedAt: Date.now(),
    });
    showToast(`Saved "${songTitle}" chord map to Songbook & Stage!`, 'success');
  };

  const activePlayheadChordIdx = useMemo(() => {
    if (!analysis || analysis.chordTimeline.length === 0) return -1;
    const idx = analysis.chordTimeline.findIndex(c => playheadSec >= c.startSec && playheadSec < c.endSec);
    return idx >= 0 ? idx : analysis.chordTimeline.length - 1;
  }, [analysis, playheadSec]);

  const activePlayheadChord =
    analysis && activePlayheadChordIdx >= 0 ? analysis.chordTimeline[activePlayheadChordIdx] : null;
  const nextPlayheadChord =
    analysis && activePlayheadChordIdx >= 0 && activePlayheadChordIdx + 1 < analysis.chordTimeline.length
      ? analysis.chordTimeline[activePlayheadChordIdx + 1]
      : null;

  const activeSection = useMemo(() => {
    if (!analysis || analysis.sections.length === 0) return null;
    return (
      analysis.sections.find(s => playheadSec >= s.startSec && playheadSec <= s.endSec) ??
      analysis.sections[analysis.sections.length - 1]
    );
  }, [analysis, playheadSec]);

  const displayedChord = followPlayhead && activePlayheadChord ? activePlayheadChord : selectedChord;

  // Core Chord Palette with duration percentage share (gives an instant clean summary of the song's chords!)
  const coreChordSummary = useMemo(() => {
    if (!analysis || analysis.chordTimeline.length === 0) return [];
    const totals = new Map<string, { item: RomanChordItem; dur: number }>();
    let totalDur = 0;
    for (const c of analysis.chordTimeline) {
      const d = Math.max(0.1, c.endSec - c.startSec);
      totalDur += d;
      const cur = totals.get(c.symbol);
      if (cur) cur.dur += d;
      else totals.set(c.symbol, { item: c, dur: d });
    }
    return Array.from(totals.values())
      .sort((a, b) => b.dur - a.dur)
      .map(entry => ({
        ...entry.item,
        pct: Math.max(1, Math.round((entry.dur / Math.max(0.1, totalDur)) * 100)),
      }));
  }, [analysis]);

  // Scroll ONLY inside the chord pill container (never hijack window/page scroll!)
  useEffect(() => {
    if (!followPlayhead || !playing) return;
    const container = chordListRef.current;
    const btn = activeChordBtnRef.current;
    if (!container || !btn) return;
    const targetTop = btn.offsetTop - container.offsetTop - container.clientHeight / 2 + btn.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activePlayheadChordIdx, followPlayhead, playing]);

  const capoFretActive = showCapoShapes && analysis?.capoSuggestion ? analysis.capoSuggestion.capoFret : 0;

  const selectedChordData = useMemo(() => {
    if (!displayedChord) return null;
    return getChordData(displayedChord.rootPc, displayedChord.qualityId, preferFlats);
  }, [displayedChord, preferFlats]);

  const effectiveGuitarRootPc = useMemo(() => {
    if (!displayedChord) return 0;
    return mod12(displayedChord.rootPc - capoFretActive);
  }, [displayedChord, capoFretActive]);

  const selectedGuitarVoicing = useMemo(() => {
    if (!displayedChord) return null;
    return getGuitarVoicings(effectiveGuitarRootPc, displayedChord.qualityId)[0] ?? null;
  }, [displayedChord, effectiveGuitarRootPc]);

  const soloFretPositions = useMemo<FretPosition[]>(() => {
    if (!solo || !analysis || solo.activePitchClasses.length === 0) return [];
    const pcSet = new Set(solo.activePitchClasses);
    const out: FretPosition[] = [];
    for (let s = 0; s < STANDARD_GUITAR_HIGH_TO_LOW.length; s++) {
      const openMidi = STANDARD_GUITAR_HIGH_TO_LOW[s];
      for (let f = 0; f <= 15; f++) {
        const pc = mod12(openMidi + f);
        if (pcSet.has(pc)) {
          out.push({
            stringIndex: s,
            fret: f,
            pitchClass: pc,
            noteName: pitchClassToName(pc, preferFlats),
            intervalLabel: pc === analysis.keyRootPc ? 'R' : '',
            isRoot: pc === analysis.keyRootPc,
          });
        }
      }
    }
    return out;
  }, [solo, analysis, preferFlats]);

  const musicologyCards = useMemo(() => {
    if (!analysis) return [];
    return buildMusicologyReport(analysis, solo, songTitle, userNotes);
  }, [analysis, solo, songTitle, userNotes]);

  const handleAskTrackQa = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = qaInput.trim();
    if (!q || !analysis || qaBusy) return;
    setQaInput('');
    setQaBusy(true);
    const factPrompt = [
      `Song "${songTitle}" in ${analysis.detectedKey} at ${analysis.bpm} BPM (${analysis.grooveFeel}).`,
      `Chords: ${analysis.uniqueChords.slice(0, 8).join(', ')}.`,
      analysis.modulationHint ? `Modulation: ${analysis.modulationHint}` : '',
      solo
        ? `Solo (${solo.startSec}s–${solo.endSec}s): ${solo.detectedScale}, ${solo.chordToneHitPct}% chord tones, ${solo.bendsDetected} bends, climax ${solo.climaxNote}.`
        : '',
      userNotes.trim() ? `Background notes: ${userNotes.trim()}` : '',
      `Question: ${q}`,
    ]
      .filter(Boolean)
      .join(' ');

    try {
      const telemetry = analyzeStudioTelemetry(analysis.bpm);
      const reply = await askNeuralCoach(factPrompt, telemetry, analysis.uniqueChords);
      setQaHistory(prev => [...prev, { q, a: reply }]);
    } catch {
      const lower = q.toLowerCase();
      let fallback = `Based on the extracted audio math: "${songTitle}" is in ${analysis.detectedKey} at ${analysis.bpm} BPM using ${analysis.uniqueChords.slice(0, 6).join(', ')}.`;
      if (lower.includes('solo') && solo) {
        fallback = `The solo (${solo.startSec}s–${solo.endSec}s) centers on ${solo.detectedScale} (${solo.scaleConfidencePct}% fit), hitting chord tones ${solo.chordToneHitPct}% of the time with ${solo.bendsDetected} bends and peaking at ${solo.climaxNote}.`;
      } else if (lower.includes('chorus') || lower.includes('modulat') || lower.includes('key')) {
        fallback =
          analysis.modulationHint ||
          `The harmony stays rooted in ${analysis.detectedKey}, relying on dynamic lift (${analysis.mixProfile.dynamicRangeDb} dB crest) to make the chorus hit hard.`;
      }
      setQaHistory(prev => [
        ...prev,
        { q, a: `${fallback} (Tip: Enable Qwen 2.5 in AI Coach for deeper free-form Q&A.)` },
      ]);
    } finally {
      setQaBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Upload Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white flex items-center gap-2">
            <AudioWaveform className="w-6 h-6 sonic-accent" />
            Song Deconstructor — &ldquo;What Makes This Song Great?&rdquo;
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Upload any MP3/WAV to dissect structure, HPSS beat-synced chords &amp; Roman numerals, live stem isolation, lead solos, and mix DNA offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="btn-neon px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload MP3 / WAV
            <input type="file" accept="audio/*" onChange={e => void handleFileUpload(e)} className="hidden" />
          </label>
          <Button onClick={() => void handleLoadDemo()} className="text-xs flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 sonic-accent" />
            Load Demo Track
          </Button>
        </div>
      </div>

      {(busyMsg || neuralBusy) && (
        <Panel className="p-4 flex items-center gap-3 text-xs font-mono text-cyan-200">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping shrink-0" />
          <span>{busyMsg || neuralBusy}</span>
        </Panel>
      )}

      {/* NEURAL AUDIO ENGINE PACK BAR */}
      <NeuralAudioPackBar
        mode="both"
        extraRight={
          <>
            {stemsSeparated && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 font-mono text-[10px]">
                4-Stem Isolation Active
              </span>
            )}
            {analysis && (
              <Button
                onClick={() => void handleSeparateStemsAndReanalyze()}
                disabled={Boolean(neuralBusy)}
                className="text-[11px] py-1 px-2.5 flex items-center gap-1"
              >
                <Layers className="w-3.5 h-3.5 sonic-accent" />
                Separate 4 Stems &amp; Clean Chords
              </Button>
            )}
          </>
        }
      />

      {!analysis ? (
        <Panel className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl mx-auto bg-black/50 border border-white/15 flex items-center justify-center sonic-accent">
            <Music className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-base font-bold text-white">Drop Any Song to Dissect How It Was Built</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              100% private on-device MIR analysis: HPSS drum suppression, high-resolution bass-root &amp; overtone chord decoding,
              beat-aligned sections, live Stem Soloing, Capo voicings, and Predominant-Lead Solo DNA.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <label className="btn-neon px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              Choose Audio File (MP3 / WAV / M4A)
              <input type="file" accept="audio/*" onChange={e => void handleFileUpload(e)} className="hidden" />
            </label>
            <Button onClick={() => void handleLoadDemo()} className="text-xs px-4 py-2.5 flex items-center gap-2">
              <Sparkles className="w-4 h-4 sonic-accent" />
              Try Instant Demo (Bm → D + Solo)
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          {/* TOP SUMMARY STRIP */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <Panel className="p-3 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] uppercase tracking-wider text-slate-400">Detected Key</span>
                <select
                  aria-label="Override Key"
                  value={`${analysis.keyRootPc}:${analysis.isMinorKey ? 1 : 0}`}
                  onChange={e => handleKeyOverrideChange(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono text-slate-300 outline-none cursor-pointer"
                  title="Switch relative major/minor or re-key Roman numerals"
                >
                  {KEY_OPTIONS.map(k => (
                    <option key={`${k.rootPc}:${k.isMinor ? 1 : 0}`} value={`${k.rootPc}:${k.isMinor ? 1 : 0}`}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-lg font-black font-mono sonic-accent">{analysis.detectedKey}</div>
            </Panel>
            <button
              type="button"
              onClick={() => {
                setBpm(analysis.bpm);
                showToast(`Global studio BPM synced to ${analysis.bpm}`, 'success');
              }}
              className="glass p-3 text-left hover:border-cyan-400/60 transition cursor-pointer"
              title="Click to sync global studio BPM"
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Tempo (Click Sync)</div>
              <div className="text-lg font-black font-mono text-white mt-0.5">{analysis.bpm} BPM</div>
            </button>
            <Panel className="p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Groove Feel</div>
              <div className="text-sm font-bold text-white mt-1 truncate">{analysis.grooveFeel}</div>
            </Panel>
            <Panel className="p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Dynamic Crest</div>
              <div className="text-lg font-black font-mono text-amber-300 mt-0.5">
                {analysis.mixProfile.dynamicRangeDb} dB
              </div>
              <div className="text-[9px] text-slate-400 truncate" title={analysis.structuralArchetype}>
                {analysis.structuralArchetype}
              </div>
            </Panel>
            <Panel className="p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Unique Chords</div>
              <div className="text-lg font-black font-mono text-emerald-300 mt-0.5">
                {analysis.uniqueChords.length}
              </div>
            </Panel>
            <Panel className="p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Duration</div>
              <div className="text-lg font-black font-mono text-white mt-0.5">
                {formatTime(analysis.durationSec)}
              </div>
            </Panel>
          </div>

          {/* 1. INTERACTIVE SECTION-COLORED WAVEFORM + BEATO STEM SOLO CONSOLE */}
          <Panel className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="neon"
                  onClick={() => (playing ? stopPlayback() : void startPlaybackAt(playheadSec))}
                  className="flex items-center gap-1.5 text-xs font-bold"
                >
                  {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  {playing ? 'Stop' : 'Play'}
                </Button>
                <span className="font-mono text-xs text-slate-200 px-2 py-1 rounded-lg bg-black/50 border border-white/10">
                  {formatTime(playheadSec)} / {formatTime(analysis.durationSec)}
                </span>
                <button
                  type="button"
                  onClick={() => setLoopEnabled(l => !l)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer transition ${
                    loopEnabled ? 'pill-active' : 'border-slate-700 bg-black/40 text-slate-300'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  A–B Loop ({formatTime(loopA)}–{formatTime(loopB)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextA = Number(playheadSec.toFixed(1));
                    const nextB =
                      loopB > nextA + 0.5
                        ? loopB
                        : Number(Math.min(analysis.durationSec, nextA + 8).toFixed(1));
                    setLoopA(nextA);
                    setLoopB(nextB);
                    showToast(`Loop Start A set to ${formatTime(nextA)}`, 'info');
                  }}
                  className="px-2 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-mono text-cyan-200 cursor-pointer transition"
                  title="Set Loop Start (A) to current playhead position"
                >
                  Set A
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextB = Number(Math.max(0.5, playheadSec).toFixed(1));
                    const nextA = loopA < nextB - 0.5 ? loopA : Number(Math.max(0, nextB - 8).toFixed(1));
                    setLoopA(nextA);
                    setLoopB(nextB);
                    setLoopEnabled(true);
                    showToast(`Looping ${formatTime(nextA)} → ${formatTime(nextB)}`, 'success');
                  }}
                  className="px-2 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-mono text-cyan-200 cursor-pointer transition"
                  title="Set Loop End (B) to current playhead position and activate loop"
                >
                  Set B
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">Speed:</span>
                {[0.5, 0.75, 0.9, 1].map(sp => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition ${
                      speed === sp ? 'pill-active' : 'border-slate-800 bg-black/40 text-slate-300'
                    }`}
                  >
                    {Math.round(sp * 100)}%
                  </button>
                ))}
              </div>
            </div>

            {/* Beato-Style Multitrack Stem Solo Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-1">
                <Layers className="w-3.5 h-3.5 sonic-accent" />
                Solo Layer:
              </span>
              {STEM_MODES.map(m => (
                <button
                  key={m.id}
                  type="button"
                  title={m.desc}
                  onClick={() => setStemMode(m.id)}
                  className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                    stemMode === m.id ? 'pill-active' : 'border-slate-800 bg-black/40 text-slate-300 hover:border-white/30'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Section Pills (Click to Loop Section, Click Tag Icon to Relabel) */}
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-slate-400">
                Detected Sections (Bar-Aligned MIR Novelty + Fullness Clustering) — click section to loop, or click ↻ to refine label
              </div>
              <div className="flex flex-wrap gap-1.5">
                {analysis.sections.map(sec => (
                  <div
                    key={sec.id}
                    title={sec.reason ?? `${sec.label} (${formatTime(sec.startSec)}–${formatTime(sec.endSec)})`}
                    className="rounded-lg border bg-black/45 hover:bg-black/70 text-[11px] font-mono flex items-center overflow-hidden transition"
                    style={{ borderColor: sec.color }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setLoopA(sec.startSec);
                        setLoopB(sec.endSec);
                        setLoopEnabled(true);
                        void startPlaybackAt(sec.startSec, { loop: true, a: sec.startSec, b: sec.endSec });
                      }}
                      className="px-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sec.color }} />
                      <span className="text-white font-bold">{sec.label}</span>
                      <span className="text-slate-400">{formatTime(sec.startSec)}</span>
                    </button>
                    <button
                      type="button"
                      title="Cycle section label (Intro / Verse / Pre-Chorus / Chorus / Bridge / Solo / Outro)"
                      onClick={() => {
                        setAnalysis(prev => {
                          if (!prev) return prev;
                          const nextIdx =
                            (SECTION_LABEL_ORDER.indexOf(sec.label) + 1) % SECTION_LABEL_ORDER.length;
                          const nextLabel = SECTION_LABEL_ORDER[nextIdx];
                          return {
                            ...prev,
                            sections: prev.sections.map(s =>
                              s.id === sec.id
                                ? { ...s, label: nextLabel, color: SECTION_COLORS[nextLabel], reason: 'Manually refined' }
                                : s
                            ),
                          };
                        });
                      }}
                      className="px-1.5 py-1 border-l border-white/10 text-slate-400 hover:text-cyan-300 cursor-pointer"
                    >
                      ↻
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Playhead Section + Current/Next Chord HUD */}
            <div className="rounded-xl bg-black/55 border border-cyan-500/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {activeSection && (
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-black uppercase"
                    style={{ backgroundColor: activeSection.color }}
                  >
                    {activeSection.label}
                  </span>
                )}
                <span className="text-[11px] font-mono text-slate-400">NOW PLAYING:</span>
                <span className="text-lg font-black font-mono text-white">
                  {activePlayheadChord ? activePlayheadChord.symbol : '—'}
                </span>
                {activePlayheadChord && (
                  <span className="text-xs font-mono sonic-accent">({activePlayheadChord.roman})</span>
                )}
              </div>
              {nextPlayheadChord && (
                <div className="text-xs font-mono text-slate-400">
                  Next at {formatTime(nextPlayheadChord.startSec)}:{' '}
                  <span className="text-cyan-200 font-bold">{nextPlayheadChord.symbol}</span>{' '}
                  <span>({nextPlayheadChord.roman})</span>
                </div>
              )}
            </div>

            {/* Interactive 120-Bar Waveform Colored by Section */}
            <div
              className="relative h-28 rounded-xl bg-black/60 border border-white/10 px-2 py-2 flex items-center gap-[2px] cursor-pointer select-none overflow-hidden"
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const targetSec = frac * analysis.durationSec;
                setPlayheadSec(targetSec);
                if (playing) void startPlaybackAt(targetSec);
              }}
            >
              <div
                className="absolute top-0 bottom-0 bg-cyan-400/12 border-x border-cyan-400/60 pointer-events-none"
                style={{
                  left: `${(loopA / Math.max(0.1, analysis.durationSec)) * 100}%`,
                  width: `${Math.max(1, ((loopB - loopA) / Math.max(0.1, analysis.durationSec)) * 100)}%`,
                }}
              />
              {analysis.signatureMoments.map(m => (
                <div
                  key={m.id}
                  title={`${formatTime(m.timeSec)} — ${m.label}: ${m.detail}`}
                  className="absolute top-0 bottom-0 w-0.5 pointer-events-none z-[5]"
                  style={{
                    left: `${(m.timeSec / Math.max(0.1, analysis.durationSec)) * 100}%`,
                    backgroundColor: m.color,
                    opacity: 0.75,
                  }}
                >
                  <span
                    className="block w-2 h-2 rounded-full -ml-[3px] mt-1"
                    style={{ backgroundColor: m.color }}
                  />
                </div>
              ))}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#fff] pointer-events-none z-10"
                style={{ left: `${(playheadSec / Math.max(0.1, analysis.durationSec)) * 100}%` }}
              />
              {analysis.waveformPeaks.map((pk, idx) => {
                const barSec = (idx / analysis.waveformPeaks.length) * analysis.durationSec;
                const sec =
                  analysis.sections.find(s => barSec >= s.startSec && barSec <= s.endSec) ??
                  analysis.sections[analysis.sections.length - 1];
                return (
                  <div
                    key={idx}
                    className="flex-1 rounded-full transition-all"
                    style={{
                      height: `${Math.max(10, pk * 92)}%`,
                      backgroundColor: sec?.color ?? '#38bdf8',
                      opacity: barSec <= playheadSec ? 1 : 0.52,
                    }}
                  />
                );
              })}
            </div>

            {/* Signature Moments */}
            {analysis.signatureMoments.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Signature Moments — Click any callout to jump &amp; listen
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {analysis.signatureMoments.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setLoopEnabled(false);
                        setPlayheadSec(m.timeSec);
                        void startPlaybackAt(m.timeSec, { loop: false });
                      }}
                      className="rounded-xl bg-black/45 border border-white/10 hover:border-cyan-400/60 p-2.5 text-left transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                          {m.label}
                        </span>
                        <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                          {formatTime(m.timeSec)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{m.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4-Band Arrangement X-Ray Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
              {[
                { label: 'Sub / Bass (<220Hz)', pct: analysis.mixProfile.subBassPct, color: '#38bdf8' },
                { label: 'Chords / Mids', pct: analysis.mixProfile.chordsMidPct, color: '#a855f7' },
                { label: 'Vocals / Lead', pct: analysis.mixProfile.leadVocalPct, color: '#f43f5e' },
                { label: 'Air / Cymbals', pct: analysis.mixProfile.airCymbalPct, color: '#f59e0b' },
              ].map(b => (
                <div key={b.label} className="rounded-xl bg-black/40 border border-white/10 p-2 space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span className="truncate">{b.label}</span>
                    <span className="text-white font-bold">{b.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(5, b.pct)}%`, backgroundColor: b.color }} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* 2. INTERACTIVE HARMONIC TIMELINE + CORE CHORD PALETTE + CAPO VOICINGS */}
          <Panel className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Music className="w-4 h-4 sonic-accent" />
                  Interactive Harmonic Timeline &amp; Roman Numerals
                </h2>
                <p className="text-[11px] text-slate-400">
                  {playing
                    ? 'Click any chord pill to jump playback to that bar, or toggle Live Follow.'
                    : 'Click any chord pill to audition it aloud and inspect Guitar & Piano voicings.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFollowPlayhead(f => !f)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    followPlayhead ? 'pill-active' : 'border-slate-700 bg-black/40 text-slate-300'
                  }`}
                  title="Automatically highlight chords & update Guitar/Piano diagrams as the track plays"
                >
                  {followPlayhead ? 'Live Follow: ON' : 'Live Follow: OFF'}
                </button>
                <Button onClick={handleSendToSongbook} className="text-xs flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 sonic-accent" />
                  Send to Songbook
                </Button>
                <Button onClick={() => setActiveTab('academy')} className="text-xs flex items-center gap-1.5">
                  <Guitar className="w-3.5 h-3.5 sonic-accent" />
                  Practice in Academy
                </Button>
              </div>
            </div>

            {/* Core Chord Vocabulary Strip */}
            {coreChordSummary.length > 0 && (
              <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Core Song Chords ({coreChordSummary.length} detected) — sorted by harmonic weight
                  </span>
                  {analysis.capoSuggestion && (
                    <button
                      type="button"
                      onClick={() => setShowCapoShapes(v => !v)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition ${
                        showCapoShapes
                          ? 'pill-active'
                          : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      Guitar Capo {analysis.capoSuggestion.capoFret}:{' '}
                      {analysis.capoSuggestion.mappedChords
                        .slice(0, 4)
                        .map(m => m.shape)
                        .join(' – ')}{' '}
                      ({showCapoShapes ? 'Capo Diagrams ON' : 'Show Open Shapes'})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {coreChordSummary.map(item => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => {
                        setFollowPlayhead(false);
                        setSelectedChord(item);
                        const data = getChordData(item.rootPc, item.qualityId, preferFlats);
                        playChordAudio(data.midiNotes, instrument);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-white/15 bg-black/50 hover:border-cyan-400/60 text-xs font-mono flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <span className="font-black text-white">{item.symbol}</span>
                      <span className="text-cyan-300 text-[10px]">({item.roman})</span>
                      <span className="text-slate-400 text-[10px]">{item.pct}%</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Time-Aligned Chord Timeline */}
            <div ref={chordListRef} className="relative flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
              {analysis.chordTimeline.slice(0, 180).map((c, idx) => {
                const isSelected = displayedChord?.startSec === c.startSec && displayedChord?.symbol === c.symbol;
                return (
                  <button
                    key={`${c.startSec}-${idx}`}
                    ref={isSelected ? activeChordBtnRef : null}
                    type="button"
                    onClick={() => {
                      setSelectedChord(c);
                      setPlayheadSec(c.startSec);
                      if (playing) {
                        void startPlaybackAt(c.startSec);
                      } else {
                        setFollowPlayhead(false);
                        const data = getChordData(c.rootPc, c.qualityId, preferFlats);
                        playChordAudio(data.midiNotes, instrument);
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'pill-active'
                        : c.isBorrowed
                          ? 'border-amber-400/45 bg-amber-500/10 hover:border-amber-300'
                          : 'border-slate-800 bg-black/45 hover:border-cyan-400/50'
                    }`}
                  >
                    <div className="text-xs font-black font-mono text-white">
                      {c.symbol}{' '}
                      <span className="text-[10px] font-semibold text-cyan-300">{c.roman}</span>
                    </div>
                    <div className="text-[9px] font-mono text-slate-400">
                      {formatTime(c.startSec)}
                      {c.isBorrowed ? ' • Color' : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {displayedChord && selectedChordData && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-white/10 items-center">
                <div className="md:col-span-4 space-y-2">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                    {followPlayhead && playing ? 'Live Playhead Voicing' : 'Selected Voicing'} ({formatTime(displayedChord.startSec)})
                  </div>
                  <div className="text-2xl font-black font-mono text-white">
                    {displayedChord.symbol}{' '}
                    <span className="text-base sonic-accent">({displayedChord.roman})</span>
                  </div>
                  {capoFretActive > 0 && (
                    <div className="text-xs font-mono text-emerald-300">
                      Capo Fret {capoFretActive} Shape:{' '}
                      <span className="font-bold">
                        {pitchClassToName(effectiveGuitarRootPc, false)}
                        {displayedChord.qualityId === 'Major'
                          ? ''
                          : displayedChord.qualityId === 'Minor'
                            ? 'm'
                            : displayedChord.qualityId}
                      </span>
                    </div>
                  )}
                  <p className="text-xs text-slate-300">
                    Notes: <span className="font-mono text-white">{selectedChordData.noteNames.join(' – ')}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="neon"
                      onClick={() => playChordAudio(selectedChordData.midiNotes, instrument)}
                      className="text-xs"
                    >
                      Audition Chord
                    </Button>
                    <Button
                      onClick={() => {
                        setLoopEnabled(false);
                        void startPlaybackAt(displayedChord.startSec, { loop: false });
                      }}
                      className="text-xs"
                    >
                      Play From {formatTime(displayedChord.startSec)}
                    </Button>
                  </div>
                </div>
                <div className="md:col-span-3 flex justify-center">
                  {selectedGuitarVoicing && (
                    <GuitarChordSVG voicing={selectedGuitarVoicing} rootPc={effectiveGuitarRootPc} />
                  )}
                </div>
                <div className="md:col-span-5">
                  <PianoKeyboardSVG
                    activeMidiNotes={selectedChordData.midiNotes}
                    rootPc={displayedChord.rootPc}
                    startMidi={48}
                    endMidi={72}
                  />
                </div>
              </div>
            )}
          </Panel>

          {/* 3. SOLO DISSECTOR */}
          <Panel className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Wand2 className="w-4 h-4 sonic-accent" />
                  Solo &amp; Lead Melody Dissector
                </h2>
                <p className="text-[11px] text-slate-400">
                  Set any A–B timestamp window (or click a section above) to extract scale, chord-tone hits, bends, phrasing space, and MIDI.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[11px] font-mono text-slate-300 flex items-center gap-1">
                  A:
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, Math.floor(analysis.durationSec))}
                    step={0.5}
                    value={loopA}
                    onChange={e => setLoopA(Number(e.target.value))}
                    className="w-16 rounded-lg bg-black/60 border border-slate-700 px-2 py-1 text-xs text-white"
                  />
                  s
                </label>
                <label className="text-[11px] font-mono text-slate-300 flex items-center gap-1">
                  B:
                  <input
                    type="number"
                    min={0.5}
                    max={Math.ceil(analysis.durationSec)}
                    step={0.5}
                    value={loopB}
                    onChange={e => setLoopB(Number(e.target.value))}
                    className="w-16 rounded-lg bg-black/60 border border-slate-700 px-2 py-1 text-xs text-white"
                  />
                  s
                </label>
                <Button onClick={() => void handleDissectCustomSolo()} disabled={Boolean(neuralBusy)} className="text-xs">
                  DSP Dissect
                </Button>
                <Button
                  variant="neon"
                  onClick={() => void handleNeuralSoloDissect()}
                  disabled={Boolean(neuralBusy)}
                  className="text-xs flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Neural Solo (ONNX)
                </Button>
                {solo && solo.midiSteps.length > 0 && (
                  <Button onClick={handleExportSoloMidi} className="text-xs flex items-center gap-1">
                    <Download className="w-3.5 h-3.5" />
                    Export MIDI
                  </Button>
                )}
              </div>
            </div>

            {solo && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Detected Scale</div>
                    <div className="text-xs font-bold sonic-accent mt-1">{solo.detectedScale}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {solo.scaleConfidencePct}% fit • {soloEngineLabel}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Chord-Tone Hits</div>
                    <div className="text-lg font-black font-mono text-emerald-300 mt-0.5">{solo.chordToneHitPct}%</div>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Bends / Glides</div>
                    <div className="text-lg font-black font-mono text-amber-300 mt-0.5">{solo.bendsDetected}</div>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Speed / Density</div>
                    <div className="text-lg font-black font-mono text-white mt-0.5">{solo.notesPerSec} n/s</div>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Breathing Space</div>
                    <div className="text-lg font-black font-mono text-sky-300 mt-0.5">{solo.spacePct}%</div>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Climax Peak</div>
                    <div className="text-lg font-black font-mono text-rose-300 mt-0.5">{solo.climaxNote}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {solo.lowestNote}–{solo.highestNote}
                    </div>
                  </div>
                </div>

                {solo.activePitchClasses.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-slate-400">
                      Solo Fretboard Map (Highlighted notes used in {solo.startSec}s–{solo.endSec}s)
                    </div>
                    <GuitarFretboardSVG
                      positions={soloFretPositions}
                      preferFlats={preferFlats}
                    />
                  </div>
                )}
              </div>
            )}
          </Panel>

          {/* 4. MUSICOLOGY ESSAY + HISTORY NOTES + AI Q&A */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                What Makes This Song Great? — Grounded Musicology Breakdown
              </h2>
              {musicologyCards.map(card => (
                <Panel key={card.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{card.title}</h3>
                    <span className="sonic-badge text-[10px] font-mono px-2.5 py-0.5 rounded-full">
                      {card.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{card.body}</p>
                  <ul className="space-y-1 text-[11px] text-slate-300 pl-2 border-l border-cyan-500/30">
                    {card.bullets.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                </Panel>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <Panel className="p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 sonic-accent" />
                  Song History &amp; Studio Notes
                </div>
                <textarea
                  rows={3}
                  value={userNotes}
                  onChange={e => setUserNotes(e.target.value)}
                  placeholder="Add song history, gear notes, album context, or production trivia (included in your report & AI Q&A)..."
                  className="w-full rounded-xl bg-[#060a14] border border-slate-700 p-2.5 text-xs text-white outline-none focus:border-cyan-400"
                />
              </Panel>

              <Panel className="p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Mic className="w-4 h-4 sonic-accent" />
                  Ask Offline AI About This Track
                </div>
                <p className="text-[11px] text-slate-400">
                  Grounded in your extracted chords, BPM, sections, and solo math—works at 0 MB or with your local Qwen 2.5 / SmolLM2 pack.
                </p>

                {qaHistory.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {qaHistory.map((item, idx) => (
                      <div key={idx} className="space-y-1 text-xs">
                        <div className="font-semibold text-cyan-300">You: {item.q}</div>
                        <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 text-slate-200 leading-relaxed">
                          {item.a}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={e => void handleAskTrackQa(e)} className="flex gap-2">
                  <input
                    value={qaInput}
                    onChange={e => setQaInput(e.target.value)}
                    placeholder="e.g., Why does the chorus hit so hard? How is the solo built?"
                    className="flex-1 rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <Button type="submit" variant="neon" disabled={qaBusy || !qaInput.trim()} className="text-xs flex items-center gap-1">
                    <Send className="w-3.5 h-3.5" />
                    {qaBusy ? '...' : 'Ask'}
                  </Button>
                </form>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
