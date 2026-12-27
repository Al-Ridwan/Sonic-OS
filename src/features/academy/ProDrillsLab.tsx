import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Timer, Flame, CheckCircle2, Zap, ArrowRight, RotateCcw } from 'lucide-react';
import {
  getPillarMastery,
  recordSkillAttempt,
  recordSprintScore,
  type AcademyProfile,
} from '../../academy/masteryEngine';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { useMidi, useStudio } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { mod12, SHARP_NOTES } from '../../theory/notes';

interface DictationProg {
  id: string;
  label: string;
  romans: string[];
  chords: { rootPc: number; qualityId: string; roman: string }[];
}

const DICTATION_PROGS: DictationProg[] = [
  {
    id: 'dict-pop',
    label: 'Pop Anthem',
    romans: ['I', 'V', 'vi', 'IV'],
    chords: [
      { rootPc: 0, qualityId: 'Major', roman: 'I' },
      { rootPc: 7, qualityId: 'Major', roman: 'V' },
      { rootPc: 9, qualityId: 'Minor', roman: 'vi' },
      { rootPc: 5, qualityId: 'Major', roman: 'IV' },
    ],
  },
  {
    id: 'dict-jazz',
    label: 'Jazz Turnaround',
    romans: ['ii7', 'V7', 'Imaj7', 'vi7'],
    chords: [
      { rootPc: 2, qualityId: 'm7', roman: 'ii7' },
      { rootPc: 7, qualityId: '7', roman: 'V7' },
      { rootPc: 0, qualityId: 'maj7', roman: 'Imaj7' },
      { rootPc: 9, qualityId: 'm7', roman: 'vi7' },
    ],
  },
  {
    id: 'dict-50s',
    label: 'Classic Doo-Wop',
    romans: ['I', 'vi', 'IV', 'V'],
    chords: [
      { rootPc: 0, qualityId: 'Major', roman: 'I' },
      { rootPc: 9, qualityId: 'Minor', roman: 'vi' },
      { rootPc: 5, qualityId: 'Major', roman: 'IV' },
      { rootPc: 7, qualityId: 'Major', roman: 'V' },
    ],
  },
  {
    id: 'dict-minor',
    label: 'Epic Minor',
    romans: ['vi', 'IV', 'I', 'V'],
    chords: [
      { rootPc: 9, qualityId: 'Minor', roman: 'vi' },
      { rootPc: 5, qualityId: 'Major', roman: 'IV' },
      { rootPc: 0, qualityId: 'Major', roman: 'I' },
      { rootPc: 7, qualityId: 'Major', roman: 'V' },
    ],
  },
];

const ROMAN_BUTTONS = ['I', 'Imaj7', 'ii7', 'IV', 'V', 'V7', 'vi', 'vi7'];

export const ProDrillsLab: React.FC<{
  mode: 'dictation' | 'workout' | 'sprint';
  profile: AcademyProfile;
  onUpdateProfile: (next: AcademyProfile) => void;
  onNavigateSubTab: (tab: 'waitmode' | 'sight' | 'rhythm' | 'vocal' | 'ear' | 'theory' | 'solo') => void;
}> = ({ mode, profile, onUpdateProfile, onNavigateSubTab }) => {
  const { instrument } = useStudio();
  const { lastMidiEvent } = useMidi();

  // #8 DICTATION TRAINER
  const [dictIdx, setDictIdx] = useState(0);
  const [dictKeyOffset, setDictKeyOffset] = useState(0);
  const activeDict = DICTATION_PROGS[dictIdx] ?? DICTATION_PROGS[0];
  const [userGuess, setUserGuess] = useState<string[]>([]);
  const [dictStatus, setDictStatus] = useState<string | null>(null);
  const dictTimersRef = useRef<number[]>([]);

  const playMysteryProgression = () => {
    dictTimersRef.current.forEach(id => window.clearTimeout(id));
    dictTimersRef.current = [];
    activeDict.chords.forEach((c, idx) => {
      const id = window.setTimeout(() => {
        const data = getChordData(mod12(c.rootPc + dictKeyOffset), c.qualityId, false);
        playChordAudio(data.midiNotes, instrument, 1.15);
      }, idx * 950);
      dictTimersRef.current.push(id);
    });
  };

  const handleGuessRoman = (roman: string) => {
    if (userGuess.length >= 4) return;
    const next = [...userGuess, roman];
    setUserGuess(next);
    if (next.length === 4) {
      const ok = next.every((r, i) => r === activeDict.romans[i]);
      const keyName = SHARP_NOTES[mod12(dictKeyOffset)];
      setDictStatus(
        ok
          ? `Nailed it! ${activeDict.romans.join(' – ')} in ${keyName} (+25 XP)`
          : `Answer was ${activeDict.romans.join(' – ')} (Key of ${keyName}). Try the next mystery progression!`
      );
      onUpdateProfile(recordSkillAttempt(profile, 'dictation', activeDict.id, ok, 3500, 25));
    }
  };

  // #9 DAILY 10-MINUTE AUTO-CURATED WORKOUT (scans all 6 pillars & persists today's checkmarks)
  const workoutSteps = useMemo(() => {
    const candidates: Array<{
      id: 'ear' | 'sight' | 'rhythm' | 'vocal' | 'theory' | 'solo';
      label: string;
      pct: number;
      attempts: number;
    }> = (['ear', 'sight', 'rhythm', 'vocal', 'theory', 'solo'] as const).map(id => {
      const m = getPillarMastery(profile, id);
      const labels: Record<typeof id, string> = {
        ear: 'Adaptive Ear',
        sight: 'Sight-Reading',
        rhythm: 'Rhythm Pocket',
        vocal: 'Vocal Pitch',
        theory: 'Music Theory',
        solo: 'Guitar Soloing',
      };
      return { id, label: labels[id], pct: m.pct, attempts: m.attempts };
    });
    const practiced = candidates.filter(c => c.attempts > 0).sort((a, b) => a.pct - b.pct);
    const weakest = practiced[0] ?? candidates[0];

    return [
      {
        id: 'w1',
        title: profile.vocalRange
          ? `Vocal Warm-Up (${profile.vocalRange.voiceType})`
          : 'Vocal Range Calibration & Warm-Up',
        durationMin: 2,
        target: 'vocal' as const,
        desc: profile.vocalRange
          ? 'Guided breathing + 5-note scale auto-transposed to your voice'
          : 'Find your comfortable voice type so every vocal drill fits you',
      },
      {
        id: 'w2',
        title: `Weak-Spot Focus: ${weakest.label}${weakest.attempts > 0 ? ` (${weakest.pct}%)` : ''}`,
        durationMin: 3,
        target: weakest.id,
        desc:
          weakest.attempts > 0
            ? `Auto-picked from your lowest accuracy across all 6 skill pillars`
            : 'Start building your adaptive mastery baseline',
      },
      {
        id: 'w3',
        title: 'Rhythm Pocket Lock',
        durationMin: 2,
        target: 'rhythm' as const,
        desc: 'Tighten eighth-note, skank & syncopation timing with mic/tap',
      },
      {
        id: 'w4',
        title: 'Guitar Soloing & Chord-Tone Phrasing',
        durationMin: 3,
        target: 'solo' as const,
        desc: 'Apply chord-tone targeting & bends over a live backing groove',
      },
    ];
  }, [profile]);

  const nowDate = new Date();
  const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const [completedWorkoutIds, setCompletedWorkoutIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('sonic-os-daily-workout-v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
      return parsed.date === todayIso && Array.isArray(parsed.ids) ? parsed.ids : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        'sonic-os-daily-workout-v1',
        JSON.stringify({ date: todayIso, ids: completedWorkoutIds })
      );
    } catch {
      // ignore storage errors
    }
  }, [todayIso, completedWorkoutIds]);

  // #10 60-SECOND FRETBOARD & KEYBOARD FLUENCY SPRINT
  const [sprintRunning, setSprintRunning] = useState(false);
  const [sprintSecLeft, setSprintSecLeft] = useState(60);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintTargetPc, setSprintTargetPc] = useState(0);
  const [sprintString, setSprintString] = useState(0); // 0..5 for guitar string prompt
  const [sprintHeatmap, setSprintHeatmap] = useState<Record<number, { ok: number; total: number }>>({});
  const sprintTimerRef = useRef<number | null>(null);
  const sprintScoreRef = useRef(0);
  sprintScoreRef.current = sprintScore;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const pickNextSprintTarget = () => {
    setSprintTargetPc(Math.floor(Math.random() * 12));
    setSprintString(Math.floor(Math.random() * 6));
  };

  const stopSprint = () => {
    if (sprintTimerRef.current !== null) window.clearInterval(sprintTimerRef.current);
    sprintTimerRef.current = null;
    setSprintRunning(false);
  };

  const startSprint = () => {
    stopSprint();
    setSprintScore(0);
    setSprintSecLeft(60);
    setSprintRunning(true);
    pickNextSprintTarget();
    sprintTimerRef.current = window.setInterval(() => {
      setSprintSecLeft(prev => {
        if (prev <= 1) {
          stopSprint();
          onUpdateProfile(recordSprintScore(profileRef.current, sprintScoreRef.current));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const answerSprintPc = (pc: number) => {
    if (!sprintRunning) return;
    const ok = pc === sprintTargetPc;
    playSingleNote(60 + pc, instrument, 0.4, 0.2);
    setSprintHeatmap(prev => {
      const cur = prev[sprintTargetPc] ?? { ok: 0, total: 0 };
      return { ...prev, [sprintTargetPc]: { ok: cur.ok + (ok ? 1 : 0), total: cur.total + 1 } };
    });
    if (ok) {
      setSprintScore(s => s + 1);
      pickNextSprintTarget();
    }
  };

  useEffect(() => {
    if (mode !== 'sprint' || !sprintRunning || !lastMidiEvent || lastMidiEvent.type !== 'on') return;
    answerSprintPc(mod12(lastMidiEvent.midi));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMidiEvent, mode, sprintRunning]);

  useEffect(() => {
    return () => {
      dictTimersRef.current.forEach(id => window.clearTimeout(id));
      if (sprintTimerRef.current !== null) window.clearInterval(sprintTimerRef.current);
    };
  }, []);

  if (mode === 'dictation') {
    return (
      <div className="glass rounded-2xl p-4 space-y-4 border border-cyan-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Chord-Progression Dictation Trainer (By Ear)</h2>
            <p className="text-xs text-slate-400">
              Listen to the 4-chord mystery progression (randomized across all 12 keys), then reconstruct its Roman numerals in exact order
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={playMysteryProgression} className="btn-neon px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Volume2 className="w-3.5 h-3.5" /> Play Mystery 4 Chords
            </button>
            <button
              onClick={() => {
                setDictIdx(i => (i + 1) % DICTATION_PROGS.length);
                setDictKeyOffset(Math.floor(Math.random() * 12));
                setUserGuess([]);
                setDictStatus(null);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs text-slate-300 cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 max-w-md">
          {[0, 1, 2, 3].map(slot => (
            <div
              key={slot}
              className="h-12 rounded-xl border border-cyan-500/35 bg-[#070c18] flex items-center justify-center font-mono text-sm font-bold text-cyan-200"
            >
              {userGuess[slot] ?? `Bar ${slot + 1}`}
            </div>
          ))}
        </div>

        {dictStatus && (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            {dictStatus}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {ROMAN_BUTTONS.map(r => (
            <button
              key={r}
              onClick={() => handleGuessRoman(r)}
              className="px-4 py-2 rounded-xl border border-slate-700 bg-[#070c18] hover:border-cyan-400 font-mono text-xs font-bold text-white cursor-pointer"
            >
              {r}
            </button>
          ))}
          <button
            onClick={() => {
              setUserGuess([]);
              setDictStatus(null);
            }}
            className="px-3 py-2 rounded-xl border border-rose-500/40 text-xs text-rose-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'workout') {
    const allDone = completedWorkoutIds.length === workoutSteps.length;
    return (
      <div className="glass rounded-2xl p-4 space-y-4 border border-amber-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              Daily 10-Minute Auto-Curated Academy Workout
            </h2>
            <p className="text-xs text-slate-400">
              Automatically personalized from your mastery heatmap—complete all 4 blocks for a +60 XP daily bonus
            </p>
          </div>
          {allDone && (
            <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-200">
              Workout Complete!
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {workoutSteps.map((step, i) => {
            const done = completedWorkoutIds.includes(step.id);
            return (
              <div
                key={step.id}
                className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                  done ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-800 bg-[#070c18]'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    {i + 1}. {step.title} ({step.durationMin}m)
                  </div>
                  <div className="text-[11px] text-slate-400">{step.desc}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onNavigateSubTab(step.target)}
                    className="btn-neon px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    Go <ArrowRight className="w-3 h-3" />
                  </button>
                  {!done && (
                    <button
                      onClick={() => {
                        const next = [...completedWorkoutIds, step.id];
                        setCompletedWorkoutIds(next);
                        if (next.length === workoutSteps.length) {
                          onUpdateProfile(recordSkillAttempt(profile, 'songs', 'daily-workout', true, 1000, 60));
                        }
                      }}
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
  }

  // #10 60-SECOND FLUENCY SPRINT
  const guitarStrings = ['Low E (6)', 'A (5)', 'D (4)', 'G (3)', 'B (2)', 'High e (1)'];
  return (
    <div className="glass rounded-2xl p-4 space-y-4 border border-fuchsia-500/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-fuchsia-400" />
            60-Second Fretboard &amp; Keyboard Fluency Sprint
          </h2>
          <p className="text-xs text-slate-400">
            Find as many notes as possible in 60 seconds via MIDI keyboard or tap—builds a live pitch mastery heatmap
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200">
            Best: {profile.sprintBestScore ?? 0}
          </span>
          <button
            onClick={sprintRunning ? stopSprint : startSprint}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
              sprintRunning ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'btn-neon'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            {sprintRunning ? `${sprintSecLeft}s • Stop` : 'Start 60s Sprint'}
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#060a14] border border-fuchsia-500/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-fuchsia-300">
            Find This Note ({guitarStrings[sprintString]})
          </div>
          <div className="text-4xl font-black font-mono text-white mt-1">
            {sprintRunning ? SHARP_NOTES[sprintTargetPc] : 'Press Start'}
          </div>
        </div>
        <div className="text-right font-mono">
          <div className="text-xs text-slate-400">SCORE</div>
          <div className="text-3xl font-black text-emerald-300">{sprintScore}</div>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
        {SHARP_NOTES.map((name, pc) => {
          const stat = sprintHeatmap[pc];
          const acc = stat && stat.total > 0 ? Math.round((stat.ok / stat.total) * 100) : null;
          return (
            <button
              key={name}
              onClick={() => answerSprintPc(pc)}
              disabled={!sprintRunning}
              className="py-2.5 rounded-xl border border-slate-700 bg-[#070c18] hover:border-fuchsia-400 text-xs font-bold font-mono text-white cursor-pointer disabled:opacity-50"
            >
              <div>{name}</div>
              <div className="text-[9px] text-cyan-300">{acc !== null ? `${acc}%` : '·'}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
