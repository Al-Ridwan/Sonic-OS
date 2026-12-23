import React, { useEffect, useState } from 'react';
import { Button, Notice, Panel } from '../../components/ui';
import { useMidi, useStudio } from '../../context/AppContext';
import {
  armMidiLearn,
  clearMidiMapping,
  getArmedMidiLearn,
  subscribeMidiMappings,
  type MidiLearnMapping,
} from '../../studio/midiLearn';
import { getLearnableCatalog, scanLearnableControls, type ScannedControl } from '../../studio/midiLearnDom';

export const MidiLearnView: React.FC = () => {
  const { midiConnected, connectGlobalMidi } = useMidi();
  const { activeTab } = useStudio();
  const [maps, setMaps] = useState<MidiLearnMapping[]>([]);
  const [armed, setArmed] = useState<string | null>(null);
  const [controls, setControls] = useState<ScannedControl[]>([]);

  useEffect(() => subscribeMidiMappings(setMaps), []);
  useEffect(() => {
    scanLearnableControls(document);
    setControls(getLearnableCatalog());
  }, [activeTab, maps]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">MIDI Learn</h1>
        <p className="text-xs text-slate-400">
          Every slider, knob, checkbox, number field, and menu across the studio can be mapped. Open a tool, right-click a control or arm it below, then move a hardware knob.
        </p>
      </div>
      <Panel className="p-4 space-y-3">
        {!midiConnected && (
          <Button variant="neon" onClick={() => void connectGlobalMidi()}>Connect MIDI</Button>
        )}
        <Button
          onClick={() => {
            scanLearnableControls(document);
            setControls(getLearnableCatalog());
          }}
        >
          Rescan visible controls
        </Button>
        {armed && <Notice>Listening for a CC to map {armed}…</Notice>}
        {controls.length === 0 && (
          <p className="text-xs text-slate-400">Open a tool with sliders, then rescan. Previously seen mixer and tool controls stay listed.</p>
        )}
        {controls.map(ctrl => (
          <div key={ctrl.id} className="flex items-center justify-between gap-2 text-xs text-slate-200">
            <span className="truncate">{ctrl.label}</span>
            <div className="flex gap-2">
              <Button
                variant="toggle"
                active={armed === ctrl.id}
                onClick={() => {
                  armMidiLearn(ctrl.id);
                  setArmed(getArmedMidiLearn());
                }}
              >
                Learn
              </Button>
              <Button onClick={() => clearMidiMapping(ctrl.id)}>Clear</Button>
            </div>
          </div>
        ))}
        <div className="text-[11px] font-mono text-slate-400">
          {maps.length === 0 ? 'No mappings yet.' : maps.map(m => `${m.controlId} → CC${m.cc}`).join(' · ')}
        </div>
      </Panel>
    </div>
  );
};
