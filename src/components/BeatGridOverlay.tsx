import React, { useEffect, useRef, useState } from 'react';
import { triggerDrumPad } from '../audio/drumMachine';
import { Button, Panel } from './ui';
import { useStudio, useTransport } from '../context/AppContext';
import { loadBeatGrid, saveBeatGrid, toggleGridAccent, toggleGridStep, type BeatGridPattern } from '../studio/beatGrid';

export const BeatGridOverlay: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { bpm, beatsPerBar, metroRunning, toggleMetronome } = useStudio();
  const { metroBeat } = useTransport();
  const [pattern, setPattern] = useState<BeatGridPattern>(() => loadBeatGrid());
  const [step, setStep] = useState(0);
  const [accentMode, setAccentMode] = useState(false);
  const stepRef = useRef(0);
  const patternRef = useRef(pattern);
  patternRef.current = pattern;

  useEffect(() => {
    if (!open || !metroRunning) return;
    const stepMs = (60_000 / Math.max(40, bpm)) / 4;
    const id = window.setInterval(() => {
      const p = patternRef.current;
      const next = (stepRef.current + 1) % p.steps;
      stepRef.current = next;
      setStep(next);
      if (p.hits[next]) {
        triggerDrumPad(p.accents[next] ? 'kick' : 'closedHat', 'house', 0.7, p.accents[next]);
      }
    }, stepMs);
    return () => window.clearInterval(id);
  }, [open, metroRunning, bpm]);

  if (!open) return null;

  const persist = (next: BeatGridPattern) => {
    setPattern(next);
    saveBeatGrid(next);
  };

  return (
    <div className="fixed inset-x-3 bottom-[7.75rem] md:left-[17.5rem] md:right-6 md:bottom-6 z-[56]">
      <Panel className="p-3 space-y-2 border border-cyan-400/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">Visual Beat Grid</span>
          <div className="flex gap-2">
            <Button onClick={() => setAccentMode(a => !a)} active={accentMode}>
              {accentMode ? 'Accent Mode: ON' : 'Accent Mode'}
            </Button>
            <Button onClick={toggleMetronome}>{metroRunning ? 'Stop click' : 'Start click'}</Button>
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: Math.max(2, beatsPerBar) }, (_, i) => (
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
              onClick={() => persist(accentMode ? toggleGridAccent(pattern, idx) : toggleGridStep(pattern, idx))}
              onContextMenu={e => {
                e.preventDefault();
                persist(toggleGridAccent(pattern, idx));
              }}
              className={`h-9 rounded-md border text-[10px] font-mono ${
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
        <p className="text-xs text-slate-300">Tap to draw hits; toggle Accent Mode (or right-click) to accent.</p>
      </Panel>
    </div>
  );
};
