import React, { useRef, useState } from 'react';
import { Button, Notice, Panel, Transport } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { scoreHitsAgainstGrid, type TimingScore } from '../../studio/practiceScore';

export const TimingPracticeView: React.FC = () => {
  const { bpm, subdivision, metroRunning, toggleMetronome } = useStudio();
  const [recording, setRecording] = useState(false);
  const [hits, setHits] = useState<number[]>([]);
  const [score, setScore] = useState<TimingScore | null>(null);
  const startRef = useRef(0);
  const hitsRef = useRef<number[]>([]);

  const startTake = () => {
    if (!metroRunning) toggleMetronome();
    startRef.current = performance.now();
    hitsRef.current = [];
    setHits([]);
    setScore(null);
    setRecording(true);
  };

  const stopTake = () => {
    setRecording(false);
    setScore(scoreHitsAgainstGrid(hitsRef.current, bpm, subdivision, startRef.current));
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
        <h1 className="text-xl font-bold text-white">Timing Practice</h1>
        <p className="text-xs text-slate-400">Record taps against the metronome grid and get an early/late score.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <div className="text-xs font-mono text-cyan-200">{bpm} BPM · subdivision {subdivision}</div>
        <div className="flex flex-wrap gap-2">
          <Transport playing={recording} onToggle={recording ? stopTake : startTake} playLabel="Start take" stopLabel="Score take" />
          <Button variant="neon" disabled={!recording} onClick={tap}>Tap beat</Button>
        </div>
        <div className="text-xs text-slate-300">Hits this take: {hits.length}</div>
        {score && (
          <Notice>
            Grade {score.grade} · {score.onGridPct}% on grid · mean error {score.meanAbsErrorMs} ms · early {score.early} · late {score.late}
          </Notice>
        )}
      </Panel>
    </div>
  );
};
