import React, { useEffect, useState } from 'react';
import { Volume2, Radio, RotateCcw, Trophy } from 'lucide-react';
import { sharedDrone } from '../../audio/drone';
import { playChordAudio, playIntervalAudio } from '../../audio/synth';
import { useApp } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { SHARP_NOTES } from '../../theory/notes';
import { INTERVAL_REFERENCE } from '../../theory/reference';

const EAR_CHORD_POOL = ['Major', 'Minor', 'dim', 'aug', 'sus2', 'sus4', '7', 'maj7', 'm7', 'add9'];

interface EarQuestion {
  kind: 'interval' | 'chord';
  rootMidi: number;
  answer: string;
  semitones?: number;
  qualityId?: string;
  options: string[];
}

function makeQuestion(kind: 'interval' | 'chord'): EarQuestion {
  const rootMidi = 52 + Math.floor(Math.random() * 12);
  if (kind === 'interval') {
    const target = INTERVAL_REFERENCE[Math.floor(Math.random() * INTERVAL_REFERENCE.length)];
    const distractors = INTERVAL_REFERENCE.filter(i => i.name !== target.name)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(i => i.name);
    const options = [target.name, ...distractors].sort(() => Math.random() - 0.5);
    return { kind, rootMidi, answer: target.name, semitones: target.semitones, options };
  }
  const qId = EAR_CHORD_POOL[Math.floor(Math.random() * EAR_CHORD_POOL.length)];
  const distractors = EAR_CHORD_POOL.filter(q => q !== qId)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [qId, ...distractors].sort(() => Math.random() - 0.5);
  return { kind, rootMidi, answer: qId, qualityId: qId, options };
}

export const PracticeView: React.FC = () => {
  const { instrument, store, updateEarBestStreak } = useApp();

  // Ear Trainer
  const [earMode, setEarMode] = useState<'chord' | 'interval'>('chord');
  const [question, setQuestion] = useState<EarQuestion>(() => makeQuestion('chord'));
  const [feedback, setFeedback] = useState<{ picked: string; correct: boolean } | null>(null);
  const [streak, setStreak] = useState(0);

  // Drone Pad
  const [droneRoot, setDroneRoot] = useState(0);
  const [droneOn, setDroneOn] = useState(false);
  const [droneVol, setDroneVol] = useState(0.5);

  useEffect(() => {
    return () => {
      sharedDrone.stop();
    };
  }, []);

  const playQuestion = (q: EarQuestion) => {
    if (q.kind === 'interval' && q.semitones !== undefined) {
      playIntervalAudio(q.rootMidi, q.semitones, instrument);
    } else if (q.qualityId) {
      const data = getChordData(q.rootMidi % 12, q.qualityId, false);
      playChordAudio(data.midiNotes, instrument);
    }
  };

  const nextQuestion = (mode = earMode) => {
    const q = makeQuestion(mode);
    setQuestion(q);
    setFeedback(null);
    playQuestion(q);
  };

  const handleGuess = (opt: string) => {
    if (feedback) return;
    const correct = opt === question.answer;
    setFeedback({ picked: opt, correct });
    if (correct) {
      const next = streak + 1;
      setStreak(next);
      updateEarBestStreak(next);
    } else {
      setStreak(0);
    }
  };

  const toggleDrone = () => {
    if (droneOn) {
      sharedDrone.stop();
      setDroneOn(false);
    } else {
      sharedDrone.start(droneRoot, droneVol);
      setDroneOn(true);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">Ear Trainer &amp; Key Drone Pad</h1>
        <p className="text-xs text-slate-400">
          Sharpen your ear offline with sustained chord &amp; interval quizzes, or jam over a warm harmonic drone
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ear Trainer */}
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setEarMode('chord');
                  nextQuestion('chord');
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  earMode === 'chord' ? 'pill-active' : 'border-slate-700 text-slate-400'
                }`}
              >
                Chord Quiz
              </button>
              <button
                onClick={() => {
                  setEarMode('interval');
                  nextQuestion('interval');
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  earMode === 'interval' ? 'pill-active' : 'border-slate-700 text-slate-400'
                }`}
              >
                Interval Quiz
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-cyan-300">Streak: {streak}</span>
              <span className="text-amber-300 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> Best: {store.preferences.earBestStreak}
              </span>
            </div>
          </div>

          <div className="glass-subtle rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              Listen to the {earMode === 'chord' ? 'chord quality' : 'interval'} and choose the match:
            </div>
            <button
              onClick={() => playQuestion(question)}
              className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Replay Sound
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {question.options.map(opt => {
              let style = 'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-cyan-400';
              if (feedback) {
                if (opt === question.answer) {
                  style = 'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(0,255,157,0.3)]';
                } else if (opt === feedback.picked) {
                  style = 'border-rose-400 bg-rose-500/20 text-rose-200';
                }
              }
              return (
                <button
                  key={opt}
                  onClick={() => handleGuess(opt)}
                  className={`py-3 px-3 rounded-xl border text-sm font-mono font-semibold cursor-pointer transition ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <span className={`text-xs font-semibold ${feedback.correct ? 'neon-emerald' : 'text-rose-300'}`}>
                {feedback.correct ? 'Correct! Nice ear.' : `It was ${question.answer}.`}
              </span>
              <button
                onClick={() => nextQuestion()}
                className="btn-neon px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Next Prompt
              </button>
            </div>
          )}
        </div>

        {/* Key Drone Pad */}
        <div className="glass rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Radio className={`w-4 h-4 ${droneOn ? 'text-emerald-400' : 'text-cyan-400'}`} />
                  Key Drone Pad (Root + 5th)
                </h2>
                <p className="text-xs text-slate-400">
                  Continuous warm backing drone for ear tuning, scales, and improvisation
                </p>
              </div>
              <span className={`text-xs font-mono px-2.5 py-1 rounded-lg border ${droneOn ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 text-slate-500'}`}>
                {droneOn ? `ON: ${SHARP_NOTES[droneRoot]}` : 'OFF'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SHARP_NOTES.map((n, idx) => (
                <button
                  key={n}
                  onClick={() => {
                    setDroneRoot(idx);
                    if (droneOn) sharedDrone.setRoot(idx);
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-mono cursor-pointer ${
                    droneRoot === idx ? 'pill-active' : 'border-slate-700/80 text-slate-300'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Drone Volume</span>
                <span className="font-mono text-cyan-300">{Math.round(droneVol * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={droneVol}
                onChange={e => {
                  const v = Number(e.target.value);
                  setDroneVol(v);
                  if (droneOn) sharedDrone.setVolume(v);
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          <button
            onClick={toggleDrone}
            className={`w-full py-3 rounded-xl text-sm font-bold tracking-wider cursor-pointer transition ${
              droneOn
                ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200 hover:bg-rose-500/30'
                : 'btn-neon'
            }`}
          >
            {droneOn ? 'STOP DRONE PAD' : `START ${SHARP_NOTES[droneRoot]} DRONE PAD`}
          </button>
        </div>
      </div>
    </div>
  );
};
