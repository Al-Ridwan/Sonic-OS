import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  Volume2,
  CheckCircle2,
  RotateCcw,
  Music,
  BookOpen,
  FileCode2,
  Compass,
  Upload,
  BookmarkPlus,
  Trash2,
  Mic,
  MicOff,
  Keyboard,
} from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import {
  KALIMBA_QWERTY_KEYS,
  matchKalimbaMicTine,
  playKalimbaChordVoicing,
  playKalimbaIndexNotes,
  playKalimbaTine,
  scheduleKalimbaSequence,
  scheduleKalimbaTuneSweep,
  stepFlashMs,
} from '../../audio/kalimbaEngine';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { KalimbaSVG } from '../../components/KalimbaSVG';
import { Button, Knob, Notice, Panel, Select, Transport } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';
import {
  KALIMBA_17C_CHORDS,
  KALIMBA_KTAB_SONGS,
  KALIMBA_LAYOUTS,
  KALIMBA_LESSONS,
  parseKalimbaTab,
  type KalimbaChordVoicing,
  type KalimbaLayoutId,
  type KalimbaStep,
  type KalimbaTier,
  type KalimbaTine,
} from '../../theory/kalimba';
import { freqToNoteInfo } from '../../theory/notes';

const MASTERY_STORAGE_KEY = 'sonic-os-kalimba-mastery-v1';
const SAVED_KTABS_STORAGE_KEY = 'sonic-os-kalimba-saved-tabs-v1';

interface SavedKtab {
  id: string;
  title: string;
  bpm: number;
  tab: string;
}

export const KalimbaView: React.FC = () => {
  const { a4Hz, openTunerPreset } = useStudio();
  const [layoutId, setLayoutId] = useState<KalimbaLayoutId>('17-c');
  const [subTab, setSubTab] = useState<'chords' | 'lessons' | 'ktab' | 'guide'>('lessons');
  const [lessonTierFilter, setLessonTierFilter] = useState<'All' | KalimbaTier>('All');
  const [showNoteNames, setShowNoteNames] = useState(true);
  const [activeIndices, setActiveIndices] = useState<number[]>([]);
  const [micActive, setMicActive] = useState(false);
  const [micDetectedLabel, setMicDetectedLabel] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [qwertyEnabled, setQwertyEnabled] = useState(true);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micStartingRef = useRef(false);
  const micRafRef = useRef<number>(0);
  const lastMicHitRef = useRef<{ idx: number; ts: number }>({ idx: -1, ts: 0 });
  const a4Ref = useRef(a4Hz);
  const layoutIdRef = useRef(layoutId);
  a4Ref.current = a4Hz;
  layoutIdRef.current = layoutId;

  // Chords state
  const [chordCat, setChordCat] = useState<string>('All');
  const [selectedChord, setSelectedChord] = useState<KalimbaChordVoicing>(KALIMBA_17C_CHORDS[0]);

  // Lessons state
  const [selectedLessonId, setSelectedLessonId] = useState<string>(KALIMBA_LESSONS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [hitInStep, setHitInStep] = useState<Set<number>>(new Set());
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [demoRunning, setDemoRunning] = useState(false);
  const [tempoScale, setTempoScale] = useState(1.0);

  // KTab Player state
  const [ktabTitle, setKtabTitle] = useState(KALIMBA_KTAB_SONGS[0].title);
  const [ktabText, setKtabText] = useState(KALIMBA_KTAB_SONGS[0].tab);
  const [ktabBpm, setKtabBpm] = useState(KALIMBA_KTAB_SONGS[0].bpm);
  const [ktabPlaying, setKtabPlaying] = useState(false);
  const [ktabStepIdx, setKtabStepIdx] = useState(-1);
  const [savedKtabs, setSavedKtabs] = useState<SavedKtab[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KTABS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedKtab[]) : [];
    } catch {
      return [];
    }
  });
  const [ktabNotice, setKtabNotice] = useState<string | null>(null);
  const ktabFileRef = useRef<HTMLInputElement | null>(null);

  useSyncRefresh(() => {
    try {
      const masteryRaw = localStorage.getItem(MASTERY_STORAGE_KEY);
      setCompletedIds(masteryRaw ? (JSON.parse(masteryRaw) as string[]) : []);
    } catch {
      setCompletedIds([]);
    }
    try {
      const tabsRaw = localStorage.getItem(SAVED_KTABS_STORAGE_KEY);
      setSavedKtabs(tabsRaw ? (JSON.parse(tabsRaw) as SavedKtab[]) : []);
    } catch {
      setSavedKtabs([]);
    }
  });

  const timersRef = useRef<number[]>([]);

  const layout = KALIMBA_LAYOUTS[layoutId];
  const selectedLesson =
    KALIMBA_LESSONS.find(l => l.id === selectedLessonId) ?? KALIMBA_LESSONS[0];
  const parsedKtabSteps = useMemo(
    () => parseKalimbaTab(ktabText, layoutId),
    [ktabText, layoutId]
  );

  const clearPlaybackTimers = () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
    setDemoRunning(false);
    setKtabPlaying(false);
    setKtabStepIdx(-1);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach(id => window.clearTimeout(id));
    };
  }, []);

  const flashTines = (indices: number[], ms = 420) => {
    setActiveIndices(prev => Array.from(new Set([...prev, ...indices])));
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter(t => t !== id);
      setActiveIndices(prev => prev.filter(i => !indices.includes(i)));
    }, ms);
    timersRef.current.push(id);
  };

  const markLessonComplete = (id: string) => {
    setCompletedIds(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handlePluckRef = useRef<(tine: KalimbaTine, silent?: boolean) => void>(() => {});

  const handlePluckTine = (tine: KalimbaTine, silent = false) => {
    if (!silent) {
      playKalimbaTine(tine);
    }
    flashTines([tine.index], 340);

    // Wait-Mode verification when in Lessons tab
    if (subTab === 'lessons' && !demoRunning && layoutId === '17-c') {
      const target = selectedLesson.steps[stepIdx];
      if (!target) return;
      if (target.tineIndices.includes(tine.index)) {
        const nextHit = new Set(hitInStep);
        nextHit.add(tine.index);
        const allHit = target.tineIndices.every(req => nextHit.has(req));
        if (allHit) {
          setHitInStep(new Set());
          if (stepIdx + 1 >= selectedLesson.steps.length) {
            markLessonComplete(selectedLesson.id);
            setStepIdx(0);
          } else {
            setStepIdx(stepIdx + 1);
          }
        } else {
          setHitInStep(nextHit);
        }
      }
    }
  };
  handlePluckRef.current = handlePluckTine;

  // QWERTY laptop keyboard playability for Kalimba
  useEffect(() => {
    if (!qwertyEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = KALIMBA_QWERTY_KEYS.indexOf(e.key.toLowerCase());
      if (idx >= 0 && idx < layout.tines.length) {
        e.preventDefault();
        handlePluckRef.current(layout.tines[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qwertyEnabled, layout]);

  const stopKalimbaMic = () => {
    cancelAnimationFrame(micRafRef.current);
    try {
      micSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    micSourceRef.current = null;
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    micStreamRef.current = null;
    setMicActive(false);
    setMicDetectedLabel(null);
  };

  const toggleKalimbaMic = async () => {
    if (micActive) {
      stopKalimbaMic();
      return;
    }
    if (micStartingRef.current) return;
    micStartingRef.current = true;
    setMicError(null);
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      micStreamRef.current = stream;
      const src = ctx.createMediaStreamSource(stream);
      micSourceRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setMicActive(true);

      const tick = () => {
        if (!micStreamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const pitch = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (pitch.freq && pitch.rms > 0.02) {
          const info = freqToNoteInfo(pitch.freq, a4Ref.current, false);
          setMicDetectedLabel(`${info.note}${info.octave}`);
          const matchedTine = matchKalimbaMicTine(layoutIdRef.current, info.midi, info.cents);
          if (matchedTine) {
            const now = performance.now();
            if (
              lastMicHitRef.current.idx !== matchedTine.index ||
              now - lastMicHitRef.current.ts > 340
            ) {
              lastMicHitRef.current = { idx: matchedTine.index, ts: now };
              handlePluckRef.current(matchedTine, true);
            }
          }
        }
        micRafRef.current = requestAnimationFrame(tick);
      };
      micRafRef.current = requestAnimationFrame(tick);
    } catch {
      stopKalimbaMic();
      setMicError('Microphone access denied or unavailable. Allow mic permission to use Real Kalimba Mic.');
    } finally {
      micStartingRef.current = false;
    }
  };

  useEffect(() => {
    return () => {
      stopKalimbaMic();
    };
  }, []);

  const playChordVoicing = (chord: KalimbaChordVoicing, glideMs = 55) => {
    setSelectedChord(chord);
    playKalimbaChordVoicing(layout.tines, chord, glideMs);
    flashTines(chord.tineIndices, 750);
  };

  const playStepsSequence = (
    steps: KalimbaStep[],
    bpm: number,
    onStep: (idx: number) => void,
    onFinish: () => void,
    overrideTines?: KalimbaTine[]
  ) => {
    clearPlaybackTimers();
    const ids = scheduleKalimbaSequence(
      steps,
      bpm,
      overrideTines ?? layout.tines,
      (idx, st) => {
        onStep(idx);
        flashTines(st.tineIndices, stepFlashMs(st, bpm));
      },
      onFinish
    );
    timersRef.current.push(...ids);
  };

  const handlePlayLessonDemo = () => {
    if (demoRunning) {
      clearPlaybackTimers();
      return;
    }
    setLayoutId('17-c');
    playStepsSequence(
      selectedLesson.steps,
      Math.round(selectedLesson.bpm * tempoScale),
      idx => setStepIdx(idx),
      () => {
        setDemoRunning(false);
        setStepIdx(0);
      },
      KALIMBA_LAYOUTS['17-c'].tines
    );
    setDemoRunning(true);
  };

  const handlePlayKtab = () => {
    if (ktabPlaying) {
      clearPlaybackTimers();
      return;
    }
    if (parsedKtabSteps.length === 0) return;
    playStepsSequence(
      parsedKtabSteps,
      ktabBpm,
      idx => setKtabStepIdx(idx),
      () => {
        setKtabPlaying(false);
        setKtabStepIdx(-1);
      }
    );
    setKtabPlaying(true);
  };

  const persistSavedKtabs = (next: SavedKtab[]) => {
    setSavedKtabs(next);
    try {
      localStorage.setItem(SAVED_KTABS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveCurrentKtab = () => {
    const cleanTab = ktabText.trim();
    if (!cleanTab) return;
    const title = ktabTitle.trim() || `My Kalimba Tab ${savedKtabs.length + 1}`;
    const entry: SavedKtab = {
      id: `user-ktab-${Date.now()}`,
      title,
      bpm: ktabBpm,
      tab: cleanTab,
    };
    persistSavedKtabs([entry, ...savedKtabs]);
    setKtabNotice(`Saved "${title}" offline to My Saved Tabs!`);
  };

  const handleDeleteSavedKtab = (id: string) => {
    persistSavedKtabs(savedKtabs.filter(t => t.id !== id));
  };

  const handleImportKtabFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '').trim();
      if (content) {
        clearPlaybackTimers();
        const baseName = file.name.replace(/\.[^.]+$/, '');
        setKtabTitle(baseName);
        setKtabText(content);
        setKtabNotice(`Imported "${file.name}" — ready to play or save!`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTuneSweep = () => {
    clearPlaybackTimers();
    const ids = scheduleKalimbaTuneSweep(layout.tines, t => {
      flashTines([t.index], 260);
    });
    timersRef.current.push(...ids);
  };

  // Determine which tines should glow in cyan as guides
  const highlightedIndices = useMemo(() => {
    if (subTab === 'chords' && layoutId === '17-c') {
      return selectedChord.tineIndices;
    }
    if (subTab === 'lessons' && layoutId === '17-c') {
      return selectedLesson.steps[stepIdx]?.tineIndices ?? [];
    }
    if (subTab === 'ktab' && ktabStepIdx >= 0) {
      return parsedKtabSteps[ktabStepIdx]?.tineIndices ?? [];
    }
    return [];
  }, [subTab, layoutId, selectedChord, selectedLesson, stepIdx, ktabStepIdx, parsedKtabSteps]);

  const filteredChords = useMemo(() => {
    if (chordCat === 'All') return KALIMBA_17C_CHORDS;
    return KALIMBA_17C_CHORDS.filter(c => c.category === chordCat);
  }, [chordCat]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            Kalimba Studio &amp; Interactive Coach
          </h1>
          <p className="text-xs text-slate-400">
            Playable 17-Key &amp; 21-Key thumb piano, 18 glissando chords, 5-tier 20-lesson mastery course, 25 KTab songs &amp; complete guide
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={layoutId}
            onChange={e => {
              clearPlaybackTimers();
              setLayoutId(e.target.value as KalimbaLayoutId);
            }}
          >
            {Object.values(KALIMBA_LAYOUTS).map(l => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>

          <Button onClick={() => setShowNoteNames(v => !v)}>
            {showNoteNames ? 'Numbers + Notes' : 'Numbers Only'}
          </Button>

          <Button
            variant="mic"
            active={micActive}
            onClick={toggleKalimbaMic}
            title="Play your real physical kalimba into the mic to advance Wait-Mode lessons hands-free"
          >
            {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {micActive ? `Mic Live${micDetectedLabel ? ` (${micDetectedLabel})` : ''}` : 'Real Kalimba Mic'}
          </Button>

          <Button
            variant="toggle"
            active={qwertyEnabled}
            onClick={() => setQwertyEnabled(v => !v)}
            title="Play kalimba with laptop QWERTY keys (G=C4, F/H=D4/E4, A..; + QWER/UIO)"
          >
            <Keyboard className="w-3.5 h-3.5" />
            {qwertyEnabled ? 'QWERTY On' : 'QWERTY Off'}
          </Button>

          <Button
            onClick={handleTuneSweep}
            className="border-fuchsia-500/40 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-fuchsia-200 flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Tune Sweep
          </Button>
        </div>
      </div>

      {/* Interactive Kalimba Board */}
      {micError && <Notice className="border-amber-400/40 bg-amber-500/10 text-amber-200">{micError}</Notice>}
      <Panel className="p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">
            Tap any tine to pluck &bull;{' '}
            <span className="text-cyan-300 font-semibold">Cyan = Target / Chord Tines</span> &bull;{' '}
            <span className="text-emerald-300 font-semibold">Green = Plucked</span>
          </span>
          <span className="font-mono text-[11px] text-fuchsia-300">
            {layout.keyLabel} • {layout.tines.length} Tines
          </span>
        </div>

        <KalimbaSVG
          tines={layout.tines}
          highlightedIndices={highlightedIndices}
          activeIndices={activeIndices}
          onPluckTine={handlePluckTine}
          showNoteNames={showNoteNames}
        />
      </Panel>

      {/* Sub-tab Switcher */}
      <Panel subtle className="p-1 inline-flex flex-wrap gap-1">
        <Button
          variant="tab"
          active={subTab === 'chords'}
          onClick={() => {
            clearPlaybackTimers();
            setSubTab('chords');
          }}
        >
          <Music className="w-3.5 h-3.5" />
          Chords &amp; Glissando ({KALIMBA_17C_CHORDS.length})
        </Button>
        <Button
          variant="tab"
          active={subTab === 'lessons'}
          onClick={() => {
            clearPlaybackTimers();
            setSubTab('lessons');
          }}
        >
          <BookOpen className="w-3.5 h-3.5" />
          20-Lesson Mastery ({completedIds.length}/{KALIMBA_LESSONS.length})
        </Button>
        <Button
          variant="tab"
          active={subTab === 'ktab'}
          onClick={() => {
            clearPlaybackTimers();
            setSubTab('ktab');
          }}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          25 KTab Songs &amp; Player
        </Button>
        <Button
          variant="tab"
          active={subTab === 'guide'}
          onClick={() => {
            clearPlaybackTimers();
            setSubTab('guide');
          }}
        >
          <Compass className="w-3.5 h-3.5" />
          Complete Guide
        </Button>
      </Panel>

      {/* SUB-TAB 1: CHORDS & GLISSANDO FINDER */}
      {subTab === 'chords' && (
        <div className="space-y-4">
          {/* Active Chord Detail Card */}
          <Panel className="p-4 flex flex-wrap items-center justify-between gap-4 border border-cyan-500/25">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-black text-cyan-300">{selectedChord.symbol}</span>
                <span className="text-sm font-semibold text-white">{selectedChord.name}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-200 font-semibold">
                  {selectedChord.thumbTechnique}
                </span>
              </div>
              <div className="text-xs font-mono text-emerald-300">
                Jianpu Tines: {selectedChord.jianpu} &nbsp;|&nbsp; Notes:{' '}
                {selectedChord.tineIndices
                  .map(i => KALIMBA_LAYOUTS['17-c'].tines[i]?.noteName)
                  .join(' – ')}
              </div>
              <p className="text-xs text-slate-300 max-w-2xl">{selectedChord.tip}</p>
            </div>

            <div className="flex gap-2">
              <Button variant="neon" onClick={() => playChordVoicing(selectedChord, 48)}>
                <Play className="w-3.5 h-3.5" />
                Glide Chord
              </Button>
              <Button
                onClick={() => playChordVoicing(selectedChord, 175)}
                className="px-3.5 py-2"
              >
                Slow Arpeggio
              </Button>
            </div>
          </Panel>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Triad', '7th & Lush', 'Sus & Add9', 'Split-Thumb'].map(cat => (
              <Button
                key={cat}
                variant="pill"
                active={chordCat === cat}
                onClick={() => setChordCat(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>

          {/* Chord Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredChords.map(chord => {
              const active = chord.id === selectedChord.id;
              return (
                <button
                  key={chord.id}
                  onClick={() => {
                    if (layoutId !== '17-c') setLayoutId('17-c');
                    playChordVoicing(chord, 52);
                  }}
                  className={`text-left rounded-2xl p-3.5 border transition cursor-pointer ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/12 shadow-[0_0_16px_rgba(0,240,255,0.18)]'
                      : 'glass border-slate-800 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-base font-black text-white">{chord.symbol}</span>
                    <span className="text-[10px] font-mono text-fuchsia-300">{chord.category}</span>
                  </div>
                  <div className="text-xs font-mono text-cyan-300 mt-1">{chord.jianpu}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{chord.thumbTechnique}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: 8-LESSON INTERACTIVE KALIMBA COACH */}
      {subTab === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Lesson Selector */}
          <Panel className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Progressive Curriculum
              </h2>
              <span className="text-[11px] font-mono text-emerald-300">
                {Math.round((completedIds.length / KALIMBA_LESSONS.length) * 100)}% Mastered
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                style={{ width: `${(completedIds.length / KALIMBA_LESSONS.length) * 100}%` }}
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  'All',
                  'Tier 1: Foundations',
                  'Tier 2: Chords & Glissando',
                  'Tier 3: Expression & Rhythm',
                  'Tier 4: Folk & Ballads',
                  'Tier 5: Concert Mastery',
                ] as const
              ).map(t => (
                <Button
                  key={t}
                  variant="pill"
                  active={lessonTierFilter === t}
                  onClick={() => setLessonTierFilter(t)}
                  className="px-2 py-0.5 rounded-md text-[10px]"
                >
                  {t === 'All' ? 'All (20)' : t.split(':')[0]}
                </Button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
              {KALIMBA_LESSONS.filter(
                l => lessonTierFilter === 'All' || l.tier === lessonTierFilter
              ).map(lesson => {
                const selected = lesson.id === selectedLesson.id;
                const done = completedIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    onClick={() => {
                      clearPlaybackTimers();
                      setLayoutId('17-c');
                      setSelectedLessonId(lesson.id);
                      setStepIdx(0);
                      setHitInStep(new Set());
                    }}
                    className={`w-full text-left rounded-xl p-2.5 border transition cursor-pointer ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/12'
                        : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider text-fuchsia-300 font-semibold">
                        {lesson.tier}
                      </span>
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-xs font-bold text-white mt-0.5">{lesson.title}</div>
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* Active Lesson Workspace */}
          <Panel className="lg:col-span-2 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">{selectedLesson.title}</h2>
                <p className="text-xs text-slate-400 mt-0.5">{selectedLesson.subtitle}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={tempoScale}
                  onChange={e => setTempoScale(Number(e.target.value))}
                  className="border-slate-700 px-2.5 text-slate-200"
                >
                  <option value={0.6}>60% Slow</option>
                  <option value={0.8}>80% Practice</option>
                  <option value={1.0}>100% Tempo</option>
                  <option value={1.2}>120% Fast</option>
                </Select>
                <Transport
                  playing={demoRunning}
                  onToggle={handlePlayLessonDemo}
                  playLabel="Watch & Hear Demo"
                  stopLabel="Stop Demo"
                  className="px-3.5 py-1.5"
                />
                <Button
                  onClick={() => {
                    clearPlaybackTimers();
                    setStepIdx(0);
                    setHitInStep(new Set());
                  }}
                  className="px-2.5 text-slate-300"
                  title="Restart Wait Mode"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Wait-Mode Live Step Strip */}
            <div className="rounded-xl bg-[#060a14] border border-cyan-500/25 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-300 font-semibold">
                  Wait Mode: Step {stepIdx + 1} of {selectedLesson.steps.length} — Pluck the glowing cyan tine(s) above!
                </span>
                <span className="font-mono text-fuchsia-300">
                  {selectedLesson.steps[stepIdx]?.hint}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selectedLesson.steps.map((st, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setStepIdx(idx);
                      setHitInStep(new Set());
                      playKalimbaIndexNotes(layout.tines, st.tineIndices, 45);
                      flashTines(st.tineIndices, 400);
                    }}
                    className={`px-2 py-1 rounded-lg font-mono text-xs border cursor-pointer transition ${
                      idx === stepIdx
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-bold'
                        : idx < stepIdx
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400'
                    }`}
                  >
                    {st.jianpu}
                  </button>
                ))}
              </div>
            </div>

            {/* KTab Sheet */}
            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Kalimba Number Notation (KTab)
              </div>
              <div className="font-mono text-xs text-slate-200 leading-relaxed">
                {selectedLesson.ktab}
              </div>
            </div>

            {/* Pro Kalimba Secret */}
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                Pro Kalimba Secret
              </div>
              <p className="text-xs text-amber-100/90 leading-relaxed">
                {selectedLesson.proSecret}
              </p>
            </div>
          </Panel>
        </div>
      )}

      {/* SUB-TAB 3: 25-SONG KTAB LIBRARY & UNIVERSAL PLAYER */}
      {subTab === 'ktab' && (
        <div className="space-y-4">
          {/* Universal KTab Player, File Importer & Save-Offline Bar (at top for instant visibility) */}
          <Panel className="p-4 space-y-3 border border-cyan-500/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Universal KTab Player &amp; Importer
                </h2>
                <p className="text-xs text-slate-400">
                  Paste numbered tabs (e.g. <code className="text-cyan-300">1 3 5 1&apos; (1 3 5)</code>) or import a <code className="text-cyan-300">.txt</code> file, then save them offline!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={ktabFileRef}
                  type="file"
                  accept=".txt,.ktab,.tab,.md"
                  onChange={handleImportKtabFile}
                  className="hidden"
                />
                <Button variant="accent" onClick={() => ktabFileRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" />
                  Import .txt File
                </Button>
                <Button
                  variant="success"
                  onClick={handleSaveCurrentKtab}
                  disabled={!ktabText.trim()}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save Tab Offline
                </Button>
              </div>
            </div>

            {ktabNotice && <Notice>{ktabNotice}</Notice>}

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={ktabTitle}
                onChange={e => setKtabTitle(e.target.value)}
                placeholder="Song title..."
                className="flex-1 min-w-[180px] rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-cyan-400"
              />
              <span className="text-[11px] text-slate-400">
                Use <code className="text-cyan-300">&apos;</code> or <code className="text-cyan-300">*</code> for high octaves, <code className="text-cyan-300">(1 3 5)</code> for chords.
              </span>
            </div>

            <textarea
              value={ktabText}
              onChange={e => {
                clearPlaybackTimers();
                setKtabText(e.target.value);
              }}
              rows={3}
              placeholder="Paste kalimba numbers here: 1 2 3 5 1' (1 3 5)..."
              className="w-full rounded-xl bg-[#060a14] border border-cyan-500/30 p-3 font-mono text-sm text-cyan-100 outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Transport
                  playing={ktabPlaying}
                  onToggle={handlePlayKtab}
                  playLabel={`Play & Animate (${parsedKtabSteps.length} steps)`}
                  stopLabel="Stop KTab"
                  disabled={parsedKtabSteps.length === 0}
                />

                <Knob
                  label={`BPM: ${ktabBpm}`}
                  value={ktabBpm}
                  min={50}
                  max={160}
                  onChange={setKtabBpm}
                  inputClassName="accent-cyan-400"
                />
              </div>
            </div>
          </Panel>

          {/* My Saved Offline KTabs */}
          {savedKtabs.length > 0 && (
            <Panel className="p-4 space-y-2.5 border border-emerald-500/25">
              <h2 className="text-sm font-bold text-emerald-300">
                My Saved Kalimba Tabs ({savedKtabs.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {savedKtabs.map(saved => (
                  <div
                    key={saved.id}
                    className="rounded-xl p-3 border border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between gap-2"
                  >
                    <button
                      onClick={() => {
                        clearPlaybackTimers();
                        setLayoutId('17-c');
                        setKtabTitle(saved.title);
                        setKtabText(saved.tab);
                        setKtabBpm(saved.bpm);
                      }}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-white">{saved.title}</div>
                      <div className="text-[11px] text-slate-400">{saved.bpm} BPM &bull; Saved Offline</div>
                    </button>
                    <button
                      onClick={() => handleDeleteSavedKtab(saved.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                      title="Delete saved tab"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {/* 25 Public-Domain KTab Song Cards */}
          <Panel className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">
                  25 Famous Public-Domain Kalimba KTab Songs
                </h2>
                <p className="text-xs text-slate-400">
                  Click any song to load its Jianpu number tab into the player above (45 total Kalimba pieces with the 20 Coach lessons)
                </p>
              </div>
              <span className="text-[11px] font-mono text-cyan-300">
                Loaded: {ktabTitle}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {KALIMBA_KTAB_SONGS.map(song => {
                const active = song.title === ktabTitle;
                return (
                  <button
                    key={song.id}
                    onClick={() => {
                      clearPlaybackTimers();
                      setLayoutId('17-c');
                      setKtabTitle(song.title);
                      setKtabText(song.tab);
                      setKtabBpm(song.bpm);
                      setKtabNotice(null);
                    }}
                    className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/12'
                        : 'border-slate-800 bg-slate-900/50 hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{song.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 shrink-0">
                        {song.difficulty}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {song.genre} &bull; {song.bpm} BPM
                    </div>
                  </button>
                );
              })}
            </div>
          </Panel>
        </div>
      )}

      {/* SUB-TAB 4: COMPLETE KALIMBA GUIDE */}
      {subTab === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel className="p-4 space-y-2">
            <h2 className="text-sm font-bold text-cyan-300">
              1. Holding, Posture &amp; Thumbnail Angle
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Cradle the kalimba lightly between both palms with your index fingers resting along the
              upper sides and your middle fingers hovering behind the back sound holes. Keep your
              thumbnails trimmed to <strong>1–2 mm past the fingertip</strong>. Glide downward off
              the tip of each tine at a slight angle rather than pushing straight down — this
              produces a pure, ringing bell tone with zero metallic buzz.
            </p>
          </Panel>

          <Panel className="p-4 space-y-2">
            <h2 className="text-sm font-bold text-fuchsia-300">
              2. Reading Jianpu Number Notation (KTab)
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Kalimba tabs use universal numbers: <code className="text-cyan-200">1=C, 2=D, 3=E, 4=F, 5=G, 6=A, 7=B</code>.
              One dot (<code className="text-cyan-200">1•</code> or <code className="text-cyan-200">1&apos;</code>) means
              one octave higher (C5); two dots (<code className="text-cyan-200">1••</code> or <code className="text-cyan-200">1&apos;&apos;</code>)
              mean two octaves higher (C6). Parentheses like{' '}
              <code className="text-emerald-300">(1 3 5)</code> mean pluck or glide those tines together as a chord.
            </p>
          </Panel>

          <Panel className="p-4 space-y-2">
            <h2 className="text-sm font-bold text-emerald-300">
              3. The Alternating-Tine Chord Secret
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Because kalimba tines alternate Left and Right as the scale ascends, every adjacent
              tine on the <em>same side</em> skips a scale degree (1–3–5–7 on the right, 2–4–6–1• on
              the left). That means <strong>every diatonic triad is 3 adjacent tines</strong> and{' '}
              <strong>every 7th chord is 4 adjacent tines</strong> on one thumb! Just sweep your
              thumb smoothly outward like a miniature harp.
            </p>
          </Panel>

          <Panel className="p-4 space-y-2">
            <h2 className="text-sm font-bold text-amber-300">
              4. Tuning Your Real Kalimba &amp; Fixing Buzz
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Use a small tuning hammer: tap the <strong>top of a tine downward</strong> (making it
              longer) to <strong>lower</strong> the pitch; tap the <strong>bottom tip upward</strong>{' '}
              (making it shorter) to <strong>raise</strong> the pitch. If a high outer tine sounds
              dead or buzzes, wiggle it gently left-to-right to reseat it against the bridge bar.
            </p>
            <Button
              variant="neon"
              onClick={() => openTunerPreset('kalimba-17c')}
              className="px-3.5 py-1.5 mt-1"
            >
              Open Kalimba 17-Key Tuner →
            </Button>
          </Panel>
        </div>
      )}
    </div>
  );
};
