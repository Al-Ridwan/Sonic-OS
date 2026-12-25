import React, { useEffect, useState } from 'react';
import { triggerDrumPad } from '../audio/drumMachine';
import { Button, Panel } from './ui';
import { useStudio, useTransport } from '../context/AppContext';
import { loadBeatGrid, saveBeatGrid, toggleGridAccent, toggleGridStep, type BeatGridPattern } from '../studio/beatGrid';

export const BeatGridOverlay: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { bpm, metroRunning, toggleMetronome } = useStudio();
  const { metroBeat } = useTransport();
  const [pattern, setPattern] = useState<BeatGridPattern>(() => loadBeatGrid());
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open || !metroRunning) return;
    const stepMs = (60_000 / bpm) / 4;
    const id = window.setInterval(() => {
      setStep(prev => {
        const next = (prev + 1) % pattern.steps;
        if (pattern.hits[next]) triggerDrumPad(pattern.accents[next] ? 'kick' : 'closedHat', 'house', 0.7, pattern.accents[next]);
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [open, metroRunning, bpm, pattern]);

  if (!open) return null;

  const persist = (next: BeatGridPattern) => {
    setPattern(next);
    saveBeatGrid(next);
  };

  return (
    <div className="fixed inset-x-3 bottom-[7.75rem] md:left-[17.5rem] md:right-6 md:bottom-6 z-[56]">
      <Panel className="p-3 space-y-2 border border-cyan-400/30">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">Visual Beat Grid</span>
          <div className="flex gap-2">
            <Button onClick={toggleMetronome}>{metroRunning ? 'Stop click' : 'Start click'}</Button>
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full ${metroRunning && metroBeat === i ? 'bg-fuchsia-400' : 'bg-slate-700'}`}
            />
          ))}
        </div>
        <div className="grid grid-cols-8 gap-1">
          {pattern.hits.map((hit, idx) => (
            <button
              key={idx}
              onClick={() => persist(toggleGridStep(pattern, idx))}
              onContextMenu={e => {
                e.preventDefault();
                persist(toggleGridAccent(pattern, idx));
              }}
              className={`h-8 rounded-md border text-[10px] font-mono ${
                step === idx && metroRunning
                  ? 'border-fuchsia-400 bg-fuchsia-500/30 text-white'
                  : hit
                    ? pattern.accents[idx]
                      ? 'border-cyan-300 bg-cyan-500/30 text-cyan-100'
                      : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-700 text-slate-400'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-300">Click to draw hits. Right-click to accent. Custom rhythms play with the click.</p>
      </Panel>
    </div>
  );
};
