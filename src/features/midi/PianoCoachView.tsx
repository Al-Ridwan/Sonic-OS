import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Usb,
  Play,
  Square,
  RotateCcw,
  Upload,
  Download,
  Circle,
  Sparkles,
  GraduationCap,
  CheckCircle2,
  Award,
  Lightbulb,
} from 'lucide-react';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useApp } from '../../context/AppContext';
import { identifyChords } from '../../theory/chords';
import { downloadMidiFile, type MidiChordEvent } from '../../theory/midiExport';
import { parseMidiFileBytes } from '../../theory/midiImport';
import { mod12, pitchClassToName } from '../../theory/notes';
import {
  PIANO_CURRICULUM,
  PRO_SECRETS,
  TIER_META,
  type CurriculumTier,
  type LessonStep,
  type PianoLesson,
} from '../../theory/pianoCurriculum';

const COMPLETED_KEY = 'sonic-os-piano-mastery-v1';

function loadCompletedIds(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function midiNoteLabel(midi: number): string {
  return `${pitchClassToName(mod12(midi), false)}${Math.floor(midi / 12) - 1}`;
}

const PIANO_QWERTY_OFFSETS: Record<string, number> = {
  a: 0, // C
  w: 1, // C#
  s: 2, // D
  e: 3, // D#
  d: 4, // E
  f: 5, // F
  t: 6, // F#
  g: 7, // G
  y: 8, // G#
  h: 9, // A
  u: 10, // A#
  j: 11, // B
  k: 12, // C+1
  o: 13, // C#+1
  l: 14, // D+1
  p: 15, // D#+1
  ';': 16, // E+1
};

export const PianoCoachView: React.FC = () => {
  const {
    bpm,
    midiConnected,
    midiInputs,
    midiOutputs,
    selectedMidiOutputId,
    setSelectedMidiOutputId,
    activeMidiNotes,
    sustainDown,
    lastMidiEvent,
    midiError,
    connectGlobalMidi,
    disconnectGlobalMidi,
    sendChordToMidiOut,
    sendToTransposer,
  } = useApp();

  const [mode, setMode] = useState<'coach' | 'freeplay'>('coach');
  const [selectedTier, setSelectedTier] = useState<CurriculumTier | 'all'>(1);
  const [lessons, setLessons] = useState<PianoLesson[]>(PIANO_CURRICULUM);
  const [lessonId, setLessonId] = useState(PIANO_CURRICULUM[0].id);
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedIds());
  const [stepIdx, setStepIdx] = useState(0);
  const [hits, setHits] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [pianoRange, setPianoRange] = useState<'88' | '61' | '49'>('88');
  const [clickedNotes, setClickedNotes] = useState<number[]>([]);
  const [qwertyOctave, setQwertyOctave] = useState<number>(4);

  // Live MIDI Recorder state
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState<{ midi: number; beat: number }[]>([]);
  const [quantize, setQuantize] = useState<'off' | '1/8' | '1/16'>('1/8');
  const recStartRef = useRef<number>(0);

  // Imported .mid summary
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [extractedChords, setExtractedChords] = useState<string[]>([]);

  const demoTimerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(COMPLETED_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore
    }
  }, [completedIds]);

  const tierLessons = useMemo(
    () => (selectedTier === 'all' ? lessons : lessons.filter(l => l.tier === selectedTier)),
    [lessons, selectedTier]
  );

  const activeLesson = lessons.find(l => l.id === lessonId) ?? tierLessons[0] ?? lessons[0];
  const currentStep = activeLesson.steps[stepIdx];
  const proSecret = activeLesson.proSecret ?? PRO_SECRETS[activeLesson.id];

  const combinedPlayed = useMemo(
    () => Array.from(new Set([...activeMidiNotes, ...clickedNotes])).sort((a, b) => a - b),
    [activeMidiNotes, clickedNotes]
  );

  const liveChordMatches = useMemo(() => {
    if (combinedPlayed.length < 2) return [];
    const pcs = combinedPlayed.map(mod12);
    return identifyChords(pcs, mod12(combinedPlayed[0]), false);
  }, [combinedPlayed]);

  // Wait-Mode Coach: advance when all target MIDI notes in currentStep are pressed
  useEffect(() => {
    if (mode !== 'coach' || completed || !currentStep) return;
    const allHit = currentStep.midiNotes.every(target => combinedPlayed.includes(target));
    if (allHit) {
      setHits(h => h + 1);
      if (stepIdx + 1 >= activeLesson.steps.length) {
        setCompleted(true);
        setCompletedIds(prev => (prev.includes(activeLesson.id) ? prev : [...prev, activeLesson.id]));
      } else {
        setStepIdx(s => s + 1);
      }
      setClickedNotes([]);
    }
  }, [combinedPlayed, mode, completed, currentStep, stepIdx, activeLesson]);

  // Capture live MIDI events into Recorder when recording
  useEffect(() => {
    if (!recording || !lastMidiEvent || lastMidiEvent.type !== 'on') return;
    const elapsedSec = (performance.now() - recStartRef.current) / 1000;
    let beat = elapsedSec * (bpm / 60);
    if (quantize === '1/8') beat = Math.round(beat * 2) / 2;
    if (quantize === '1/16') beat = Math.round(beat * 4) / 4;
    setRecorded(prev => [...prev, { midi: lastMidiEvent.midi, beat }]);
  }, [lastMidiEvent, recording, bpm, quantize]);

  const stopDemo = () => {
    if (demoTimerRef.current) window.clearTimeout(demoTimerRef.current);
    demoTimerRef.current = null;
    setDemoPlaying(false);
  };

  useEffect(() => {
    return () => stopDemo();
  }, []);

  const selectLesson = (id: string) => {
    stopDemo();
    setLessonId(id);
    setStepIdx(0);
    setCompleted(false);
  };

  const playDemo = () => {
    stopDemo();
    setDemoPlaying(true);
    setCompleted(false);
    let i = 0;

    const runStep = () => {
      if (i >= activeLesson.steps.length) {
        setDemoPlaying(false);
        return;
      }
      const st = activeLesson.steps[i];
      setStepIdx(i);
      playChordAudio(st.midiNotes, 'piano', Math.max(0.7, (60 / activeLesson.bpm) * st.beats * 1.1));
      sendChordToMidiOut(st.midiNotes, (60000 / activeLesson.bpm) * st.beats);
      i++;
      demoTimerRef.current = window.setTimeout(runStep, (60000 / activeLesson.bpm) * st.beats);
    };

    runStep();
  };

  const handleKeyTapRef = useRef<(midi: number) => void>(() => {});
  const handleKeyTap = (midi: number) => {
    playSingleNote(midi, 'piano', 2.2);
    sendChordToMidiOut([midi], 600);
    if (recording) {
      const elapsedSec = (performance.now() - recStartRef.current) / 1000;
      let beat = elapsedSec * (bpm / 60);
      if (quantize === '1/8') beat = Math.round(beat * 2) / 2;
      if (quantize === '1/16') beat = Math.round(beat * 4) / 4;
      setRecorded(prev => [...prev, { midi, beat }]);
    }
    setClickedNotes(prev => (prev.includes(midi) ? prev.filter(m => m !== midi) : [...prev, midi]));
    window.setTimeout(() => {
      setClickedNotes(prev => prev.filter(m => m !== midi));
    }, 650);
  };
  handleKeyTapRef.current = handleKeyTap;

  // Laptop QWERTY piano playability (A–; = C..E, Z/X = octave down/up)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'z') {
        setQwertyOctave(o => Math.max(2, o - 1));
        return;
      }
      if (k === 'x') {
        setQwertyOctave(o => Math.min(6, o + 1));
        return;
      }
      const offset = PIANO_QWERTY_OFFSETS[k];
      if (offset !== undefined) {
        e.preventDefault();
        const midi = (qwertyOctave + 1) * 12 + offset;
        handleKeyTapRef.current(midi);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qwertyOctave]);

  const handleImportMidiFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result as ArrayBuffer);
      const parsed = parseMidiFileBytes(bytes);
      if (!parsed || parsed.notes.length === 0) {
        setImportMsg('Could not read notes from that .mid file.');
        return;
      }
      const grouped: LessonStep[] = [];
      for (const n of parsed.notes.slice(0, 120)) {
        const last = grouped[grouped.length - 1];
        if (last && Math.abs(n.startBeat - (grouped.length - 1) * 0.5) < 0.01 && last.midiNotes.length < 4) {
          last.midiNotes.push(n.midi);
          last.fingers.push('R1');
          last.label = last.midiNotes.map(midiNoteLabel).join(' + ');
        } else {
          grouped.push({
            midiNotes: [n.midi],
            fingers: ['R1'],
            label: midiNoteLabel(n.midi),
            beats: Math.min(4, Math.max(0.5, n.durationBeats)),
          });
        }
      }
      const customLesson: PianoLesson = {
        id: `mid-${Date.now()}`,
        tier: 6,
        tierName: 'Custom MIDI Import',
        gradeRef: 'Custom .MID',
        title: `Imported: ${file.name}`,
        hands: 'Both Hands',
        techniqueFocus: 'Custom repertoire practice',
        tip: `Loaded ${parsed.notes.length} notes at ${parsed.bpm} BPM from ${file.name}. Practice in Wait Mode!`,
        proSecret: 'Break any custom song into 4-bar chunks and master each hand slowly before combining both hands.',
        bpm: parsed.bpm,
        steps: grouped.slice(0, 64),
      };
      setLessons(prev => [customLesson, ...prev]);
      setSelectedTier('all');
      selectLesson(customLesson.id);
      setExtractedChords(parsed.extractedChords);
      setImportMsg(
        `Imported "${file.name}" (${parsed.notes.length} notes @ ${parsed.bpm} BPM${
          parsed.extractedChords.length ? ` • Chords: ${parsed.extractedChords.slice(0, 8).join(' – ')}` : ''
        })`
      );
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleExportRecordedMidi = () => {
    if (recorded.length === 0) return;
    const events: MidiChordEvent[] = recorded.map(r => ({ midiNotes: [r.midi], beats: 0.5 }));
    downloadMidiFile(events, bpm, `sonic-os-midi-recording-${bpm}bpm.mid`);
  };

  const highlightedNotes =
    mode === 'coach' && !completed && currentStep
      ? Array.from(new Set([...currentStep.midiNotes, ...combinedPlayed]))
      : combinedPlayed;

  const upcomingSteps = activeLesson.steps.slice(stepIdx, stepIdx + 6);
  const coreCompleted = PIANO_CURRICULUM.filter(l => completedIds.includes(l.id)).length;
  const masteryPct = Math.round((coreCompleted / PIANO_CURRICULUM.length) * 100);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-cyan-400" />
            Piano Mastery Conservatory &amp; Global MIDI Studio
          </h1>
          <p className="text-xs text-slate-400">
            6-Tier ABRSM + Berklee curriculum (24 interactive two-hand lessons) with Pro Musician Secrets on a full 88-key board
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => (midiConnected ? disconnectGlobalMidi() : connectGlobalMidi())}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              midiConnected
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                : 'btn-neon'
            }`}
          >
            <Usb className="w-3.5 h-3.5" />
            {midiConnected ? `MIDI Live (${midiInputs.length || 0} in)` : 'Connect Global MIDI'}
          </button>

          {midiOutputs.length > 0 && (
            <select
              value={selectedMidiOutputId}
              onChange={e => setSelectedMidiOutputId(e.target.value)}
              className="bg-[#0d1426] border border-fuchsia-500/40 rounded-xl px-2.5 py-2 text-xs text-fuchsia-200"
            >
              <option value="">MIDI Out: Internal Synth</option>
              {midiOutputs.map(o => (
                <option key={o.id} value={o.id}>
                  MIDI Out: {o.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => fileRef.current?.click()}
            className="px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" /> Import .MID Song
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".mid,.midi,audio/midi"
            onChange={handleImportMidiFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Mastery Progress Bar */}
      <div className="glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Award className="w-5 h-5 text-amber-300" />
          <div>
            <div className="text-xs font-semibold text-white">
              Conservatory Mastery Progress: <span className="font-mono neon-emerald">{coreCompleted} / {PIANO_CURRICULUM.length} Lessons ({masteryPct}%)</span>
            </div>
            <div className="text-[11px] text-slate-400">
              Complete lessons in Wait Mode using your MIDI keyboard (or screen) to unlock your mastery roadmap
            </div>
          </div>
        </div>
        <div className="w-full sm:w-52 h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${masteryPct}%` }}
          />
        </div>
      </div>

      {midiError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {midiError}
        </div>
      )}

      {importMsg && (
        <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200 flex flex-wrap items-center justify-between gap-2">
          <span>{importMsg}</span>
          {extractedChords.length > 0 && (
            <button
              onClick={() => sendToTransposer(extractedChords.join(' '))}
              className="btn-neon px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
            >
              Send Extracted Chords to Transposer →
            </button>
          )}
        </div>
      )}

      {/* Mode Switch + Keyboard Size */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-subtle rounded-xl p-1 flex gap-1">
          <button
            onClick={() => setMode('coach')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'coach' ? 'pill-active border' : 'text-slate-400'
            }`}
          >
            6-Tier Conservatory Curriculum
          </button>
          <button
            onClick={() => setMode('freeplay')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'freeplay' ? 'pill-active border' : 'text-slate-400'
            }`}
          >
            Live Free Play &amp; MIDI Recorder
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {sustainDown && (
            <span className="px-2 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200 font-mono text-[11px]">
              SUSTAIN ON
            </span>
          )}
          <div className="flex gap-1">
            {(['88', '61', '49'] as const).map(r => (
              <button
                key={r}
                onClick={() => setPianoRange(r)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
                  pianoRange === r ? 'pill-active' : 'border-slate-700 text-slate-400'
                }`}
              >
                {r} Keys
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'coach' ? (
        <div className="space-y-4">
          {/* 6-Tier Selector */}
          <div className="glass rounded-2xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {([1, 2, 3, 4, 5, 6] as CurriculumTier[]).map(t => (
                <button
                  key={t}
                  onClick={() => {
                    setSelectedTier(t);
                    const first = lessons.find(l => l.tier === t);
                    if (first) selectLesson(first.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    selectedTier === t
                      ? 'pill-active'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  {TIER_META[t].name}
                </button>
              ))}
            </div>

            {selectedTier !== 'all' && (
              <div className="text-[11px] text-slate-400 px-1">
                {TIER_META[selectedTier].subtitle}
              </div>
            )}

            {/* Lessons inside Tier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {tierLessons.map(l => {
                const isDone = completedIds.includes(l.id);
                const isSel = l.id === activeLesson.id;
                return (
                  <button
                    key={l.id}
                    onClick={() => selectLesson(l.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      isSel
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : 'border-slate-800 bg-[#080d1a] hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                      <span className="text-fuchsia-300">{l.gradeRef} • {l.hands}</span>
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-xs font-semibold text-white mt-0.5 line-clamp-1">
                      {l.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Lesson Stage */}
          <div className="glass rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-white">{activeLesson.title}</h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300">
                    {activeLesson.hands}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300">
                    {activeLesson.gradeRef} • {activeLesson.bpm} BPM
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Focus: <span className="text-slate-200">{activeLesson.techniqueFocus}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={demoPlaying ? stopDemo : playDemo}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    demoPlaying
                      ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200'
                      : 'btn-neon'
                  }`}
                >
                  {demoPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  {demoPlaying ? 'Stop Demo' : 'Watch & Hear Demo'}
                </button>

                <button
                  onClick={() => {
                    stopDemo();
                    setStepIdx(0);
                    setCompleted(false);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restart
                </button>
              </div>
            </div>

            {/* Coach Tip + Pro Musician Secret */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="glass-subtle rounded-xl p-3 text-xs text-slate-300">
                <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold mb-1">
                  Lesson Technique Guide
                </div>
                {activeLesson.tip}
              </div>

              {proSecret && (
                <div className="rounded-xl p-3 text-xs text-fuchsia-100 bg-fuchsia-500/10 border border-fuchsia-400/35">
                  <div className="text-[10px] uppercase tracking-wider text-fuchsia-300 font-bold mb-1 flex items-center gap-1">
                    <Lightbulb className="w-3.5 h-3.5" /> Pro Musician Secret
                  </div>
                  {proSecret}
                </div>
              )}
            </div>

            {/* Wait-Mode Queue */}
            {completed ? (
              <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-5 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <div className="text-lg font-bold neon-emerald">
                  Lesson Mastered! ({hits} hits logged)
                </div>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      setStepIdx(0);
                      setCompleted(false);
                    }}
                    className="px-4 py-1.5 rounded-xl border border-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    Replay Lesson
                  </button>
                  {(() => {
                    const curIdx = lessons.findIndex(l => l.id === activeLesson.id);
                    const nextLesson = lessons[curIdx + 1];
                    if (!nextLesson) return null;
                    return (
                      <button
                        onClick={() => {
                          setSelectedTier(nextLesson.tier);
                          selectLesson(nextLesson.id);
                        }}
                        className="btn-neon px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Next Lesson: {nextLesson.title} →
                      </button>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-300">
                    WAIT MODE — PLAY: {currentStep?.label} ({currentStep?.fingers.join(' + ')})
                  </span>
                  <span className="text-slate-400">
                    Step {stepIdx + 1} / {activeLesson.steps.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {upcomingSteps.map((st, idx) => (
                    <div
                      key={stepIdx + idx}
                      className={`rounded-xl p-2.5 border text-center transition ${
                        idx === 0
                          ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_16px_rgba(0,255,157,0.3)] scale-[1.03]'
                          : 'border-slate-800 bg-[#080d1a] opacity-70'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-fuchsia-300">
                        {idx === 0 ? 'PLAY NOW' : `Next +${idx}`}
                      </div>
                      <div className="text-xs font-black font-mono text-white mt-0.5 truncate">
                        {st.midiNotes.map(midiNoteLabel).join(' ')}
                      </div>
                      <div className="text-[10px] font-mono text-cyan-300 mt-0.5 truncate">
                        {st.fingers.join('+')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Live Free Play & MIDI Recorder */
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-fuchsia-400" />
              <span className="text-xs uppercase tracking-wider text-slate-400">Live Chord:</span>
              <span className="text-xl font-black font-mono neon-cyan">
                {liveChordMatches[0]?.symbol ??
                  (combinedPlayed.length > 0 ? combinedPlayed.map(midiNoteLabel).join(' ') : '--')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={quantize}
                onChange={e => setQuantize(e.target.value as 'off' | '1/8' | '1/16')}
                className="bg-[#070b16] border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-slate-300"
              >
                <option value="off">Quantize: Off</option>
                <option value="1/8">Quantize: 1/8</option>
                <option value="1/16">Quantize: 1/16</option>
              </select>

              <button
                onClick={() => {
                  if (recording) {
                    setRecording(false);
                  } else {
                    setRecorded([]);
                    recStartRef.current = performance.now();
                    setRecording(true);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  recording
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-rose-500/15 border border-rose-400/50 text-rose-200'
                }`}
              >
                <Circle className="w-3 h-3 fill-current" />
                {recording ? `Stop Rec (${recorded.length})` : 'Record MIDI'}
              </button>

              <button
                onClick={handleExportRecordedMidi}
                disabled={recorded.length === 0}
                className="px-3 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" /> Export .MID
              </button>
            </div>
          </div>

          {recorded.length > 0 && (
            <div className="glass-subtle rounded-xl p-3 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {recorded.slice(-32).map((r, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 font-mono text-[11px] text-cyan-200"
                >
                  {midiNoteLabel(r.midi)} @{r.beat.toFixed(1)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full 88-Key Interactive Piano Keyboard */}
      <div className="glass rounded-2xl p-4 min-w-0 overflow-hidden space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>
            {pianoRange === '88'
              ? 'Full 88-Key Piano (A0 – C8) — scroll horizontally to reach outer octaves'
              : pianoRange === '61'
                ? '61-Key Piano (C2 – C7)'
                : '49-Key Piano (C2 – C6)'}
          </span>
          <span className="font-mono text-cyan-300">
            {midiConnected ? `Inputs: ${midiInputs.join(', ') || 'Waiting for device'}` : 'Click any key or connect MIDI'}
          </span>
        </div>

        <PianoKeyboardSVG
          activeMidiNotes={highlightedNotes}
          rootPc={mode === 'coach' && currentStep ? mod12(currentStep.midiNotes[0]) : -1}
          interactive
          onToggleMidi={handleKeyTap}
          startMidi={pianoRange === '88' ? 21 : 36}
          endMidi={pianoRange === '88' ? 108 : pianoRange === '61' ? 96 : 84}
        />
      </div>
    </div>
  );
};
