import React, { useState } from 'react';
import { Button, Panel } from './ui';
import { useStudio } from '../context/AppContext';
import { isTourDone, markTourDone, TOUR_STEPS } from '../studio/tour';

export const OnboardingTour: React.FC = () => {
  const { setActiveTab } = useStudio();
  const [open, setOpen] = useState(() => !isTourDone());
  const [idx, setIdx] = useState(0);
  const step = TOUR_STEPS[idx];

  if (!open || !step) return null;

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, next));
    setIdx(clamped);
    setActiveTab(TOUR_STEPS[clamped].tab);
  };

  const finish = () => {
    markTourDone();
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[55] pointer-events-none">
      <div className="absolute inset-0 bg-black/45" />
      <div className="pointer-events-auto absolute inset-x-3 top-16 md:left-72 md:right-6">
        <Panel className="p-4 space-y-2 border border-cyan-400/40">
          <div className="text-[10px] uppercase tracking-widest text-cyan-300">
            Studio tour · {idx + 1}/{TOUR_STEPS.length}
          </div>
          <h2 className="text-sm font-bold text-white">{step.title}</h2>
          <p className="text-sm text-slate-200">{step.body}</p>
          <p className="text-sm text-amber-200">Try it: {step.tryIt}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => go(idx - 1)} disabled={idx === 0}>Back</Button>
            {idx < TOUR_STEPS.length - 1 ? (
              <Button variant="neon" onClick={() => go(idx + 1)}>Next tool</Button>
            ) : (
              <Button variant="neon" onClick={finish}>Finish tour</Button>
            )}
            <Button onClick={finish}>Skip tour</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
};
