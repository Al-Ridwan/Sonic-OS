import React, { useEffect, useState } from 'react';
import { useStudio } from '../context/AppContext';
import { getArmedMidiLearn, subscribeMidiMappings } from '../studio/midiLearn';
import { scanLearnableControls } from '../studio/midiLearnDom';

export const MidiLearnHost: React.FC = () => {
  const { activeTab } = useStudio();
  const [armed, setArmed] = useState<string | null>(null);

  useEffect(() => subscribeMidiMappings(() => setArmed(getArmedMidiLearn())), []);

  useEffect(() => {
    const scan = () => {
      scanLearnableControls(document);
      setArmed(getArmedMidiLearn());
    };
    scan();
    const id = window.setInterval(scan, 800);
    return () => window.clearInterval(id);
  }, [activeTab]);

  if (!armed) return null;
  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] rounded-full border border-amber-400/50 bg-black/80 px-3 py-1 text-[11px] text-amber-200">
      MIDI Learn armed: move a hardware knob for {armed}. Right-click any slider to arm it.
    </div>
  );
};
