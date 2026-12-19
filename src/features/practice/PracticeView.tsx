import React, { useState } from 'react';
import { Volume2, Radio, RotateCcw, Trophy } from 'lucide-react';
import { DRONE_TIMBRE_OPTIONS } from '../../audio/drone';
import { playChordAudio, playIntervalAudio, playScaleAudio } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { SHARP_NOTES } from '../../theory/notes';
import { INTERVAL_REFERENCE } from '../../theory/reference';
import { getScaleNotes } from '../../theory/scales';

const EAR_CHORD_POOL = ['Major', 'Minor', 'dim', 'aug', 'sus2', 'sus4', '7', 'maj7', 'm7', 'add9'];
const EAR_SCALE_POOL = ['Major', 'Natural Minor', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Harmonic Minor', 'Blues'];

type EarMode = 'chord' | 'interval' | 'scale';

interface EarQuestion {
  kind: EarMode;
  rootMidi: number;
  answer: string;
  semitones?: number;
  qualityId?: string;
  scaleKey?: string;
  options: string[];
}

function makeQuestion(kind: EarMode): EarQuestion {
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
  if (kind === 'scale') {
    const sk = EAR_SCALE_POOL[Math.floor(Math.random() * EAR_SCALE_POOL.length)];
    const distractors = EAR_SCALE_POOL.filter(s => s !== sk)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [sk, ...distractors].sort(() => Math.random() - 0.5);
    return { kind, rootMidi, answer: sk, scaleKey: sk, options };
  }
  const qId = EAR_CHORD_POOL[Math.floor(Math.random() * EAR_CHORD_POOL.length)];
  const distractors = EAR_CHORD_POOL.filter(q => q !== qId)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [qId, ...distractors].sort(() => Math.random() - 0.5);
  return { kind, rootMidi, answer: qId, qualityId: qId, options };
}

export const PracticeView: React.FC = () => {
  const {
    instrument,
    store,
    updateEarBestStreak,
    droneOn,
    droneRoot,
    droneVol,
    droneTimbre,
    droneThird,
    setDroneRoot,
    setDroneVol,
    setDroneTimbre,
    setDroneThird,
    toggleDrone,
  } = useStudio();

  const [earMode, setEarMode] = useState<EarMode>('chord');
  const [question, setQuestion] = useState<EarQuestion>(() => makeQuestion('chord'));
  const [feedback, setFeedback] = useState<{ picked: string; correct: boolean } | null>(null);
  const [streak, setStreak] = useState(0);

  const playQuestion = (q: EarQuestion) => {
    if (q.kind === 'interval' && q.semitones !== undefined) {
      playIntervalAudio(q.rootMidi, q.semitones, instrument);
    } else if (q.kind === 'scale' && q.scaleKey) {
      const s = getScaleNotes(q.rootMidi % 12, q.scaleKey, false);
      playScaleAudio(s.midiNotes, instrument);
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">
          Ear Trainer &amp; Background Key Drone Pad
        </h1>
        <p className="text-xs text-slate-400">
          Chord, Interval &amp; Mode ear training plus a continuous background Drone Pad with Tanpura, Pad, Organ &amp; Cello timbres
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ear Trainer */}
        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['chord', 'interval', 'scale'] as EarMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => {
                    setEarMode(m);
                    nextQuestion(m);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                    earMode === m ? 'pill-active' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {m}s
                </button>
              ))}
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
              Listen to the {earMode === 'chord' ? 'chord quality' : earMode === 'interval' ? 'interval' : 'scale / mode'} and pick the match:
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
                {feedback.correct ? 'Correct! Sharp ear.' : `It was ${question.answer}.`}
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

        {/* Global Background Key Drone Pad */}
        <div className="glass rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Radio className={`w-4 h-4 ${droneOn ? 'text-emerald-400' : 'text-cyan-400'}`} />
                  Background Key Drone Pad
                </h2>
                <p className="text-xs text-slate-400">
                  Keeps playing across tabs so you can solo in Scale Dictionary or tune by ear
                </p>
              </div>
              <span
                className={`text-xs font-mono px-2.5 py-1 rounded-lg border ${
                  droneOn
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 text-slate-500'
                }`}
              >
                {droneOn ? `ON: ${SHARP_NOTES[droneRoot]}` : 'OFF'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SHARP_NOTES.map((n, idx) => (
                <button
                  key={n}
                  onClick={() => setDroneRoot(idx)}
                  className={`px-3 py-2 rounded-xl border text-xs font-mono cursor-pointer ${
                    droneRoot === idx ? 'pill-active' : 'border-slate-700/80 text-slate-300'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                  Instrument / Timbre ({DRONE_TIMBRE_OPTIONS.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DRONE_TIMBRE_OPTIONS.map(t => (
                    <button
                      key={t.id}
                      onClick={() => setDroneTimbre(t.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                        droneTimbre === t.id ? 'pill-active' : 'border-slate-700 text-slate-300 hover:border-cyan-500/40'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Harmony</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['none', 'major', 'minor'] as const).map(th => (
                    <button
                      key={th}
                      onClick={() => setDroneThird(th)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] capitalize cursor-pointer ${
                        droneThird === th ? 'pill-active' : 'border-slate-700 text-slate-400'
                      }`}
                    >
                      {th === 'none' ? 'Root+5th' : `${th} 3rd`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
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
                onChange={e => setDroneVol(Number(e.target.value))}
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
