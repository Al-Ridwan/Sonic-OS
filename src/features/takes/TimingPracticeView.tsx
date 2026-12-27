import React, { useRef, useState } from 'react';
import { Notice, Panel, Transport } from '../../components/ui';
import { useStudio, useTransport } from '../../context/AppContext';
import { scoreHitsAgainstGrid, type TimingScore } from '../../studio/practiceScore';

export const TimingPracticeView: React.FC = () => {
  const { bpm, beatsPerBar, subdivision, metroRunning, toggleMetronome } = useStudio();
  const { metroBeat, beatPulseKey } = useTransport();
  const [recording, setRecording] = useState(false);
  const [hits, setHits] = useState<number[]>([]);
  const [score, setScore] = useState<TimingScore | null>(null);
  const startRef = useRef(0);
  const hitsRef = useRef<number[]>([]);
  const startedMetroRef = useRef(false);

  const startTake = () => {
    if (!metroRunning) {
      startedMetroRef.current = true;
      toggleMetronome();
    } else {
      startedMetroRef.current = false;
    }
    startRef.current = performance.now();
    hitsRef.current = [];
    setHits([]);
    setScore(null);
    setRecording(true);
  };

  const stopTake = () => {
    setRecording(false);
    setScore(scoreHitsAgainstGrid(hitsRef.current, bpm, subdivision, startRef.current));
    if (startedMetroRef.current && metroRunning) {
      toggleMetronome();
    }
    startedMetroRef.current = false;
  };

  const tap = () => {
    if (!recording) return;
    const next = [...hitsRef.current, performance.now()];
    hitsRef.current = next;
    setHits(next);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Timing Practice</h1>
        <p className="text-sm text-slate-300">Start a take, tap with the pulse, then score how close you landed to the grid.</p>
      </div>
      <Panel className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-mono text-cyan-200">{bpm} BPM · subdivision {subdivision}</div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: beatsPerBar }, (_, idx) => {
              const lit = metroRunning && metroBeat % beatsPerBar === idx;
              return (
                <span
                  key={`${idx}-${lit ? beatPulseKey : 'off'}`}
                  className={`w-3 h-4 rounded-sm ${
                    lit ? (idx === 0 ? 'bg-fuchsia-400 shadow-[0_0_10px_#d078ff]' : 'bg-emerald-400 shadow-[0_0_10px_#00ff9d]') : 'bg-slate-800'
                  }`}
                />
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Transport playing={recording} onToggle={recording ? stopTake : startTake} playLabel="Start take" stopLabel="Score take" />
        </div>
        <button
          type="button"
          disabled={!recording}
          onPointerDown={e => {
            if (!recording) return;
            e.preventDefault();
            tap();
          }}
          className={`w-full min-h-36 rounded-2xl border text-lg font-bold tracking-wide transition touch-none ${
            recording
              ? 'border-cyan-300 bg-cyan-500/20 text-white shadow-[0_0_24px_rgba(0,240,255,0.25)] cursor-pointer'
              : 'border-slate-700 bg-slate-900/70 text-slate-500 cursor-not-allowed'
          }`}
        >
          {recording ? 'Tap beat' : 'Start a take to tap'}
        </button>
        <div className="text-sm text-slate-300">Hits this take: {hits.length}</div>
        {score && (
          <Notice>
            Grade {score.grade} · {score.onGridPct}% on grid · mean error {score.meanAbsErrorMs} ms · early {score.early} · late {score.late}
          </Notice>
        )}
      </Panel>
    </div>
  );
};
