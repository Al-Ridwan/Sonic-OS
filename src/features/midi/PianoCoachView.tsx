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
} from 'lucide-react';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useApp } from '../../context/AppContext';
import { identifyChords } from '../../theory/chords';
import { downloadMidiFile, type MidiChordEvent } from '../../theory/midiExport';
import { parseMidiFileBytes } from '../../theory/midiImport';
import { mod12, pitchClassToName } from '../../theory/notes';

interface LessonStep {
  midiNotes: number[]; // single note or chord
  fingers: number[];   // 1 = Thumb .. 5 = Pinky
  label: string;
  beats: number;
}

interface PianoLesson {
  id: string;
  title: string;
  level: 'Beginner' | 'Easy' | 'Intermediate';
  tip: string;
  bpm: number;
  steps: LessonStep[];
}

const BUILTIN_LESSONS: PianoLesson[] = [
  {
    id: 'lesson-1',
    title: '1. Middle C Five-Finger Warmup',
    level: 'Beginner',
    tip: 'Place Right-Hand Thumb (1) on Middle C (C4), then 2=D, 3=E, 4=F, 5=G. Wait Mode pauses until you press the glowing emerald key!',
    bpm: 80,
    steps: [
      { midiNotes: [60], fingers: [1], label: 'C4 (Thumb)', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4 (Index)', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4 (Middle)', beats: 1 },
      { midiNotes: [65], fingers: [4], label: 'F4 (Ring)', beats: 1 },
      { midiNotes: [67], fingers: [5], label: 'G4 (Pinky)', beats: 1 },
      { midiNotes: [65], fingers: [4], label: 'F4 (Ring)', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4 (Middle)', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4 (Index)', beats: 1 },
      { midiNotes: [60], fingers: [1], label: 'C4 (Thumb)', beats: 2 },
    ],
  },
  {
    id: 'lesson-2',
    title: '2. Ode to Joy (Beethoven)',
    level: 'Beginner',
    tip: 'Keep your right hand resting on C4–G4. Every single note in this famous melody uses just 5 fingers!',
    bpm: 96,
    steps: [
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1 },
      { midiNotes: [65], fingers: [4], label: 'F4', beats: 1 },
      { midiNotes: [67], fingers: [5], label: 'G4', beats: 1 },
      { midiNotes: [67], fingers: [5], label: 'G4', beats: 1 },
      { midiNotes: [65], fingers: [4], label: 'F4', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 1 },
      { midiNotes: [60], fingers: [1], label: 'C4', beats: 1 },
      { midiNotes: [60], fingers: [1], label: 'C4', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1.5 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 0.5 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 2 },
    ],
  },
  {
    id: 'lesson-3',
    title: '3. First 4 Pop Chords (C – G – Am – F)',
    level: 'Easy',
    tip: 'Press all 3 keys of each glowing chord together using fingers 1 (Thumb), 3 (Middle), and 5 (Pinky)!',
    bpm: 84,
    steps: [
      { midiNotes: [60, 64, 67], fingers: [1, 3, 5], label: 'C Major (C-E-G)', beats: 4 },
      { midiNotes: [55, 59, 62], fingers: [1, 3, 5], label: 'G Major (G-B-D)', beats: 4 },
      { midiNotes: [57, 60, 64], fingers: [1, 3, 5], label: 'A Minor (A-C-E)', beats: 4 },
      { midiNotes: [53, 57, 60], fingers: [1, 3, 5], label: 'F Major (F-A-C)', beats: 4 },
      { midiNotes: [60, 64, 67], fingers: [1, 3, 5], label: 'C Major (Resolve)', beats: 4 },
    ],
  },
  {
    id: 'lesson-4',
    title: '4. Für Elise Opening Motif',
    level: 'Easy',
    tip: 'Use fingers 5 and 4 to alternate smoothly between E5 and D#5, then land on A4.',
    bpm: 92,
    steps: [
      { midiNotes: [76], fingers: [5], label: 'E5', beats: 0.5 },
      { midiNotes: [75], fingers: [4], label: 'D#5', beats: 0.5 },
      { midiNotes: [76], fingers: [5], label: 'E5', beats: 0.5 },
      { midiNotes: [75], fingers: [4], label: 'D#5', beats: 0.5 },
      { midiNotes: [76], fingers: [5], label: 'E5', beats: 0.5 },
      { midiNotes: [71], fingers: [2], label: 'B4', beats: 0.5 },
      { midiNotes: [74], fingers: [4], label: 'D5', beats: 0.5 },
      { midiNotes: [72], fingers: [3], label: 'C5', beats: 0.5 },
      { midiNotes: [69], fingers: [1], label: 'A4', beats: 2 },
    ],
  },
  {
    id: 'lesson-5',
    title: '5. Lush Neo-Soul Arpeggio (Cmaj9 → Am9)',
    level: 'Intermediate',
    tip: 'Roll smoothly from bottom to top — try holding your Sustain Pedal (CC64) if you have one!',
    bpm: 78,
    steps: [
      { midiNotes: [48], fingers: [5], label: 'C3', beats: 0.5 },
      { midiNotes: [55], fingers: [2], label: 'G3', beats: 0.5 },
      { midiNotes: [59], fingers: [1], label: 'B3', beats: 0.5 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 0.5 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 1 },
      { midiNotes: [57], fingers: [1], label: 'A3', beats: 0.5 },
      { midiNotes: [60], fingers: [2], label: 'C4', beats: 0.5 },
      { midiNotes: [64], fingers: [3], label: 'E4', beats: 0.5 },
      { midiNotes: [67], fingers: [4], label: 'G4', beats: 0.5 },
      { midiNotes: [71], fingers: [5], label: 'B4', beats: 1.5 },
    ],
  },
  {
    id: 'lesson-6',
    title: '6. Twinkle Twinkle Little Star',
    level: 'Beginner',
    tip: 'Great practice for jumping cleanly from C4 (Thumb) up to G4 (Pinky) and A4!',
    bpm: 92,
    steps: [
      { midiNotes: [60], fingers: [1], label: 'C4', beats: 1 },
      { midiNotes: [60], fingers: [1], label: 'C4', beats: 1 },
      { midiNotes: [67], fingers: [4], label: 'G4', beats: 1 },
      { midiNotes: [67], fingers: [4], label: 'G4', beats: 1 },
      { midiNotes: [69], fingers: [5], label: 'A4', beats: 1 },
      { midiNotes: [69], fingers: [5], label: 'A4', beats: 1 },
      { midiNotes: [67], fingers: [4], label: 'G4', beats: 2 },
      { midiNotes: [65], fingers: [3], label: 'F4', beats: 1 },
      { midiNotes: [65], fingers: [3], label: 'F4', beats: 1 },
      { midiNotes: [64], fingers: [2], label: 'E4', beats: 1 },
      { midiNotes: [64], fingers: [2], label: 'E4', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 1 },
      { midiNotes: [62], fingers: [2], label: 'D4', beats: 1 },
      { midiNotes: [60], fingers: [1], label: 'C4', beats: 2 },
    ],
  },
  {
    id: 'lesson-7',
    title: '7. Canon in D Chord Progression',
    level: 'Easy',
    tip: 'One of the most famous chord progressions in history — press each 3-note triad cleanly together!',
    bpm: 76,
    steps: [
      { midiNotes: [62, 66, 69], fingers: [1, 3, 5], label: 'D Major', beats: 4 },
      { midiNotes: [57, 61, 64], fingers: [1, 3, 5], label: 'A Major', beats: 4 },
      { midiNotes: [59, 62, 66], fingers: [1, 3, 5], label: 'B Minor', beats: 4 },
      { midiNotes: [54, 57, 61], fingers: [1, 3, 5], label: 'F# Minor', beats: 4 },
      { midiNotes: [55, 59, 62], fingers: [1, 3, 5], label: 'G Major', beats: 4 },
      { midiNotes: [62, 66, 69], fingers: [1, 3, 5], label: 'D Major', beats: 4 },
      { midiNotes: [55, 59, 62], fingers: [1, 3, 5], label: 'G Major', beats: 4 },
      { midiNotes: [57, 61, 64], fingers: [1, 3, 5], label: 'A Major', beats: 4 },
    ],
  },
  {
    id: 'lesson-8',
    title: '8. A Minor Blues Riff',
    level: 'Intermediate',
    tip: 'Feel the blues note (Eb5 / D#5) sliding cleanly between D5 and E5!',
    bpm: 96,
    steps: [
      { midiNotes: [57], fingers: [1], label: 'A3', beats: 1 },
      { midiNotes: [60], fingers: [2], label: 'C4', beats: 1 },
      { midiNotes: [62], fingers: [3], label: 'D4', beats: 1 },
      { midiNotes: [63], fingers: [4], label: 'Eb4 (Blue Note)', beats: 1 },
      { midiNotes: [64], fingers: [5], label: 'E4', beats: 1 },
      { midiNotes: [67], fingers: [5], label: 'G4', beats: 1 },
      { midiNotes: [69], fingers: [5], label: 'A4', beats: 2 },
    ],
  },
];

function midiNoteLabel(midi: number): string {
  return `${pitchClassToName(mod12(midi), false)}${Math.floor(midi / 12) - 1}`;
}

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
  const [lessons, setLessons] = useState<PianoLesson[]>(BUILTIN_LESSONS);
  const [lessonId, setLessonId] = useState(BUILTIN_LESSONS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [hits, setHits] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [pianoRange, setPianoRange] = useState<'88' | '61' | '49'>('88');
  const [clickedNotes, setClickedNotes] = useState<number[]>([]);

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

  const activeLesson = lessons.find(l => l.id === lessonId) ?? lessons[0];
  const currentStep = activeLesson.steps[stepIdx];

  // Combine hardware MIDI notes + on-screen clicked notes
  const combinedPlayed = useMemo(
    () => Array.from(new Set([...activeMidiNotes, ...clickedNotes])).sort((a, b) => a - b),
    [activeMidiNotes, clickedNotes]
  );

  // Live chord recognition in Free Play mode
  const liveChordMatches = useMemo(() => {
    if (combinedPlayed.length < 2) return [];
    const pcs = combinedPlayed.map(mod12);
    return identifyChords(pcs, mod12(combinedPlayed[0]), false);
  }, [combinedPlayed]);

  // Wait-Mode Coach: advance when all target MIDI notes in currentStep are pressed!
  useEffect(() => {
    if (mode !== 'coach' || completed || !currentStep) return;
    const allHit = currentStep.midiNotes.every(target =>
      combinedPlayed.includes(target)
    );
    if (allHit) {
      setHits(h => h + 1);
      if (stepIdx + 1 >= activeLesson.steps.length) {
        setCompleted(true);
      } else {
        setStepIdx(s => s + 1);
      }
      setClickedNotes([]);
    }
  }, [combinedPlayed, mode, completed, currentStep, stepIdx, activeLesson.steps.length]);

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
    }, 550);
  };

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
      // Group simultaneous notes (within 0.15 beats) into playable coach steps
      const grouped: LessonStep[] = [];
      for (const n of parsed.notes.slice(0, 120)) {
        const last = grouped[grouped.length - 1];
        if (last && Math.abs(n.startBeat - (grouped.length - 1) * 0.5) < 0.01 && last.midiNotes.length < 4) {
          last.midiNotes.push(n.midi);
          last.label = last.midiNotes.map(midiNoteLabel).join(' + ');
        } else {
          grouped.push({
            midiNotes: [n.midi],
            fingers: [1],
            label: midiNoteLabel(n.midi),
            beats: Math.min(4, Math.max(0.5, n.durationBeats)),
          });
        }
      }
      const customLesson: PianoLesson = {
        id: `mid-${Date.now()}`,
        title: `Imported: ${file.name}`,
        level: 'Intermediate',
        tip: `Loaded ${parsed.notes.length} notes at ${parsed.bpm} BPM from ${file.name}. Play along in Wait Mode!`,
        bpm: parsed.bpm,
        steps: grouped.slice(0, 64),
      };
      setLessons(prev => [customLesson, ...prev]);
      setLessonId(customLesson.id);
      setStepIdx(0);
      setCompleted(false);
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

  // Highlight target notes (Coach) or played notes (Free Play)
  const highlightedNotes =
    mode === 'coach' && !completed && currentStep
      ? Array.from(new Set([...currentStep.midiNotes, ...combinedPlayed]))
      : combinedPlayed;

  const upcomingSteps = activeLesson.steps.slice(stepIdx, stepIdx + 6);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-cyan-400" />
            Piano Coach &amp; Global MIDI Studio
          </h1>
          <p className="text-xs text-slate-400">
            Beginner Wait-Mode Piano Coach on a full 88-key board &bull; plug in any USB/Bluetooth MIDI keyboard or tap keys on screen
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
            {midiConnected
              ? `MIDI Live (${midiInputs.length || 0} in)`
              : 'Connect Global MIDI'}
          </button>

          {midiOutputs.length > 0 && (
            <select
              value={selectedMidiOutputId}
              onChange={e => setSelectedMidiOutputId(e.target.value)}
              className="bg-[#0d1426] border border-fuchsia-500/40 rounded-xl px-2.5 py-2 text-xs text-fuchsia-200"
              title="Route MIDI Out to external DAW or synth"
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

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-subtle rounded-xl p-1 flex gap-1">
          <button
            onClick={() => setMode('coach')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'coach' ? 'pill-active border' : 'text-slate-400'
            }`}
          >
            Beginner Piano Coach (Wait Mode)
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
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={lessonId}
              onChange={e => {
                stopDemo();
                setLessonId(e.target.value);
                setStepIdx(0);
                setCompleted(false);
              }}
              className="bg-[#070b16] border border-cyan-500/40 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-100"
            >
              {lessons.map(l => (
                <option key={l.id} value={l.id}>
                  [{l.level}] {l.title}
                </option>
              ))}
            </select>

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

          <div className="glass-subtle rounded-xl p-3 text-xs text-slate-300">
            <span className="text-cyan-300 font-semibold">Coach Tip: </span>
            {activeLesson.tip}
          </div>

          {/* Falling / Upcoming Notes Queue */}
          {completed ? (
            <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-5 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-lg font-bold neon-emerald">Lesson Complete! ({hits} notes nailed)</div>
              <button
                onClick={() => {
                  setStepIdx(0);
                  setCompleted(false);
                }}
                className="btn-neon px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Play Again
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-emerald-300">
                  NOW PLAY: {currentStep?.label} — Finger{' '}
                  {currentStep?.fingers.join(' + ')}
                </span>
                <span className="text-slate-400">
                  Step {stepIdx + 1} / {activeLesson.steps.length}
                </span>
              </div>

              {/* Synthesia-style falling note cards */}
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
                    <div className="text-sm font-black font-mono text-white mt-0.5 truncate">
                      {st.midiNotes.map(midiNoteLabel).join(' ')}
                    </div>
                    <div className="text-[10px] font-mono text-cyan-300 mt-0.5">
                      Finger {st.fingers.join('+')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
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
